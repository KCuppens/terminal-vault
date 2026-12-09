import { describe, expect, it } from "vitest";

import { groupSessions, OPEN_ALL_SHAPES, planBulkTab, sortSessions, type BulkSlot } from "./bulkTmux";
import { computeGeometry, emptyWorkspace, gridSize, workspaceReducer } from "./panes";

function counter() {
  let n = 0;
  return () => `id${n++}`;
}

const slot = (hostId: string | null, tmux = ""): BulkSlot => ({ hostId, tmux, title: hostId ?? "" });

describe("planBulkTab", () => {
  it("opens one tab of six panes, each with its own host and tmux session", () => {
    const slots = [slot("a", "w1"), slot("a", "w2"), slot("b", ""), slot(null), slot("c", "x"), slot("c", "y")];
    const ws = planBulkTab(slots, "columns", counter()).reduce(workspaceReducer, emptyWorkspace);
    expect(ws.tabs).toHaveLength(1);
    const root = ws.tabs[0]!.root;
    expect(gridSize(root)).toEqual({ cols: 6, rows: 1 });
    const leaves = computeGeometry(root).leaves;
    expect(leaves.map((l) => l.hostId)).toEqual(["a", "a", "b", null, "c", "c"]);
    expect(leaves.map((l) => l.tmux)).toEqual(["w1", "w2", "", undefined, "x", "y"]);
  });

  it("grid mode lays six panes out as 3 x 2", () => {
    const slots = Array.from({ length: 6 }, () => slot("a", "s"));
    const ws = planBulkTab(slots, "grid", counter()).reduce(workspaceReducer, emptyWorkspace);
    expect(gridSize(ws.tabs[0]!.root)).toEqual({ cols: 3, rows: 2 });
  });
});

describe("groupSessions", () => {
  it("chunks sessions by six and pads the last group with empty panes", () => {
    const names = Array.from({ length: 8 }, (_, i) => `s${i}`);
    const groups = groupSessions({ id: "h", name: "Host" }, names, 6);
    expect(groups.map((g) => g.length)).toEqual([6, 6]);
    expect(groups[0]!.map((s) => s.tmux)).toEqual(names.slice(0, 6));
    expect(groups[1]!.map((s) => s.hostId)).toEqual(["h", "h", null, null, null, null]);
    expect(groupSessions({ id: "h", name: "Host" }, [], 6)).toEqual([]);
  });

  it("3 x 1 opens one row of three per tab and keeps three columns in the last tab", () => {
    const names = Array.from({ length: 7 }, (_, i) => `s${i}`);
    const { size, mode } = OPEN_ALL_SHAPES["3x1"];
    const groups = groupSessions({ id: "h", name: "Host" }, names, size);
    const uuid = counter();
    const ws = groups.flatMap((g) => planBulkTab(g, mode, uuid)).reduce(workspaceReducer, emptyWorkspace);
    expect(ws.tabs).toHaveLength(3);
    for (const t of ws.tabs) expect(gridSize(t.root)).toEqual({ cols: 3, rows: 1 });
    expect(computeGeometry(ws.tabs[2]!.root).leaves.map((l) => l.tmux)).toEqual(["s6", undefined, undefined]);
  });

  it("3 x 2 opens two rows of three per tab", () => {
    const { size, mode } = OPEN_ALL_SHAPES["3x2"];
    const groups = groupSessions({ id: "h", name: "Host" }, ["a", "b", "c", "d"], size);
    const ws = planBulkTab(groups[0]!, mode, counter()).reduce(workspaceReducer, emptyWorkspace);
    expect(ws.tabs).toHaveLength(1);
    expect(gridSize(ws.tabs[0]!.root)).toEqual({ cols: 3, rows: 2 });
  });
});

describe("sortSessions", () => {
  it("counts 2 before 10 instead of sorting as text", () => {
    expect(sortSessions(["s10", "s2", "s1", "s11", "s3"])).toEqual(["s1", "s2", "s3", "s10", "s11"]);
  });
});
