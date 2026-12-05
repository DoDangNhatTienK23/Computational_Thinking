"""Experimental, loopback-only IELTS evaluator using the cached Mistral adapter."""

from contextlib import asynccontextmanager
import hmac
import json
import logging
import math
import os
from pathlib import Path
import re
import threading
from urllib.parse import urlparse

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field, ValidationError
from starlette.concurrency import run_in_threadpool

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env.local")
MODEL_ID = "MinhDS/Mistral-7b-SFT-AES"
CRITERIA = {
    "TR": "Task Achievement",
    "CC": "Coherence and Cohesion",
    "LR": "Lexical Resource (Vocabulary)",
    "GRA": "Grammatical Range and Accuracy",
}
OVERALL_TITLE = "Overall Band Score"
IMPROVEMENT_TITLE = "Feedback and Additional Comments"
SCORE_LINE = r"^- Suggested (?:Overall )?Band Score(?:\s*\([^\n]*\))?:\s*([0-9]+(?:\.[0-9]+)?)\s*$"
QUOTED_TEXT = re.compile(r'"([^"\n]+)"|“([^”\n]+)”')
UNGRADABLE_INPUT = "ungradable_input"


def parse_feedback(text):
    sections = {}
    for match in re.finditer(r"(?m)^## ([^\n]+):\s*\n([\s\S]*?)(?=^## |\Z)", text):
        title = match.group(1).strip()
        if title in sections:
            raise ValueError("Duplicate criterion section")
        sections[title] = match.group(2).strip()
    scores = {}
    feedback = {}
    for criterion, title in {**CRITERIA, "overall": OVERALL_TITLE}.items():
        section = sections.get(title, "")
        matches = re.findall(SCORE_LINE, section, re.MULTILINE)
        if len(matches) != 1:
            raise ValueError("Missing or ambiguous criterion score")
        score = float(matches[0])
        if not math.isfinite(score) or not 0 <= score <= 9 or score * 2 != int(score * 2):
            raise ValueError("Invalid criterion score")
        scores[criterion] = score
        feedback[criterion] = re.sub(SCORE_LINE, "", section, flags=re.MULTILINE).strip()
        if not feedback[criterion]:
            raise ValueError("Missing explanation for band score")
    feedback["improvement"] = sections.get(IMPROVEMENT_TITLE, "")
    return scores, feedback


def find_annotations(feedback, essay):
    annotations = []
    for criterion in CRITERIA:
        found = {}
        for line in feedback[criterion].splitlines():
            quotes = list(QUOTED_TEXT.finditer(line))
            paired = -1
            for i, quote in enumerate(quotes):
                if i == paired:
                    continue
                evidence = quote.group(1) or quote.group(2)
                suggestion = ""
                if i + 1 < len(quotes):
                    next_quote = quotes[i + 1]
                    connector = line[quote.end():next_quote.start()]
                    if re.search(r"could be|should be|corrected to|revised to|change to|→|->", connector, re.I):
                        suggestion = next_quote.group(1) or next_quote.group(2)
                        paired = i + 1
                    elif re.fullmatch(r"\s+instead of\s+", connector, re.I):
                        alternative = next_quote.group(1) or next_quote.group(2)
                        prefix = line[:quote.start()]
                        if re.search(r"\b(?:use|write|prefer|choose)\s*$", prefix, re.I):
                            evidence, suggestion = alternative, evidence
                        elif re.search(r"\b(?:mistakes?|errors?|such as|for example)\b", prefix, re.I):
                            suggestion = alternative
                        paired = i + 1
                if len(evidence) >= 4 and essay.count(evidence) == 1:
                    found[evidence] = suggestion or found.get(evidence, "")
        annotations.extend({"criterion": criterion, "evidence": evidence, "suggestion": suggestion}
                           for evidence, suggestion in found.items())
    return annotations


def translate_sections(feedback, translate):
    source = {}
    placeholders = {}
    for name, text in feedback.items():
        if not text:
            continue
        quotes = []

        def protect(quote):
            quotes.append(quote.group(0))
            return f"[QUOTE_{len(quotes)}]"

        source[name] = QUOTED_TEXT.sub(protect, text)
        placeholders[name] = quotes

    response = translate(json.dumps(source, ensure_ascii=False)).strip()
    try:
        sections = json.loads(response.removeprefix("```json").removesuffix("```").strip())
    except json.JSONDecodeError:
        return {}
    if not isinstance(sections, dict):
        return {}
    translated = {}
    for name, text in sections.items():
        if name not in source or not isinstance(text, str) or not text.strip():
            continue
        tokens = re.findall(r"\[QUOTE_\d+\]", text)
        quotes = placeholders[name]
        if tokens != [f"[QUOTE_{i}]" for i in range(1, len(quotes) + 1)]:
            continue
        for i, quote in enumerate(quotes, 1):
            text = text.replace(f"[QUOTE_{i}]", quote)
        translated[name] = text.strip()
    return translated


