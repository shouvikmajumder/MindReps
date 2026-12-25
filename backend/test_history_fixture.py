import json
from pathlib import Path


def test_expected_history_quotes_match_recorded_spans():
    fixture_path = Path(__file__).with_name("fixtures") / "french_assembly.json"
    fixture = json.loads(fixture_path.read_text(encoding="utf-8"))
    passage = fixture["passage"]

    assert {"cause", "sequence"} <= {item["kind"] for item in fixture["expected_concepts"]}
    for item in fixture["expected_concepts"]:
        start, end = item["start"], item["end"]
        # Offsets count Unicode code points in the decoded passage, with an exclusive end.
        assert 0 <= start < end <= len(passage), item["claim"]
        assert passage[start:end] == item["quote"], item["claim"]
