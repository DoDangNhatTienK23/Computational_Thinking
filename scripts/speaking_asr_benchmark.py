"""Compare Gipformer and faster-whisper on the same referenced audio clips."""

import argparse
import json
import re
from pathlib import Path
from statistics import median
from time import perf_counter

from . import speaking_ai as ai
from huggingface_hub import snapshot_download

GIPFORMER_REPO = "g-group-ai-lab/gipformer1.5-68M-rnnt"
GIPFORMER_REVISION = "dd9227dcd8705c13f33bdbe59728d546ab94480f"


def words(text):
    return re.findall(r"[^\W_]+(?:'[^\W_]+)*", text.casefold().replace("’", "'"))


def word_errors(reference, hypothesis):
    previous = list(range(len(hypothesis) + 1))
    for row, expected in enumerate(reference, 1):
        current = [row]
        for column, actual in enumerate(hypothesis, 1):
            current.append(min(
                current[-1] + 1, previous[column] + 1,
                previous[column - 1] + (expected != actual),
            ))
        previous = current
    return previous[-1]


def load_gipformer():
    import sherpa_onnx

    directory = Path(snapshot_download(
        GIPFORMER_REPO, revision=GIPFORMER_REVISION,
        allow_patterns=["*.int8.onnx", "tokens.txt"],
    ))
    return sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=str(directory / "encoder.int8.onnx"),
        decoder=str(directory / "decoder.int8.onnx"),
        joiner=str(directory / "joiner.int8.onnx"),
        tokens=str(directory / "tokens.txt"), num_threads=4,
        sample_rate=ai.SAMPLE_RATE, feature_dim=80, decoding_method="modified_beam_search",
    )


def benchmark(manifest):
    rows = json.loads(manifest.read_text(encoding="utf-8-sig"))
    if not rows or any(not words(row["text"]) for row in rows):
        raise ValueError("The manifest must contain clips with nonempty reference transcripts.")

    asr = ai.load_asr()
    gipformer = load_gipformer()

    def whisper_text(samples):
        return " ".join(segment.text.strip() for segment in ai.transcribe(asr, samples))

    def gipformer_text(samples):
        stream = gipformer.create_stream()
        stream.accept_waveform(ai.SAMPLE_RATE, samples)
        gipformer.decode_streams([stream])
        return stream.result.text.strip()

    engines = {"faster-whisper-small.en-int8": whisper_text, "gipformer-1.5-int8": gipformer_text}
    first = ai.decode_audio((manifest.parent / rows[0]["audio"]).read_bytes())
    for recognize in engines.values():
        recognize(first)

    clips = []
    for row in rows:
        samples = ai.decode_audio((manifest.parent / row["audio"]).read_bytes())
        reference = words(row["text"])
        result = {"audio": row["audio"], "reference": row["text"], "referenceWords": len(reference)}
        for name, recognize in engines.items():
            start = perf_counter()
            text = recognize(samples)
            result[name] = {
                "transcript": text, "seconds": round(perf_counter() - start, 4),
                "wordErrors": word_errors(reference, words(text)),
            }
        clips.append(result)

    total_words = sum(clip["referenceWords"] for clip in clips)
    summary = {}
    for name in engines:
        summary[name] = {
            "werPercent": round(100 * sum(clip[name]["wordErrors"] for clip in clips) / total_words, 2),
            "medianSecondsPerClip": round(median(clip[name]["seconds"] for clip in clips), 3),
        }
    return {"clipCount": len(clips), "referenceWords": total_words, "summary": summary, "clips": clips}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, help="JSON array of objects with audio and text fields.")
    args = parser.parse_args()
    print(json.dumps(benchmark(args.manifest), indent=2))
