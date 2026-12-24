"""The committed snapshots must still match what the API promises today."""
import json
from pathlib import Path

import pytest

from models.schemas import GraphResponse, ImpactResponse, ProjectSummary, TourResponse

DEMO_DIR = Path(__file__).resolve().parents[2] / "frontend" / "public" / "demo"
SLUGS = ["flask", "express", "fastapi-template"]


def strict(model, data):
    # A key the model no longer has, or one it gained, both mean "re-export".
    assert set(model.model_validate(data).model_dump(by_alias=True)) == set(data)


@pytest.mark.parametrize("slug", SLUGS)
def test_snapshot_matches_api_models(slug):
    data = json.loads((DEMO_DIR / f"{slug}.json").read_text(encoding="utf-8"))
    strict(ProjectSummary, data["summary"])
    strict(GraphResponse, data["graph"])
    for mode in ("trace", "foundation"):
        strict(TourResponse, data["tour"][mode])
    assert set(data["impact"]) == {n["id"] for n in data["graph"]["nodes"]}
    for impact in data["impact"].values():
        strict(ImpactResponse, impact)
    assert data["summary"]["isPrivate"] is False
