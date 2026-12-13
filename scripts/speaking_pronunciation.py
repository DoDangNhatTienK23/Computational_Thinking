"""Acoustic coaching for open responses and fixed-text retries."""

from difflib import SequenceMatcher
from functools import cache
import os
import re
from pathlib import Path

from pronunciada import Scorer

VERSION = "pronunciada-1.3.1-pilot-v1"
WORD = re.compile(r"[^\W_]+(?:[’'-][^\W_]+)*")
MAX_PRACTICE_SECONDS = 15


@cache
def load():
    runtime = Path(__file__).resolve().parents[1] / "tmp" / "speaking-ai"
    os.environ.setdefault("PRONUNCIADA_CACHE", str(runtime / "pronunciation"))
    return Scorer("en", threads=4)


def normal(text):
    return "".join(char for char in text.casefold() if char.isalnum())


def matches(tokens, words):
    expected = [normal(token.group()) for token in tokens]
    actual = [normal(word) for word in words]
    blocks = SequenceMatcher(None, expected, actual, autojunk=False).get_matching_blocks()
    return {a + i: b + i for a, b, size in blocks for i in range(size)}


def report_words(scorer, samples, text, segment_id, offset, asr_words=None):
    tokens = list(WORD.finditer(text))
    score = scorer.score(samples, text)
    timing = scorer.timings(samples, text)
    word_map = matches(tokens, [word.text for word in score.words])
    timing_map = matches(tokens, [word.text for word in timing.words])
    asr_map = matches(tokens, [word.word for word in asr_words]) if asr_words is not None else {}
    noisy = bool((score.audio or {}).get("retry_recommended"))
    result = []

    for index, token in enumerate(tokens):
        start = len(text[:token.start()].encode("utf-16-le")) // 2
        end = start + len(token.group().encode("utf-16-le")) // 2
        item = {
            "id": f"{segment_id}:{index}", "segmentId": segment_id, "text": token.group(),
            "startChar": start, "endChar": end, "startSeconds": None, "endSeconds": None,
            "status": "unscored", "reason": "uncertain_alignment", "targetPhone": None,
        }
        result.append(item)
        if noisy:
            item["reason"] = "audio_quality"
            continue
        if not timing.fits or index not in word_map or index not in timing_map:
            continue
        word = score.words[word_map[index]]
        aligned = timing.words[timing_map[index]]
        if not aligned.found or word.omitted or aligned.clip_start is None or aligned.clip_end is None:
            continue
        if asr_words is not None:
            if index not in asr_map or asr_words[asr_map[index]].probability < 0.55:
                item["reason"] = "uncertain_transcript"
                continue
        item["startSeconds"] = round(offset + max(0, aligned.clip_start), 3)
        item["endSeconds"] = round(offset + min(len(samples) / 16000, aligned.clip_end), 3)
        weakest = min(word.phones, key=lambda phone: phone.prob, default=None)
        # shortcut: conservative pilot thresholds until validated on held-out Part 2 recordings.
        if word.prob < 0.35 and weakest and weakest.prob < 0.35:
            item.update(status="focus", reason="sound", targetPhone=weakest.ipa)
        elif word.prob < 0.7:
            if word.stress_prob is not None and word.stress_prob < 0.45:
                item.update(status="review", reason="stress")
            else:
                item.update(status="review", reason="clarity",
                            targetPhone=weakest.ipa if weakest and weakest.prob < 0.5 else None)
        else:
            item.update(status="clear", reason=None)
    return result, score


def open_response(scorer, audio, segments, raw_segments):
    words = []
    for segment, raw in zip(segments, raw_segments, strict=True):
        start = max(0, segment["startSeconds"] - 0.12)
        end = min(len(audio) / 16000, segment["endSeconds"] + 0.12)
        samples = audio[round(start * 16000):round(end * 16000)]
        if not WORD.search(segment["text"]) or len(samples) < 2400:
            continue
        found, _ = report_words(scorer, samples, segment["text"], segment["id"], start, raw.words or [])
        words.extend(found)
    return {"version": VERSION, "words": words}


def overall_band(criteria):
    values = [criteria[name]["band"] for name in (
        "fluencyCoherence", "lexicalResource", "grammaticalRangeAccuracy", "pronunciation",
    )]
    if any(value is None for value in values):
        return None
    # Inputs are whole or half bands. Round the equal-weight mean to the nearest half, ties up.
    return (sum(round(value * 2) for value in values) + 2) // 4 / 2
