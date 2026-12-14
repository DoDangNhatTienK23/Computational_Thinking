import io
import json
import unittest
import wave
import os
from dataclasses import dataclass
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from scripts import speaking_ai as ai
from scripts import speaking_server as server
from scripts.speaking_asr_benchmark import word_errors, words


def silent_wav(seconds):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(ai.SAMPLE_RATE)
        output.writeframes(b"\x00\x00" * int(ai.SAMPLE_RATE * seconds))
    return buffer.getvalue()


class SpeakingTest(unittest.TestCase):
    def test_local_pronunciation_band_requires_opt_in_and_enough_evidence(self):
        words = [{"syllables": [{"stress": 1, "stressProbability": 0.8}]}] * 60
        parts = [(12, 0.8, 0.8)] * 4
        with patch.dict(os.environ, {"SPEAKING_PRONUNCIATION_PILOT": "0"}):
            self.assertIsNone(ai.pronunciation.experimental_band(words, parts, 40)["band"])
        with patch.dict(os.environ, {"SPEAKING_PRONUNCIATION_PILOT": "1"}):
            self.assertEqual(ai.pronunciation.experimental_band(words, parts, 40)["band"], 7)
            result = ai.pronunciation.experimental_band(words, parts, 15)
            self.assertIsNone(result["band"])
            self.assertEqual(result["bandReason"], "pronunciation_insufficient_evidence")

    def test_overall_band_waits_for_all_criteria_and_rounds_half_up(self):
        bands = {name: {"band": 7} for name in ai.Grade.model_fields}
        bands["fluencyCoherence"]["band"] = 6
        bands["pronunciation"] = {"band": None}
        self.assertIsNone(ai.pronunciation.overall_band(bands))
        bands["pronunciation"]["band"] = 7
        self.assertEqual(ai.pronunciation.overall_band(bands), 7)
        bands["pronunciation"]["band"] = 6
        self.assertEqual(ai.pronunciation.overall_band(bands), 6.5)

    def test_transcript_removes_decoder_replacement_markers(self):
        @dataclass
        class Segment:
            text: str

        asr = Mock()
        asr.transcribe.return_value = ([Segment(" I fixed the tire.\ufffd"), Segment("\ufffd")], None)
        self.assertEqual(ai.transcribe(asr, None), [Segment("I fixed the tire.")])

    def test_decoder_rejects_invalid_and_overlong_audio(self):
        self.assertEqual(len(ai.decode_audio(silent_wav(1))), ai.SAMPLE_RATE)
        for data, code in [(b"", "empty_audio"), (b"not audio", "invalid_audio"),
                           (silent_wav(121), "audio_too_long")]:
            with self.subTest(code=code), self.assertRaises(ai.SpeakingError) as error:
                ai.decode_audio(data)
            self.assertEqual(error.exception.code, code)

    def test_silence_is_not_sent_to_the_grader(self):
        with patch.object(ai, "grade_answer") as grade:
            with self.assertRaises(ai.SpeakingError) as error:
                ai.assess(None, ai.CARDS["useful-skill"], silent_wav(8), None)
            self.assertEqual(error.exception.code, "insufficient_speech")
            grade.assert_not_called()

    def test_invalid_evidence_is_retried_and_valid_evidence_comes_from_asr(self):
        segment = {"id": 1, "startSeconds": 0.5, "endSeconds": 5, "text": "I learned a skill."}

        def response(segment_id):
            item = {
                "band": 6, "feedback": "Bạn nêu ý khá rõ.", "nextStep": "Thêm ví dụ cụ thể.",
                "evidenceSegmentIds": [segment_id],
            }
            return {"message": {"content": json.dumps({
                name: item for name in ai.Grade.model_fields
            })}}

        with patch.object(ai, "ollama_request", side_effect=[response(42), response(1)]) as model:
            criteria = ai.grade_answer(ai.CARDS["useful-skill"], [segment], {})
        self.assertEqual(model.call_count, 2)
        self.assertEqual(criteria["lexicalResource"]["evidence"], [segment])
        self.assertEqual(criteria["lexicalResource"]["status"], "experimental")

    def test_loopback_api_lists_the_cue_cards_and_rejects_cross_origin_posts(self):
        client = TestClient(server.app, base_url="http://127.0.0.1:8002")
        cards = client.get(f"{ai.BASE_ROUTE}/prompts").json()
        self.assertEqual(len(cards), 5)
        self.assertEqual(cards[0]["maxSpeakSeconds"], 120)
        response = client.post(f"{ai.BASE_ROUTE}/assess", headers={"Origin": "https://example.com"})
        self.assertEqual(response.status_code, 403)
        response = client.post(
            f"{ai.BASE_ROUTE}/assess", data={"promptId": "missing"}, files={"audio": b"test"},
        )
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["code"], "unknown_prompt")

    def test_practice_token_is_checked_before_processing(self):
        client = TestClient(server.app, base_url="http://127.0.0.1:8002")
        path = f"{ai.BASE_ROUTE}/practice/reference"
        with patch.dict(os.environ, {"SPEAKING_PRACTICE_TOKEN": "test-token"}):
            self.assertEqual(client.post(path).status_code, 401)
            self.assertEqual(client.post(path, headers={"Authorization": "Bearer wrong"}).status_code, 401)
            response = client.post(path, headers={"Authorization": "Bearer test-token"})
            self.assertEqual(response.status_code, 422)  # Authenticated, then rejected for missing text.

    def test_benchmark_counts_word_edits(self):
        self.assertEqual(word_errors(words("I'm at the park."), words("I’m in the park now")), 2)


if __name__ == "__main__":
    unittest.main()
