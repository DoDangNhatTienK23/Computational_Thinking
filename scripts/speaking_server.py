"""Loopback API for the Speaking Part 2 local pilot."""

from contextlib import asynccontextmanager
from io import BytesIO
from typing import Annotated
import logging
from hmac import compare_digest
import os
from threading import Lock

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from starlette.middleware.trustedhost import TrustedHostMiddleware
import soundfile

from . import speaking_ai as ai

logger = logging.getLogger(__name__)
LOOPBACK_HOSTS = ["127.0.0.1", "localhost"]
PRACTICE_HOST = os.environ.get("SPEAKING_PRACTICE_PUBLIC_HOST", "").strip().lower()
PRACTICE_PATHS = {f"{ai.BASE_ROUTE}/practice/reference", f"{ai.BASE_ROUTE}/practice/score"}


@asynccontextmanager
async def lifespan(app):
    if any(not card.audio_path.is_file() for card in ai.CARDS.values()):
        raise RuntimeError("Run python -m scripts.speaking_ai to prepare the local models and cue cards.")
    app.state.asr = ai.load_asr()
    app.state.pronunciation = ai.pronunciation.load()
    app.state.assessment_lock = Lock()
    app.state.reference_lock = Lock()
    yield


app = FastAPI(
    title="BandCraft Speaking Part 2 (local)",
    lifespan=lifespan, docs_url=None, redoc_url=None,
)


def failure(status, code, message):
    return JSONResponse({"code": code, "message": message}, status_code=status)


@app.middleware("http")
async def check_upload(request: Request, call_next):
    practice = request.method == "POST" and request.url.path in PRACTICE_PATHS
    public = request.url.hostname not in LOOPBACK_HOSTS
    if public and not practice:
        return failure(404, "not_found", "Không tìm thấy đường dẫn.")
    token = os.environ.get("SPEAKING_PRACTICE_TOKEN", "").strip()
    if practice and (public or token):
        received = request.headers.get("authorization", "")
        if not token or not compare_digest(received.encode(), f"Bearer {token}".encode()):
            return failure(401, "unauthenticated", "Yêu cầu luyện tập chưa được xác thực.")
    if request.method == "POST" and request.url.path.startswith(f"{ai.BASE_ROUTE}/"):
        origin = request.headers.get("origin")
        if origin is not None and origin != str(request.base_url).rstrip("/"):
            return failure(403, "foreign_origin", "Hãy gọi dịch vụ từ đúng địa chỉ local.")
        content_length = request.headers.get("content-length", "")
        if not content_length.isascii() or not content_length.isdecimal() or len(content_length) > 10:
            return failure(411, "length_required", "Yêu cầu gửi bản ghi kèm Content-Length.")
        limit = 2 * 1024 * 1024 if "/practice/" in request.url.path else ai.MAX_UPLOAD_BYTES + 65_536
        if int(content_length) > limit:
            return failure(413, "audio_too_large", "Bản ghi vượt quá dung lượng cho phép.")
    return await call_next(request)


app.add_middleware(TrustedHostMiddleware, allowed_hosts=LOOPBACK_HOSTS + ([PRACTICE_HOST] if PRACTICE_HOST else []))


@app.exception_handler(ai.SpeakingError)
async def handle_speaking_error(_request, error):
    return failure(error.status, error.code, str(error))


@app.get("/health")
def health():
    try:
        tags = ai.ollama_request("/api/tags", timeout=2)
        grader_ready = any(model["name"] == ai.GRADER_MODEL for model in tags["models"])
    except (OSError, ValueError, KeyError, TypeError):
        grader_ready = False
    body = {
        "status": "ready" if grader_ready else "grader_unavailable",
        "tts": "VieNeu-TTS v3 Turbo",
        "stt": ai.ASR_REPO,
        "grader": ai.GRADER_MODEL,
        "pronunciation": ai.pronunciation.VERSION,
    }
    return JSONResponse(body, status_code=200 if grader_ready else 503)


@app.get(f"{ai.BASE_ROUTE}/prompts")
def prompts():
    return [
        {"id": card.id, "title": card.title, "points": card.points,
         "audioUrl": f"{ai.BASE_ROUTE}/prompts/{card.id}/audio",
         "prepSeconds": 60, "maxSpeakSeconds": ai.MAX_DURATION}
        for card in ai.CARDS.values()
    ]


