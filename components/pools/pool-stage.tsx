"use client";

/* eslint-disable @next/next/no-img-element */
// Plain <img>: crests are sized in container-query units from the CSS module,
// which next/image can't express cleanly, and they're a fixed set of local PNGs.

import { useState } from "react";
import {
  POOL_KEYS,
  POOL_LABELS,
  toPoolKey,
  type PoolKey,
  type Pools,
  type PoolTeam,
} from "@/lib/pools/shared";
import { site } from "@/lib/site";
import styles from "./pool-stage.module.css";

export type DragPayload = { code: string; from: "tray" | PoolKey; index: number };

export function serializeDrag(p: DragPayload): string {
  return `${p.code}|${p.from}|${p.index}`;
}
export function parseDrag(s: string): DragPayload | null {
  const [code, source, idx] = s.split("|");
  const from = source === "tray" ? source : toPoolKey(source);
  if (!code || !from) return null;
  return { code, from, index: Number(idx) || 0 };
}

/**
 * Renders one panel per pool, each with its team slots. Used both for the admin
 * editor (interactive drag/drop) and the public display (read-only). Everything
 * is sized in container units over a 16:9 stage.
 */
export function PoolStage({
  teams,
  pools,
  interactive = false,
  onDropTeam,
  onRemove,
}: {
  teams: Map<string, PoolTeam>;
  pools: Pools;
  interactive?: boolean;
  onDropTeam?: (payload: DragPayload, to: PoolKey, index: number) => void;
  onRemove?: (pool: PoolKey, index: number) => void;
}) {
  const [over, setOver] = useState<string | null>(null);

  const renderSlot = (pool: PoolKey, index: number) => {
    const code = pools[pool][index];
    const team = code ? teams.get(code) : undefined;
    const key = `${pool}-${index}`;
    const isOver = over === key;

    const classes = [styles.slot];
    if (interactive) {
      classes.push(styles.slotInteractive);
      if (!team) classes.push(styles.slotEmptyEdit);
      if (isOver) classes.push(styles.slotOver);
      if (team) classes.push(styles.filledDraggable);
    }

    return (
      <div
        key={key}
        className={classes.join(" ")}
        draggable={interactive && !!team}
        onDragStart={
          interactive && team
            ? (e) => {
                e.dataTransfer.setData(
                  "text/plain",
                  serializeDrag({ code: team.code, from: pool, index }),
                );
                e.dataTransfer.effectAllowed = "move";
              }
            : undefined
        }
        onDragOver={
          interactive
            ? (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setOver(key);
              }
            : undefined
        }
        onDragLeave={interactive ? () => setOver((o) => (o === key ? null : o)) : undefined}
        onDrop={
          interactive
            ? (e) => {
                e.preventDefault();
                setOver(null);
                const payload = parseDrag(e.dataTransfer.getData("text/plain"));
                if (payload) onDropTeam?.(payload, pool, index);
              }
            : undefined
        }
      >
        {team && (
          <>
            <img className={styles.logo} src={team.logo} alt="" />
            <span className={styles.name}>{team.name}</span>
            {interactive && (
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${team.name}`}
                onClick={() => onRemove?.(pool, index)}
                onDragStart={(e) => e.preventDefault()}
              >
                ×
              </button>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div className={styles.root}>
      <div className={styles.stage}>
        <h1 className={styles.title}>
          {site.shortName} {site.season} <em>Pools</em>
        </h1>
        <div className={styles.panels}>
          {POOL_KEYS.map((k) => (
            <section key={k} className={styles.panel}>
              <h2 className={styles.panelTitle}>{POOL_LABELS[k]}</h2>
              <div className={styles.slots}>
                {pools[k].map((_, i) => renderSlot(k, i))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
