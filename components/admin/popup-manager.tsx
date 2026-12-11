"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import type { Database } from "@/lib/database.types";
import { POPUP_TOKENS } from "@/lib/popup/tokens";
import {
  savePopup,
  togglePopup,
  deletePopup,
  type PopupState,
} from "@/app/admin/(protected)/popup/actions";

type Popup = Database["public"]["Tables"]["site_popups"]["Row"];
type Stat = { value: string; label: string };

const BLANK = {
  id: "",
  title: "",
  badge: "",
  body: "",
  stats: [
    { value: "", label: "" },
    { value: "", label: "" },
    { value: "", label: "" },
  ] as Stat[],
  cta_label: "Register now",
  cta_href: "/register",
  footnote: "",
  enabled: true,
  startsLocal: "",
  endsLocal: "",
};
type FormShape = typeof BLANK;

/** ISO string -> value for a <input type="datetime-local"> in local time. */
function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

/** datetime-local value (browser-local) -> ISO (UTC) for the server. */
function localInputToIso(local: string): string {
  if (!local) return "";
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

function popupToForm(p: Popup): FormShape {
  const stats = Array.isArray(p.stats) ? (p.stats as unknown as Stat[]) : [];
  return {
    id: p.id,
    title: p.title,
    badge: p.badge ?? "",
    body: p.body ?? "",
    stats: [0, 1, 2].map((i) => ({
      value: stats[i]?.value ?? "",
      label: stats[i]?.label ?? "",
    })),
    cta_label: p.cta_label,
    cta_href: p.cta_href,
    footnote: p.footnote ?? "",
    enabled: p.enabled,
    startsLocal: isoToLocalInput(p.starts_at),
    endsLocal: isoToLocalInput(p.ends_at),
  };
}

function statusOf(p: Popup): { text: string; cls: string } {
  if (!p.enabled) return { text: "Off", cls: "text-muted-foreground" };
  const now = Date.now();
  if (p.starts_at && Date.parse(p.starts_at) > now)
    return { text: "Scheduled", cls: "text-[var(--gold,#caa23b)]" };
  if (p.ends_at && Date.parse(p.ends_at) < now)
    return { text: "Expired", cls: "text-muted-foreground" };
  return { text: "● Live", cls: "text-primary" };
}

export function PopupManager({ popups }: { popups: Popup[] }) {
  const [form, setForm] = useState<FormShape>(BLANK);
  const [state, formAction, pending] = useActionState<PopupState, FormData>(
    savePopup,
    {},
  );

  // After a successful save, drop back to a blank "new popup" form.
  useEffect(() => {
    if (state.saved) setForm(BLANK);
  }, [state.saved]);

  const field =
    "w-full rounded-sm border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary";
  const label =
    "font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase";
  const set = (patch: Partial<FormShape>) => setForm((f) => ({ ...f, ...patch }));
  const setStat = (i: number, patch: Partial<Stat>) =>
    setForm((f) => ({
      ...f,
      stats: f.stats.map((s, idx) => (idx === i ? { ...s, ...patch } : s)),
    }));

  return (
    <div className="flex flex-col gap-10">
      {/* ----------------------------------------------------------------- */}
      {/* Editor                                                            */}
      {/* ----------------------------------------------------------------- */}
      <form action={formAction} className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-sm font-bold tracking-wide text-foreground uppercase">
            {form.id ? "Edit popup" : "New popup"}
          </h2>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm(BLANK)}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3.5" /> New popup
            </button>
          )}
        </div>

        {/* hidden id + schedule (ISO, converted from local) */}
        <input type="hidden" name="id" value={form.id} />
        <input type="hidden" name="starts_at" value={localInputToIso(form.startsLocal)} />
        <input type="hidden" name="ends_at" value={localInputToIso(form.endsLocal)} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="title" className={label}>
            Title *
          </label>
          <input
            id="title"
            name="title"
            required
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="Register for the player auction"
            className={field}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="badge" className={label}>
            Badge (small pill above the title)
          </label>
          <input
            id="badge"
            name="badge"
            value={form.badge}
            onChange={(e) => set({ badge: e.target.value })}
            placeholder="Season 1 · Registration live"
            className={field}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="body" className={label}>
            Body
          </label>
          <textarea
            id="body"
            name="body"
            rows={3}
            value={form.body}
            onChange={(e) => set({ body: e.target.value })}
            placeholder="One or two sentences about the league / offer."
            className={field}
          />
        </div>

        <details className="rounded-sm border border-dashed border-border bg-background/50 px-3 py-2">
          <summary className="cursor-pointer text-xs text-muted-foreground">
            Live placeholders — type these anywhere (tiles, body, footnote) to
            show current numbers from league settings
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {POPUP_TOKENS.map((t) => (
              <li key={t.token} className="text-xs text-muted-foreground">
                <code className="rounded bg-muted px-1 py-0.5 text-foreground">
                  {t.token}
                </code>{" "}
                — {t.description}
              </li>
            ))}
          </ul>
        </details>

        <div className="flex flex-col gap-2">
          <span className={label}>Stat tiles (up to 3 — leave blank to hide)</span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {form.stats.map((s, i) => (
              <div key={i} className="flex flex-col gap-2 rounded-sm border border-border p-3">
                <input
                  name={`stat_value_${i}`}
                  value={s.value}
                  onChange={(e) => setStat(i, { value: e.target.value })}
                  placeholder="₹500"
                  className={field}
                />
                <input
                  name={`stat_label_${i}`}
                  value={s.label}
                  onChange={(e) => setStat(i, { label: e.target.value })}
                  placeholder="To register"
                  className={field}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cta_label" className={label}>
              Button text
            </label>
            <input
              id="cta_label"
              name="cta_label"
              value={form.cta_label}
              onChange={(e) => set({ cta_label: e.target.value })}
              className={field}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cta_href" className={label}>
              Button link
            </label>
            <input
              id="cta_href"
              name="cta_href"
              value={form.cta_href}
              onChange={(e) => set({ cta_href: e.target.value })}
              placeholder="/register"
              className={field}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="footnote" className={label}>
            Footnote (fine print under the button)
          </label>
          <input
            id="footnote"
            name="footnote"
            value={form.footnote}
            onChange={(e) => set({ footnote: e.target.value })}
            className={field}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="startsLocal" className={label}>
              Show from (optional)
            </label>
            <input
              id="startsLocal"
              type="datetime-local"
              value={form.startsLocal}
              onChange={(e) => set({ startsLocal: e.target.value })}
              className={field}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="endsLocal" className={label}>
              Hide after (optional)
            </label>
            <input
              id="endsLocal"
              type="datetime-local"
              value={form.endsLocal}
              onChange={(e) => set({ endsLocal: e.target.value })}
              className={field}
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-foreground">
          <input
            type="checkbox"
            name="enabled"
            checked={form.enabled}
            onChange={(e) => set({ enabled: e.target.checked })}
            className="size-4 accent-[var(--primary)]"
          />
          Make this the live popup (turns any other live popup off)
        </label>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-sm border border-primary/50 px-4 py-2 font-heading text-xs font-bold tracking-wide text-primary uppercase transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-60"
          >
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : state.saved ? (
              <Check className="size-3.5" />
            ) : (
              <Save className="size-3.5" />
            )}
            {form.id ? "Save changes" : "Create popup"}
          </button>
          {state.saved && (
            <span className="text-xs text-muted-foreground">Saved.</span>
          )}
          {state.error && (
            <span className="text-xs text-[var(--closed)]">{state.error}</span>
          )}
        </div>
      </form>

      {/* ----------------------------------------------------------------- */}
      {/* Existing popups                                                   */}
      {/* ----------------------------------------------------------------- */}
      <div className="flex flex-col gap-3">
        <h2 className="font-heading text-sm font-bold tracking-wide text-foreground uppercase">
          Saved popups
        </h2>
        {popups.length === 0 && (
          <p className="text-sm text-muted-foreground">No popups yet.</p>
        )}
        {popups.map((p) => {
          const st = statusOf(p);
          return (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border bg-card px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`font-mono text-[10px] font-bold tracking-wider uppercase ${st.cls}`}>
                    {st.text}
                  </span>
                  <span className="truncate text-sm font-semibold text-foreground">
                    {p.title}
                  </span>
                </div>
                {p.badge && (
                  <span className="text-xs text-muted-foreground">{p.badge}</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setForm(popupToForm(p));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="inline-flex items-center gap-1 rounded-sm border border-border px-2.5 py-1.5 text-xs text-foreground/85 transition-colors hover:border-primary hover:text-primary"
                >
                  <Pencil className="size-3" /> Edit
                </button>

                <form action={togglePopup}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="enable" value={(!p.enabled).toString()} />
                  <button
                    type="submit"
                    className="rounded-sm border border-border px-2.5 py-1.5 text-xs text-foreground/85 transition-colors hover:border-primary hover:text-primary"
                  >
                    {p.enabled ? "Turn off" : "Make live"}
                  </button>
                </form>

                <form
                  action={deletePopup}
                  onSubmit={(e) => {
                    if (!confirm("Delete this popup?")) e.preventDefault();
                  }}
                >
                  <input type="hidden" name="id" value={p.id} />
                  <button
                    type="submit"
                    aria-label="Delete popup"
                    className="rounded-sm border border-border px-2 py-1.5 text-xs text-foreground/70 transition-colors hover:border-[var(--closed)] hover:text-[var(--closed)]"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