class EssayInput(BaseModel):
    prompt: str = Field(min_length=1, max_length=3000)
    essay: str = Field(min_length=1, max_length=40000)


def read_label(output):
    """Qwen đôi khi thêm dấu chấm, ngoặc kép hoặc chữ đậm quanh nhãn."""
    return output.strip().strip(" \t\r\n\"'`*.,:;!“”‘’").upper()


def encode_for_qwen(values):
    # Encode angle brackets so essay text cannot introduce chat role tokens.
    return json.dumps(values, ensure_ascii=False).replace("<", "\\u003c").replace(">", "\\u003e")


def check_topic(prompt, essay, classify):
    """Trả ON_TOPIC, OFF_TOPIC hoặc None. Chỉ để cảnh báo nên lỗi ở đây không làm hỏng lượt chấm."""
    try:
        verdict = read_label(classify(encode_for_qwen({"question": prompt, "essay": essay})))
    except Exception as error:
        logging.warning("Local topic check failed: %s", type(error).__name__)
        return None
    return verdict if verdict in {"ON_TOPIC", "OFF_TOPIC"} else None


def require_assessable(essay, classify):
    # shortcut: catch dominant keyboard noise that can hide behind a readable opening; revisit with calibrated screening data.
    words = re.findall(r"[^\W\d_]+", essay.lower())
    fragments = sum(len(word) >= 3 and word.isascii() and not re.search(r"[aeiouy]", word) for word in words)
    if fragments >= 8 and fragments / len(words) >= 0.6:
        verdict = "NONSENSE"
    else:
        verdict = read_label(classify(encode_for_qwen({"essay": essay})))
    if verdict in {"NONSENSE", "NOT_ENGLISH", "UNCERTAIN"}:
        raise HTTPException(422, {"code": UNGRADABLE_INPUT, "message": "Bài chưa có đủ nội dung tiếng Anh có thể hiểu để chấm band."})
    if verdict != "READABLE":
        raise ValueError("Invalid assessability verdict")


class LocalModel:
    def __init__(self):
        import torch
        from peft import PeftModel
        from transformers import AutoModelForCausalLM, AutoTokenizer

        if not torch.cuda.is_available():
            raise RuntimeError("CUDA is unavailable")
        # shortcut: reuse the pilot cache; provision a persistent runtime before deployment.
        cache = ROOT / "tmp/mistral-pilot/hub"
        base = cache / "models--unsloth--mistral-7b-bnb-4bit/snapshots/3c47be0aa392c058e26ede776ecd2d5416fa5d28"
        adapter = cache / "models--MinhDS--Mistral-7b-SFT-AES/snapshots/8bd76d8d30e2f2ad5a21a6d1d1cfcf461f4d6bbf"
        self.template = (ROOT / "scripts/local_ai_prompt.txt").read_text(encoding="utf-8")
        self.tokenizer = AutoTokenizer.from_pretrained(base, local_files_only=True)
        backbone = AutoModelForCausalLM.from_pretrained(
            base, local_files_only=True, device_map={"": 0},
            dtype=torch.float16, attn_implementation="sdpa",
        )
        self.model = PeftModel.from_pretrained(
            backbone, adapter, local_files_only=True,
            autocast_adapter_dtype=False, low_cpu_mem_usage=True,
        ).eval()
        feedback_model = ROOT / "tmp/mistral-pilot/qwen-feedback"
        self.feedback_tokenizer = AutoTokenizer.from_pretrained(feedback_model, local_files_only=True)
        self.feedback_model = AutoModelForCausalLM.from_pretrained(
            feedback_model, local_files_only=True, device_map={"": 0},
            dtype=torch.float16, attn_implementation="sdpa",
        ).eval()
        self.feedback_prompt = (ROOT / "scripts/local_ai_feedback.txt").read_text(encoding="utf-8")
        self.screen_prompt = (ROOT / "scripts/local_ai_screen.txt").read_text(encoding="utf-8")
        self.topic_prompt = (ROOT / "scripts/local_ai_topic.txt").read_text(encoding="utf-8")

    def evaluate(self, payload):
        import torch

        grading_input = self.tokenizer(self.template.format(payload.prompt, payload.essay, ""), return_tensors="pt")
        # shortcut: bound local GPU work; reassess this budget for longer essays.
        if grading_input.input_ids.shape[1] > 3000:
            raise HTTPException(422, "Bài quá dài cho lượt chấm AI local này. Hãy rút ngắn bài và thử lại.")
        with torch.inference_mode():
            require_assessable(payload.essay, self.classify)
            topic = check_topic(payload.prompt, payload.essay, self.classify_topic)
            raw = self.generate(self.model, self.tokenizer, grading_input, 1400)
            try:
                scores, feedback = parse_feedback(raw)
            except ValueError as error:
                # Diagnostics only: structure and length, never the essay or the model's text.
                used = len(self.tokenizer(raw).input_ids)
                titles = re.findall(r"(?m)^## ([^\n]+):\s*$", raw)
                logging.error(
                    "Grading output rejected: reason=%s generated_tokens=%d limit_hit=%s essay_words=%d sections_found=%s",
                    error, used, used >= 1390, len(payload.essay.split()), titles,
                )
                raise
            try:
                translations = translate_sections(feedback, self.translate)
            except RuntimeError as error:
                logging.warning("Local translation failed: %s", type(error).__name__)
                translations = {}
        overall = scores.pop("overall")
        return {"scores": scores, "overall": overall, "feedback": feedback, "translations": translations,
                "annotations": find_annotations(feedback, payload.essay), "rawFeedback": raw, "topicCheck": topic}

    def classify(self, source):
        return self.generate_with_qwen(self.screen_prompt, source, 12)

    def classify_topic(self, source):
        return self.generate_with_qwen(self.topic_prompt, source, 12)

    def translate(self, source):
        return self.generate_with_qwen(self.feedback_prompt, source, 2300)

    def generate_with_qwen(self, system_prompt, source, limit):
        inputs = self.feedback_tokenizer.apply_chat_template(
            [{"role": "system", "content": system_prompt}, {"role": "user", "content": source}],
            add_generation_prompt=True, tokenize=True, return_dict=True, return_tensors="pt",
        )
        return self.generate(self.feedback_model, self.feedback_tokenizer, inputs, limit)

    @staticmethod
    def generate(model, tokenizer, inputs, limit):
        inputs = inputs.to("cuda")
        generated = model.generate(
            **inputs, max_new_tokens=limit, do_sample=False, use_cache=True,
            pad_token_id=tokenizer.eos_token_id,
        )
        tokens = generated[0, inputs.input_ids.shape[1]:]
        return tokenizer.decode(tokens, skip_special_tokens=True)


