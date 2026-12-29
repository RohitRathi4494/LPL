"use client";

/* eslint-disable @next/next/no-img-element */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { ArrowLeft, ExternalLink, Loader2, RotateCcw, Save, Users } from "lucide-react";
import { savePools } from "@/app/pools/edit/actions";
import { createClient } from "@/lib/supabase/client";
import {
  EMPTY_POOLS,
  POOL_CHANNEL,
  POOL_KEYS,
  POOL_LABELS,
  POOL_STORAGE_KEY,
  SLOTS_PER_POOL,
  buildPoolTeams,
  mapPools,
  normalisePools,
  toPoolKey,
  type PoolKey,
  type Pools,
} from "@/lib/pools/shared";
import { PoolStage, parseDrag, serializeDrag, type DragPayload } from "./pool-stage";

type FranchiseRow = { name: string; short_code: string | null; logo_url: string | null; };

export function PoolEditor({ franchises }: { franchises: FranchiseRow[] }) {
  const teams = useMemo(() => buildPoolTeams(franchises), [franchises]);
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.code, t])), [teams]);
  const validCodes = useMemo(() => new Set(teams.map((t) => t.code)), [teams]);

  const [pools, setPools] = useState<Pools>(EMPTY_POOLS);
  const poolsRef = useRef(pools);
  useEffect(() => {
    poolsRef.current = pools;
  }, [pools]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [trayOver, setTrayOver] = useState(false);
  const [saving, startSave] = useTransition();
  const [saveMsg, setSaveMsg] = useState<{ ok?: boolean; error?: string }>({});

  // Teams not yet placed in a pool.
  const placed = useMemo(() => {
    const s = new Set<string>();
    for (const c of POOL_KEYS.flatMap((k) => pools[k])) if (c) s.add(c);
    return s;
  }, [pools]);
  const tray = teams.filter((t) => !placed.has(t.code));

  const broadcast = useCallback((p: Pools) => {
    channelRef.current?.send({ type: "broadcast", event: "state", payload: p });
  }, []);

  // Load saved arrangement + wire the realtime broadcast channel.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(POOL_STORAGE_KEY);
      // One-time seed after mount (not during render) so SSR/client markup match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setPools(normalisePools(JSON.parse(raw), validCodes));
    } catch {
      /* ignore bad storage */
    }

    const supabase = createClient();
    const channel = supabase.channel(POOL_CHANNEL);
    channel
      // A newly-opened display asks for the current state; reply immediately.
      .on("broadcast", { event: "sync-request" }, () => {
        channel.send({ type: "broadcast", event: "state", payload: poolsRef.current });
      })
      .subscribe();
    channelRef.current = channel;

    // Heartbeat so a display that opens later always catches up within a few s.
    const hb = setInterval(() => {
      channel.send({ type: "broadcast", event: "state", payload: poolsRef.current });
    }, 4000);

    return () => {
      clearInterval(hb);
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [validCodes]);

  // Persist + broadcast on every change.
  const apply = useCallback(
    (next: Pools) => {
      setPools(next);
      setSaveMsg({}); // any change makes the last save message stale
      try {
        localStorage.setItem(POOL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      broadcast(next);
    },
    [broadcast],
  );

  const placeTeam = useCallback(
    (payload: DragPayload, to: PoolKey, index: number) => {
      const next: Pools = mapPools((k) => [...poolsRef.current[k]]);
      const { code, from, index: fromIndex } = payload;
      if (!validCodes.has(code)) return;
      const displaced = next[to][index];
      if (displaced === code) return; // dropped onto itself

      // Remove the dragged team from wherever it currently sits.
      for (const p of POOL_KEYS) {
        const i = next[p].indexOf(code);
        if (i >= 0) next[p][i] = null;
      }
      next[to][index] = code;

      // If the target was occupied: swap back into the source slot (when the
      // drag came from a slot), otherwise the displaced team returns to the tray.
      if (displaced) {
        const source = toPoolKey(from);
        if (source) next[source][fromIndex] = displaced;
      }
      apply(next);
    },
    [apply, validCodes],
  );

  const removeAt = useCallback(
    (pool: PoolKey, index: number) => {
      const next: Pools = mapPools((k) => [...poolsRef.current[k]]);
      next[pool][index] = null;
      apply(next);
    },
    [apply],
  );

  const reset = useCallback(() => apply(EMPTY_POOLS), [apply]);

  const complete = teams.length > 0 && tray.length === 0;
  const save = () =>
    startSave(async () => {
      const sent = poolsRef.current;
      const result = await savePools(sent);
      if (poolsRef.current === sent) setSaveMsg(result);
    });

  return (
    <div className="flex h-dvh flex-col bg-[#3d060c]">
      {/* Control bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-white/10 bg-[#5c0a12] px-4 py-2.5 text-white">
        <Link
          href="/admin/franchises"
          className="inline-flex items-center gap-1.5 rounded-sm border border-white/20 px-3 py-1.5 text-xs text-white/85 transition-colors hover:border-white/50 hover:text-white"
        >
          <ArrowLeft className="size-3.5" /> Back to admin
        </Link>
        <span className="font-heading text-sm font-bold tracking-wide uppercase">
          Pool Creation
        </span>
        {POOL_KEYS.map((k) => (
          <span
            key={k}
            className="inline-flex items-center gap-1.5 rounded-sm bg-amber-400/15 px-2.5 py-1 font-mono text-xs text-amber-300"
          >
            <Users className="size-3.5" /> {POOL_LABELS[k]}{" "}
            {pools[k].filter(Boolean).length}/{SLOTS_PER_POOL}
          </span>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <span role="status" className="text-xs text-white/80">
            {saveMsg.error ?? (saveMsg.ok ? "Saved to fixtures & points table" : "")}
          </span>
          <button
            type="button"
            onClick={save}
            disabled={!complete || saving}
            title={complete ? undefined : "Place every team first"}
            className="inline-flex items-center gap-1.5 rounded-sm bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#3d060c] transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {saving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Save pools
          </button>
          <Link
            href="/pools"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-sm border border-white/20 px-3 py-1.5 text-xs text-white/85 transition-colors hover:border-white/50 hover:text-white"
          >
            <ExternalLink className="size-3.5" /> Open display
          </Link>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-sm border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 transition-colors hover:bg-rose-500/15"
          >
            <RotateCcw className="size-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="min-h-0 flex-1">
        <PoolStage
          teams={teamMap}
          pools={pools}
          interactive
          onDropTeam={placeTeam}
          onRemove={removeAt}
        />
      </div>

      {/* Team tray — drag these into the pool slots; drop here to unassign. */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setTrayOver(true);
        }}
        onDragLeave={() => setTrayOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setTrayOver(false);
          const payload = parseDrag(e.dataTransfer.getData("text/plain"));
          const from = toPoolKey(payload?.from);
          if (payload && from) removeAt(from, payload.index);
        }}
        className={`flex min-h-[112px] items-center gap-3 overflow-x-auto border-t px-4 py-3 transition-colors ${
          trayOver ? "border-amber-400 bg-amber-400/10" : "border-white/10 bg-[#5c0a12]"
        }`}
      >
        {tray.length === 0 ? (
          <span className="px-2 text-sm text-white/50">
            All teams assigned. Drag a crest here to send it back.
          </span>
        ) : (
          tray.map((t) => (
            <div
              key={t.code}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  "text/plain",
                  serializeDrag({ code: t.code, from: "tray", index: -1 }),
                );
                e.dataTransfer.effectAllowed = "move";
              }}
              className="flex w-[84px] flex-none cursor-grab flex-col items-center gap-1 active:cursor-grabbing"
              title={t.name}
            >
              <img
                src={t.logo}
                alt={t.name}
                className="size-14 object-contain drop-shadow"
                draggable={false}
              />
              <span className="line-clamp-1 max-w-full text-center text-[10px] text-white/70">
                {t.name}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
