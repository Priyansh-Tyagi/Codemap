"""Regenerate the static demo snapshots by running the real API in-process.

Usage (from backend/, venv active):  python scripts/export_demos.py
"""
import json
import os
import sys
import tempfile
from datetime import date
from pathlib import Path
from urllib.parse import quote

BACKEND = Path(__file__).resolve().parents[1]
OUT = BACKEND.parent / "frontend" / "public" / "demo"
DEMOS = {
    "flask": "pallets/flask",
    "express": "expressjs/express",
    "fastapi-template": "fastapi/full-stack-fastapi-template",
}


def get(client, url, **params):
    response = client.get(url, params=params)
    response.raise_for_status()
    return response.json()


def main():
    # A throwaway DB, so exporting never touches your real projects.
    os.environ["CODEMAP_DB_PATH"] = str(Path(tempfile.mkdtemp()) / "export.db")
    sys.path.insert(0, str(BACKEND / "app"))
    from fastapi.testclient import TestClient
    from main import app

    client = TestClient(app, base_url="http://localhost")
    OUT.mkdir(parents=True, exist_ok=True)
    results = {}
    for slug, repo in DEMOS.items():
        response = client.post("/api/analyze", json={"githubUrl": f"https://github.com/{repo}"})
        if response.status_code != 200:
            sys.exit(f"{repo}: {response.status_code} {response.text}")
        base = f"/api/projects/{response.json()['projectId']}"
        graph = get(client, f"{base}/graph")
        summary = get(client, base)
        if summary.get("isPrivate") or not graph["nodes"]:
            sys.exit(f"{repo}: private or empty, refusing to publish")
        results[slug] = {
            "snapshotDate": date.today().isoformat(),
            "summary": summary,
            "graph": graph,
            "tour": {m: get(client, f"{base}/tour", mode=m) for m in ("trace", "foundation")},
            "impact": {
                n["id"]: get(client, f"{base}/files/{quote(n['id'])}/impact")
                for n in graph["nodes"]
            },
        }
        print(f"{slug}: {len(graph['nodes'])} files, {len(graph['edges'])} edges")
    # Write only after every repo succeeded, so a failure can't leave a mixed set.
    for slug, data in results.items():
        (OUT / f"{slug}.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
