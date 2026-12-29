"use client";

import { useActionState, useState } from "react";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import {
  deleteSponsor,
  saveSponsor,
  type SponsorState,
} from "@/app/admin/(protected)/sponsors/actions";
import { LogoUpload } from "@/components/admin/logo-upload";
import { SPONSOR_LABEL_SUGGESTIONS } from "@/lib/site";
import type { Sponsor } from "@/lib/types";

const fieldClass =
  "w-full rounded-sm border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary";
const labelClass =
  "font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase";

export function SponsorManager({ sponsors }: { sponsors: Sponsor[] }) {
  const [adding, setAdding] = useState(false);
  const nextOrder = Math.max(0, ...sponsors.map((s) => s.display_order)) + 1;

  return (
    <div className="flex flex-col gap-4">
      <datalist id="sponsor-labels">
        {SPONSOR_LABEL_SUGGESTIONS.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>

      <button
        type="button"
        onClick={() => setAdding((a) => !a)}
        className="inline-flex items-center gap-2 self-start rounded-sm bg-primary px-4 py-2 font-heading text-xs font-bold tracking-wide text-primary-foreground uppercase transition-opacity hover:opacity-90"
      >
        <Plus className="size-3.5" /> {adding ? "Cancel" : "Add sponsor"}
      </button>

      <div className="grid gap-4 lg:grid-cols-2">
        {adding && (
          <SponsorCard
            key="new"
            nextOrder={nextOrder}
            onCreated={() => setAdding(false)}
          />
        )}
        {sponsors.map((s) => (
          <SponsorCard key={s.id} sponsor={s} nextOrder={nextOrder} />
        ))}
      </div>

      {sponsors.length === 0 && !adding && (
        <p className="text-sm text-muted-foreground">No sponsors yet.</p>
      )}
    </div>
  );
}

function SponsorCard({
  sponsor,
  nextOrder,
  onCreated,
}: {
  sponsor?: Sponsor;
  nextOrder: number;
  onCreated?: () => void;
}) {
  const [state, action, saving] = useActionState<SponsorState, FormData>(
    async (prev, formData) => {
      const next = await saveSponsor(prev, formData);
      if (next.ok) onCreated?.();
      return next;
    },
    {},
  );

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={sponsor?.id ?? ""} />
        <LogoUpload
          initialUrl={sponsor?.logo_url ?? null}
          alt={`${sponsor?.name ?? "New sponsor"} logo`}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Sponsor Name</span>
            <input
              name="name"
              required
              defaultValue={sponsor?.name}
              className={fieldClass}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Label</span>
            <input
              name="tier"
              required
              maxLength={40}
              list="sponsor-labels"
              defaultValue={sponsor?.tier ?? "Associate Partner"}
              className={fieldClass}
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_90px]">
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Website (optional)</span>
            <input
              name="website_url"
              defaultValue={sponsor?.website_url ?? ""}
              placeholder="https://"
              className={fieldClass}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Order</span>
            <input
              name="display_order"
              type="number"
              defaultValue={sponsor?.display_order ?? nextOrder}
              className={fieldClass}
            />
          </label>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-sm border border-border px-4 py-2 font-heading text-xs font-bold tracking-wide text-foreground uppercase transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
          >
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            {sponsor ? "Save sponsor" : "Create sponsor"}
          </button>
          {state.error && (
            <span className="text-xs text-[var(--closed)]">{state.error}</span>
          )}
          {state.ok && (
            <span className="inline-flex items-center gap-1 text-xs text-accent">
              <Check className="size-3.5" /> Saved
            </span>
          )}
        </div>
      </form>

      {sponsor && (
        <form
          action={deleteSponsor}
          className="self-end"
          onSubmit={(e) => {
            if (!confirm(`Delete ${sponsor.name}?`)) e.preventDefault();
          }}
        >
          <input type="hidden" name="id" value={sponsor.id} />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-[var(--closed)]"
          >
            <Trash2 className="size-3.5" /> Delete
          </button>
        </form>
      )}
    </div>
  );
}
