import { useState, type KeyboardEvent } from "react";

import type { Layout, SplitDir } from "../ipc";
import { arrangement, gridSize, type ArrangeMode, type Pane, type TabState } from "../lib/panes";
import { shortcutKeys } from "../lib/shortcuts";
import { Menu, type MenuItem } from "./Menu";
import { Icon, StatusDot, type DotState, type IconName } from "./ui";

interface Props {
  tabs: TabState[];
  active: string | null;
  tabStates: Record<string, DotState>;
  layouts: Layout[];
  root: Pane | null;
  onArrange(mode: ArrangeMode, count?: number): void;
  onSelect(tabId: string): void;
  onClose(tabId: string): void;
  onNew(): void;
  onSplit(dir: SplitDir): void;
  onSaveLayout(): void;
  onBulkTmux(): void;
  onOpenLayout(layout: Layout): void;
  onMergeTabs?(sourceTabId: string, targetTabId: string): void;
  onReorderTabs?(sourceTabId: string, targetTabId: string): void;
}
const tabDomId = (id: string) => `tab-${id}`;

const SIX = 6;

const ARRANGE: { mode: ArrangeMode; count?: number; label: string; icon: IconName }[] = [
  { mode: "columns", label: "Side by side", icon: "tileColumns" },
  { mode: "columns", count: SIX, label: "Six side by side", icon: "tileSix" },
  { mode: "grid", count: SIX, label: "Grid", icon: "grid" },
  { mode: "rows", label: "Stacked", icon: "tileRows" },
];

export function TabBar({
  tabs,
  active,
  tabStates,
  layouts,
  root,
  onArrange,
  onSelect,
  onClose,
  onNew,
  onSplit,
  onSaveLayout,
  onBulkTmux,
  onOpenLayout,
  onMergeTabs,
  onReorderTabs,
}: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; action: "merge" | "reorder" } | null>(null);
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((t) => t.id === active);
    if (index < 0) return;
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    const target = tabs[next];
    if (!target) return;
    onSelect(target.id);
    document.getElementById(tabDomId(target.id))?.focus();
  }

  const hasTab = tabs.length > 0;
  const mode = root ? arrangement(root) : null;
  const size = root ? gridSize(root) : null;
  const items: MenuItem[] = [
    { label: "Split right", icon: "splitH", disabled: !hasTab, onSelect: () => onSplit("H") },
    { label: "Split down", icon: "splitV", disabled: !hasTab, onSelect: () => onSplit("V") },
    { label: "Save layout...", icon: "layout", disabled: !hasTab, onSelect: onSaveLayout },
    { label: "Start tmux sessions in six terminals...", icon: "terminal", onSelect: onBulkTmux, separatorBefore: true },
    ...layouts.map((l, i) => ({
      label: `Open layout: ${l.name}`,
      icon: "layout" as const,
      separatorBefore: i === 0,
      onSelect: () => onOpenLayout(l),
    })),
  ];

  return (
    <div className="tabbar">
      <div className="tabs" role="tablist" aria-label="Terminals" onKeyDown={onKeyDown}>
        {tabs.map((tab) => {
          const selected = tab.id === active;
          const isDragging = draggingId === tab.id;
          const isTarget = dropTarget?.id === tab.id;
          const targetAction = isTarget ? dropTarget?.action : null;
          const className = [
            "tab",
            selected ? "active" : "",
            isDragging ? "dragging" : "",
            targetAction === "merge" ? "drop-merge" : "",
            targetAction === "reorder" ? "drop-reorder" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <div
              key={tab.id}
              className={className}
              draggable
              onDragStart={(e) => {
                setDraggingId(tab.id);
                e.dataTransfer.setData("text/plain", tab.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => {
                setDraggingId(null);
                setDropTarget(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!draggingId || draggingId === tab.id) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const offset = e.clientX - rect.left;
                const ratio = offset / rect.width;
                const action = ratio < 0.2 || ratio > 0.8 ? "reorder" : "merge";
                setDropTarget({ id: tab.id, action });
                e.dataTransfer.dropEffect = "move";
              }}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                if (dropTarget?.id === tab.id) setDropTarget(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const sourceId = draggingId || e.dataTransfer.getData("text/plain");
                const targetAction = dropTarget?.action ?? "merge";
                setDraggingId(null);
                setDropTarget(null);
                if (!sourceId || sourceId === tab.id) return;
                if (targetAction === "reorder") {
                  onReorderTabs?.(sourceId, tab.id);
                } else {
                  onMergeTabs?.(sourceId, tab.id);
                }
              }}
            >
              <button
                type="button"
                role="tab"
                id={tabDomId(tab.id)}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className="tab-label"
                onClick={() => onSelect(tab.id)}
                onAuxClick={(e) => {
                  if (e.button === 1) onClose(tab.id);
                }}
              >
                <StatusDot state={tabStates[tab.id] ?? "none"} />
                <span className="tab-title">{tab.title}</span>
              </button>
              <button
                type="button"
                className="icon-btn tab-close"
                aria-label={`Close tab ${tab.title}`}
                onClick={() => onClose(tab.id)}
              >
                <Icon name="close" size={15} />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          className="icon-btn tab-new"
          aria-label="New tab"
          title={`New tab (${shortcutKeys("newTab").join("+")})`}
          onClick={onNew}
        >
          <Icon name="plus" size={22} />
        </button>
      </div>
      <div className="arrange" role="group" aria-label="Arrange panes">
        {ARRANGE.map((a) => {
          const six = size?.cols === SIX && size.rows === 1;
          const pressed =
            a.mode === "columns" ? (a.count ? six : mode === "columns" && !six) : mode === a.mode;
          return (
            <button
              key={a.label}
              type="button"
              className={pressed ? "arrange-btn active" : "arrange-btn"}
              aria-label={a.label}
              title={a.label}
              aria-pressed={pressed}
              disabled={!root}
              onClick={() => onArrange(a.mode, a.count)}
            >
              <Icon name={a.icon} size={20} />
            </button>
          );
        })}
      </div>
      <Menu label="Layout" items={items} className="layout-switch">
        {size ? `${size.cols} × ${size.rows}` : "1 × 1"}
        <Icon name="chevronsUpDown" size={14} />
      </Menu>
    </div>
  );
}