def get_card(prompt_id):
    card = ai.CARDS.get(prompt_id)
    if card is None:
        raise ai.SpeakingError(404, "unknown_prompt", "Không tìm thấy đề nói.")
    return card


@app.get(f"{ai.BASE_ROUTE}/prompts/{{prompt_id}}/audio")
def prompt_audio(prompt_id: str):
    return FileResponse(
        get_card(prompt_id).audio_path, media_type="audio/wav",
        headers={"Cache-Control": "no-cache"},
    )


@app.post(f"{ai.BASE_ROUTE}/assess")
def assess_upload(
    request: Request,
    promptId: Annotated[str, Form(max_length=64)],
    audio: Annotated[UploadFile, File()],
):
    card = get_card(promptId)
    lock = request.app.state.assessment_lock
    if not lock.acquire(blocking=False):
        raise ai.SpeakingError(429, "busy", "Đang chấm một lượt khác. Hãy thử lại sau.")

    try:
        data = audio.file.read(ai.MAX_UPLOAD_BYTES + 1)
        if len(data) > ai.MAX_UPLOAD_BYTES:
            raise ai.SpeakingError(413, "audio_too_large", "Bản ghi vượt quá 12 MiB.")
        return ai.assess(request.app.state.asr, card, data, request.app.state.pronunciation)
    except ai.SpeakingError:
        raise
    except Exception as error:
        logger.error("Speaking assessment failed (%s)", type(error).__name__)
        raise ai.SpeakingError(500, "assessment_failed", "Dịch vụ gặp lỗi khi xử lý bài nói.") from error
    finally:
        lock.release()


def practice_text(value):
    text = " ".join(value.split())
    if not 1 <= len(ai.pronunciation.WORD.findall(text)) <= 32:
        raise ai.SpeakingError(422, "invalid_reference", "Chọn một đoạn luyện có từ 1 đến 32 từ.")
    return text


@app.post(f"{ai.BASE_ROUTE}/practice/reference")
def practice_reference(request: Request, text: Annotated[str, Form(max_length=240)]):
    text = practice_text(text)
    lock = request.app.state.reference_lock
    if not lock.acquire(blocking=False):
        raise ai.SpeakingError(429, "busy", "Đang tạo giọng mẫu. Hãy thử lại.")
    try:
        tts = ai.load_tts()
        stream = BytesIO()
        soundfile.write(stream, tts.infer(text, voice=ai.TTS_VOICE, temperature=0.8),
                        tts.sample_rate, format="WAV")
        return Response(stream.getvalue(), media_type="audio/wav", headers={"Cache-Control": "no-store"})
    finally:
        lock.release()


@app.post(f"{ai.BASE_ROUTE}/practice/score")
def practice_score(
    request: Request, text: Annotated[str, Form(max_length=240)], audio: Annotated[UploadFile, File()],
):
    text = practice_text(text)
    lock = request.app.state.assessment_lock
    if not lock.acquire(blocking=False):
        raise ai.SpeakingError(429, "busy", "Đang chấm một lượt khác. Hãy thử lại.")
    try:
        samples = ai.decode_audio(audio.file.read(), max_seconds=ai.pronunciation.MAX_PRACTICE_SECONDS)
        if len(samples) < ai.SAMPLE_RATE // 2:
            raise ai.SpeakingError(422, "insufficient_speech", "Hãy ghi âm lại cả đoạn.")
        words, score = ai.pronunciation.report_words(request.app.state.pronunciation, samples, text, 0, 0)
        if (score.audio or {}).get("retry_recommended"):
            raise ai.SpeakingError(422, "audio_quality", "Hãy thu lại ở nơi yên tĩnh.")
        coverage = sum(word["status"] != "unscored" for word in words) / len(words)
        if coverage < 0.7 or (score.completeness is not None and score.completeness < 0.7):
            raise ai.SpeakingError(422, "text_mismatch", "Hãy đọc lại đúng đoạn mẫu.")
        return {"text": text, "words": words, "version": ai.pronunciation.VERSION}
    finally:
        lock.release()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8002)
