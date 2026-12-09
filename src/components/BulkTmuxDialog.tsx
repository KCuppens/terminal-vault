import { useEffect, useState, type FormEvent } from "react";

import { getIpc, type Host } from "../ipc";
import { BULK_SLOTS, groupSessions, OPEN_ALL_SHAPES, sortSessions, type BulkSlot, type OpenAllShape } from "../lib/bulkTmux";
import { errorText } from "../lib/errors";
import type { ArrangeMode } from "../lib/panes";
import { TMUX_NAME } from "../lib/tmuxName";
import { Modal } from "./Modal";

interface Props {
  hosts: Host[];
  onSubmit(slots: BulkSlot[], mode: ArrangeMode): void;
  /** One group of slots per new tab, tiled with `mode`. */
  onSubmitAll(groups: BulkSlot[][], mode: ArrangeMode): void;
  onClose(): void;
}

interface Row {
  hostId: string;
  tmux: string;
}

const EMPTY_ROW: Row = { hostId: "", tmux: "" };

export function BulkTmuxDialog({ hosts, onSubmit, onSubmitAll, onClose }: Props) {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: BULK_SLOTS }, () => EMPTY_ROW));
  const [mode, setMode] = useState<ArrangeMode>("columns");
  const [touched, setTouched] = useState(false);
  const [allHost, setAllHost] = useState("");
  const [allBusy, setAllBusy] = useState(false);
  const [allError, setAllError] = useState<string | null>(null);
  const [allSessions, setAllSessions] = useState<string[] | null>(null);
  const [allShape, setAllShape] = useState<OpenAllShape>("3x1");
  const shape = OPEN_ALL_SHAPES[allShape];
  const allTabs = allSessions === null ? 0 : Math.ceil(allSessions.length / shape.size);

  // Choosing a host lists its tmux sessions right away, so what "open all" will do is visible before pressing it.
  useEffect(() => {
    setAllSessions(null);
    setAllError(null);
    const host = hosts.find((h) => h.id === allHost);
    if (!host) return;
    if (host.key_id === null) {
      setAllError(`${host.name} has no key`);
      return;
    }
    let live = true;
    setAllBusy(true);
    getIpc()
      .tmuxSessions(host.id)
      .then((list) => {
        if (!live) return;
        const sorted = sortSessions(list);
        setAllSessions(sorted);
        if (sorted.length === 0) setAllError(`No tmux sessions found on ${host.name}`);
      })
      .catch((err) => {
        if (live) setAllError(errorText(err));
      })
      .finally(() => {
        if (live) setAllBusy(false);
      });
    return () => {
      live = false;
      setAllBusy(false);
    };
  }, [allHost, hosts]);

  const hostById = new Map(hosts.map((h) => [h.id, h]));
  const rowError = (row: Row): string | null => {
    if (row.hostId === "") return null;
    const host = hostById.get(row.hostId);
    if (!host) return "Unknown host";
    if (host.key_id === null) return `${host.name} has no key`;
    const name = row.tmux.trim();
    if (name !== "" && !TMUX_NAME.test(name)) return "Use letters, digits, ., _ or -";
    return null;
  };
  const errors = rows.map(rowError);
  const used = rows.filter((r) => r.hostId !== "").length;
  const invalid = errors.some((e) => e !== null);

  function patch(i: number, change: Partial<Row>) {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...change } : r)));
  }

  function setAllHosts(hostId: string) {
    setRows((rs) => rs.map((r) => ({ ...r, hostId })));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (invalid || used === 0) return;
    onSubmit(
      rows.map((r) => ({
        hostId: r.hostId === "" ? null : r.hostId,
        tmux: r.tmux.trim(),
        title: hostById.get(r.hostId)?.name ?? "",
      })),
      mode,
    );
  }

  function openAll() {
    const host = hostById.get(allHost);
    if (!host || allSessions === null || allSessions.length === 0) return;
    onSubmitAll(groupSessions(host, allSessions, shape.size), shape.mode);
  }

  return (
    <Modal
      title="Start tmux sessions"
      subtitle="Opens a new tab with six terminals, or one tab per three or six sessions of a host. A session that does not exist yet is created."
      size="md"
      className="kdlg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="bulk-tmux" className="btn primary" disabled={touched && (invalid || used === 0)}>
            Start {used} {used === 1 ? "session" : "sessions"}
          </button>
        </>
      }
    >
      <form id="bulk-tmux" className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="bulk-open-all">Open every tmux session of a host</label>
          <div className="inline" style={{ gap: "8px" }}>
            <select
              id="bulk-open-all"
              className="input"
              value={allHost}
              onChange={(e) => {
                setAllHost(e.target.value);
                setAllError(null);
              }}
            >
              <option value="">Choose a host...</option>
              {hosts.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Terminals per tab"
              className="input"
              value={allShape}
              onChange={(e) => setAllShape(e.target.value as OpenAllShape)}
            >
              <option value="3x1">3 x 1 (3 per tab)</option>
              <option value="3x2">3 x 2 (6 per tab)</option>
            </select>
            <button
              type="button"
              className="btn"
              disabled={allBusy || allSessions === null || allSessions.length === 0}
              onClick={openAll}
            >
              {allBusy
                ? "Checking..."
                : allSessions !== null && allSessions.length > 0
                  ? `Open all ${allSessions.length} in ${allTabs} tab${allTabs === 1 ? "" : "s"}`
                  : "Open all"}
            </button>
          </div>
          {allSessions !== null && allSessions.length > 0 && (
            <p className="hint">Found on this host: {allSessions.join(", ")}</p>
          )}
          {allError !== null && <p className="error-text">{allError}</p>}
        </div>
        <div className="field">
          <label htmlFor="bulk-all">Same host for all six</label>
          <select id="bulk-all" className="input" value="" onChange={(e) => e.target.value !== "" && setAllHosts(e.target.value)} data-autofocus>
            <option value="">Choose to fill every pane...</option>
            {hosts.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="bulk-mode">Layout</label>
          <select id="bulk-mode" className="input" value={mode} onChange={(e) => setMode(e.target.value as ArrangeMode)}>
            <option value="columns">Six side by side</option>
            <option value="grid">Grid (3 x 2)</option>
            <option value="rows">Stacked</option>
          </select>
        </div>
        {rows.map((row, i) => {
          const error = errors[i];
          return (
            <div className="field" key={i}>
              <span className="label">Pane {i + 1}</span>
              <div className="inline" style={{ gap: "8px" }}>
                <select
                  aria-label={`Pane ${i + 1} host`}
                  className="input"
                  value={row.hostId}
                  onChange={(e) => patch(i, { hostId: e.target.value })}
                >
                  <option value="">Leave empty</option>
                  {hosts.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
                <input
                  aria-label={`Pane ${i + 1} tmux session`}
                  className="input"
                  placeholder="tmux session (blank = plain shell)"
                  spellCheck={false}
                  value={row.tmux}
                  disabled={row.hostId === ""}
                  aria-invalid={error !== null ? true : undefined}
                  onChange={(e) => patch(i, { tmux: e.target.value })}
                />
              </div>
              {error !== null && <p className="error-text">{error}</p>}
            </div>
          );
        })}
        {touched && used === 0 && <p className="error-text">Pick a host for at least one pane.</p>}
      </form>
    </Modal>
  );
}
