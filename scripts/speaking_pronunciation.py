"""Acoustic coaching for open responses and fixed-text retries."""

from bisect import bisect_right
from difflib import SequenceMatcher
from functools import cache
import os
import re
from pathlib import Path

from pronunciada import Scorer
from pronunciada.text import prepare_text

VERSION = "pronunciada-1.3.1-pilot-v2"
BAND_METHOD = "acoustic-part2-experimental-v1"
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


def sound_status(probability):
    if probability < 0.35:
        return "focus"
    return "review" if probability < 0.70 else "clear"


def syllable_detail(reference, word_index, word, aligned, offset):
    expected = reference.words[word_index]
    refs = reference.syllables[slice(*expected.syllables)]
    if len(word.syllables) != len(refs):
        return []
    sounds = aligned.sounds
    timed = [sound.ipa for sound in sounds] == [phone.ipa for phone in word.phones]
    out = []
    for ref, syllable in zip(refs, word.syllables, strict=True):
        first, last = (i - expected.phones[0] for i in ref.phones)
        phones = word.phones[first:last]
        statuses = [sound_status(phone.prob) for phone in phones]
        if not statuses:
            continue
        weak_stress = ref.stress == 1 and syllable.stress_prob is not None and syllable.stress_prob < 0.45
        status = "focus" if "focus" in statuses else "review" if "review" in statuses or weak_stress else "clear"
        start = max(aligned.clip_start, sounds[first].start - 0.06) if timed else None
        end = min(aligned.clip_end, sounds[last - 1].end + 0.06) if timed else None
        out.append({
            "ipa": "".join(phone.ipa for phone in phones), "stress": ref.stress, "status": status,
            "weakStress": weak_stress, "stressProbability": syllable.stress_prob,
            "startSeconds": round(offset + start, 3) if start is not None and end > start else None,
            "endSeconds": round(offset + end, 3) if start is not None and end > start else None,
            "phones": [{"ipa": phone.ipa, "status": status} for phone, status in zip(phones, statuses, strict=True)],
        })
    return out


def report_words(scorer, samples, text, segment_id, offset, asr_words=None):
    tokens = list(WORD.finditer(text))
    reference = scorer.g2p(prepare_text(text, "en"))
    score = scorer.score(samples, reference)
    timing = scorer.timings(samples, reference)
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
        detail = syllable_detail(reference, word_map[index], word, aligned, offset)
        item["syllables"] = detail
        if item["status"] == "clear" and any(part["weakStress"] or part["status"] == "focus" for part in detail):
            item.update(status="review", reason="clarity")
    return result, score


def open_response(scorer, audio, segments, raw_segments, speech_seconds):
    words = []
    evidence = []
    for segment, raw in zip(segments, raw_segments, strict=True):
        start = max(0, segment["startSeconds"] - 0.12)
        end = min(len(audio) / 16000, segment["endSeconds"] + 0.12)
        samples = audio[round(start * 16000):round(end * 16000)]
        if not WORD.search(segment["text"]) or len(samples) < 2400:
            continue
        found, score = report_words(scorer, samples, segment["text"], segment["id"], start, raw.words or [])
        words.extend(found)
        assessed = [word for word in found if word["status"] != "unscored"]
        accuracy, prosody = score.scores.get("accuracy"), score.scores.get("prosodic")
        if len(assessed) >= 0.7 * len(found) and all(
            value is not None and 0 <= value <= 1 for value in (accuracy, prosody)
        ):
            evidence.append((len(assessed), accuracy, prosody))
    return {"version": VERSION, "words": words, **experimental_band(words, evidence, speech_seconds)}


def experimental_band(words, evidence, speech_seconds):
    if os.environ.get("SPEAKING_PRONUNCIATION_PILOT") != "1":
        return {"band": None, "bandReason": "pronunciation_calibration_pending"}
    primary_stress = [
        syllable["stressProbability"]
        for word in words
        for syllable in word.get("syllables", [])
        if syllable["stress"] == 1 and syllable["stressProbability"] is not None
        and 0 <= syllable["stressProbability"] <= 1
    ]
    observed = sum(count for count, _, _ in evidence)
    coverage = observed / len(words) if words else 0
    if speech_seconds < 25 or observed < 45 or coverage < 0.7 or len(evidence) < 4 or len(primary_stress) < 4:
        return {"band": None, "bandReason": "pronunciation_insufficient_evidence"}
    accuracy = sum(count * value for count, value, _ in evidence) / observed
    prosody = sum(count * value for count, _, value in evidence) / observed
    stress = sum(primary_stress) / len(primary_stress)
    acoustic = 0.50 * accuracy + 0.35 * prosody + 0.15 * stress
    # shortcut: local heuristic without IELTS rater calibration, replace thresholds after a held-out evaluation.
    thresholds = (0.38, 0.44, 0.50, 0.56, 0.62, 0.68, 0.73, 0.78, 0.83, 0.88, 0.93, 0.97)
    return {
        "band": 3 + bisect_right(thresholds, acoustic) / 2,
        "bandReason": None, "bandMethod": BAND_METHOD,
        "bandEvidence": {"words": observed, "coverage": round(coverage, 3), "segments": len(evidence)},
    }


def overall_band(criteria):
    values = [criteria[name]["band"] for name in (
        "fluencyCoherence", "lexicalResource", "grammaticalRangeAccuracy", "pronunciation",
    )]
    if any(value is None for value in values):
        return None
    # Inputs are whole or half bands. Round the equal-weight mean to the nearest half, ties up.
    return (sum(round(value * 2) for value in values) + 2) // 4 / 2
