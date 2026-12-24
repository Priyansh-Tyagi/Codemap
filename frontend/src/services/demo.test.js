import { afterEach, describe, expect, it, vi } from "vitest";
import api, { getFileImpact, getProjectGraph, getProjectSummary, getProjectTour } from "./api";

const snapshot = {
  snapshotDate: "2026-12-24",
  summary: { projectId: "x" },
  graph: { nodes: [], edges: [] },
  tour: { trace: { mode: "trace" }, foundation: { mode: "foundation" } },
  impact: { "a.py": { fileId: "a.py" } },
};

afterEach(() => vi.restoreAllMocks());

describe("demo projects", () => {
  it("answers every read from the static file and never calls the backend", async () => {
    const backend = vi.spyOn(api, "get");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot }));

    expect(await getProjectGraph("demo-flask")).toEqual(snapshot.graph);
    expect((await getProjectSummary("demo-flask")).snapshotDate).toBe("2026-12-24");
    expect(await getProjectTour("demo-flask", "foundation")).toEqual(snapshot.tour.foundation);
    expect(await getFileImpact("demo-flask", "a.py")).toEqual(snapshot.impact["a.py"]);

    expect(backend).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/demo/flask.json");
    vi.unstubAllGlobals();
  });

  it("treats an unknown demo as not found", async () => {
    await expect(getProjectGraph("demo-nope")).rejects.toMatchObject({ response: { status: 404 } });
  });
});