@asynccontextmanager
async def lifespan(app):
    key = os.environ.get("LLM_API_TOKEN", "")
    if len(key) < 32:
        raise RuntimeError("Set LLM_API_TOKEN with at least 32 characters in .env.local")
    app.state.key = key
    app.state.lock = threading.Lock()
    app.state.model = LocalModel()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health():
    return {"status": "ready", "model": MODEL_ID, "translationModel": "Qwen3-4B-Instruct-2507",
            "inputScreening": True, "topicCheck": True, "experimental": True}


@app.post("/evaluate")
async def evaluate(request: Request):
    expected = f"Bearer {app.state.key}"
    if not hmac.compare_digest(request.headers.get("authorization", "").encode("utf-8"), expected.encode("utf-8")):
        raise HTTPException(401, "Unauthorized")
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > 180000:
            raise HTTPException(413, "Nội dung quá dài.")
    try:
        payload = EssayInput.model_validate_json(bytes(body))
    except ValidationError:
        raise HTTPException(422, "Đề hoặc bài viết không hợp lệ.") from None
    if len(payload.essay.split()) < 10:
        raise HTTPException(422, "Hãy viết ít nhất 10 từ.")
    if not app.state.lock.acquire(blocking=False):
        raise HTTPException(503, "AI đang chấm một bài khác. Hãy đợi một lát rồi thử lại.")
    try:
        return await run_in_threadpool(app.state.model.evaluate, payload)
    except HTTPException:
        raise
    except ValueError:
        raise HTTPException(502, "AI chưa trả được điểm và nhận xét đúng định dạng. Bài đã nộp vẫn được giữ để thử lại.") from None
    except Exception as error:
        logging.error("Local inference failed: %s", type(error).__name__)
        raise HTTPException(503, "AI local không chấm được lúc này. Hãy kiểm tra cửa sổ chạy AI và thử lại.") from None
    finally:
        app.state.lock.release()


if __name__ == "__main__":
    import uvicorn

    address = urlparse(os.environ.get("LLM_BASE_URL", "http://127.0.0.1:8001"))
    if address.scheme != "http" or address.hostname not in ("127.0.0.1", "localhost") or address.path not in ("", "/") or address.username or address.password or address.query or address.fragment:
        raise SystemExit("LLM_BASE_URL must be a loopback HTTP origin, e.g. http://127.0.0.1:8001")
    uvicorn.run(app, host="127.0.0.1", port=address.port or 80, access_log=False)
