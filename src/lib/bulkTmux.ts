import type { Action, ArrangeMode } from "./panes";

export const BULK_SLOTS = 6;

export interface BulkSlot {
  /** `null` leaves the pane empty so a host can be picked later. */
  hostId: string | null;
  /** tmux session to attach or create; `""` opens a plain shell. */
  tmux: string;
  title: string;
}

/** Shapes "open all" can tile one host's sessions into; each tab holds `size` panes, three per row. */
export const OPEN_ALL_SHAPES = {
  "3x1": { size: 3, mode: "columns" },
  "3x2": { size: 6, mode: "grid" },
} as const satisfies Record<string, { size: number; mode: ArrangeMode }>;

export type OpenAllShape = keyof typeof OPEN_ALL_SHAPES;

/** Actions that open one new tab holding one pane per slot, each started on its own host and tmux session. */
export function planBulkTab(slots: BulkSlot[], mode: ArrangeMode, uuid: () => string): Action[] {
  if (slots.length === 0) throw new Error("expected at least one slot");
  const paneIds = slots.map(() => uuid());
  const actions: Action[] = [
    { type: "newTab", tabId: uuid(), paneId: paneIds[0]! },
    {
      type: "arrange",
      mode,
      splitIds: Array.from({ length: slots.length - 1 }, uuid),
      fill: { count: slots.length, paneIds: paneIds.slice(1) },
    },
  ];
  slots.forEach((slot, i) => {
    if (slot.hostId !== null) {
      actions.push({ type: "assignHost", paneId: paneIds[i]!, hostId: slot.hostId, title: slot.title, tmux: slot.tmux });
    }
  });
  return actions;
}

/** Orders session names the way people count: `s2` before `s10`. */
export function sortSessions(sessions: string[]): string[] {
  return [...sessions].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/** Splits every tmux session of one host into groups of `size`; the last group is padded with empty panes. */
export function groupSessions(host: { id: string; name: string }, sessions: string[], size: number): BulkSlot[][] {
  const groups: BulkSlot[][] = [];
  for (let i = 0; i < sessions.length; i += size) {
    const slots: BulkSlot[] = sessions
      .slice(i, i + size)
      .map((tmux) => ({ hostId: host.id, tmux, title: host.name }));
    while (slots.length < size) slots.push({ hostId: null, tmux: "", title: "" });
    groups.push(slots);
  }
  return groups;
}
