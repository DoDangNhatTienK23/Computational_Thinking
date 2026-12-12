"""Loopback API for the Speaking Part 2 local pilot."""

from contextlib import asynccontextmanager
from typing import Annotated
import logging
from threading import Lock

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import speaking_ai as ai

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app):
    if any(not card.audio_path.is_file() for card in ai.CARDS.values()):
        raise RuntimeError("Run python -m scripts.speaking_ai to prepare the local models and cue cards.")
    app.state.asr = ai.load_asr()
    app.state.assessment_lock = Lock()
    yield


app = FastAPI(
    title="BandCraft Speaking Part 2 (local)",
    lifespan=lifespan, docs_url=None, redoc_url=None,
)


def failure(status, code, message):
    return JSONResponse({"code": code, "message": message}, status_code=status)


@app.middleware("http")
async def check_upload(request: Request, call_next):
    if request.method == "POST" and request.url.path == f"{ai.BASE_ROUTE}/assess":
        origin = request.headers.get("origin")
        if origin is not None and origin != str(request.base_url).rstrip("/"):
            return failure(403, "foreign_origin", "Hãy gọi dịch vụ từ đúng địa chỉ local.")
        content_length = request.headers.get("content-length", "")
        if not content_length.isascii() or not content_length.isdecimal() or len(content_length) > 10:
            return failure(411, "length_required", "Yêu cầu gửi bản ghi kèm Content-Length.")
        if int(content_length) > ai.MAX_UPLOAD_BYTES + 65_536:
            return failure(413, "audio_too_large", "Bản ghi vượt quá 12 MiB.")
    return await call_next(request)


app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])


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
        return ai.assess(request.app.state.asr, card, data)
    except ai.SpeakingError:
        raise
    except Exception as error:
        logger.error("Speaking assessment failed (%s)", type(error).__name__)
        raise ai.SpeakingError(500, "assessment_failed", "Dịch vụ gặp lỗi khi xử lý bài nói.") from error
    finally:
        lock.release()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8002)
