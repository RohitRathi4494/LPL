"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type PopupState = { error?: string; saved?: boolean };

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Verify the caller is a signed-in admin. Returns the client, or an error. */
async function requireAdminClient(): Promise<
  { supabase: Supa } | { error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired — please sign in again." };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || profile.role !== "admin") return { error: "Admins only." };
  return { supabase };
}

/** "" / whitespace -> null; otherwise the trimmed string. */
function nullable(raw: FormDataEntryValue | null): string | null {
  const v = String(raw ?? "").trim();
  return v ? v : null;
}

/** Parse a client-sent ISO datetime; "" -> null; invalid -> undefined. */
function parseWhen(raw: FormDataEntryValue | null): string | null | undefined {
  const v = String(raw ?? "").trim();
  if (!v) return null;
  const t = Date.parse(v);
  if (Number.isNaN(t)) return undefined;
  return new Date(t).toISOString();
}

/** Create a popup, or update it when the form carries an `id`. */
export async function savePopup(
  _prev: PopupState,
  formData: FormData,
): Promise<PopupState> {
  const guard = await requireAdminClient();
  if ("error" in guard) return { error: guard.error };
  const { supabase } = guard;

  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "A title is required." };

  // Collect up to 3 stat tiles; keep only rows with any content.
  const stats: { value: string; label: string }[] = [];
  for (let i = 0; i < 3; i++) {
    const value = String(formData.get(`stat_value_${i}`) ?? "").trim();
    const label = String(formData.get(`stat_label_${i}`) ?? "").trim();
    if (value || label) stats.push({ value, label });
  }

  const starts_at = parseWhen(formData.get("starts_at"));
  const ends_at = parseWhen(formData.get("ends_at"));
  if (starts_at === undefined) return { error: "Start time isn't a valid date." };
  if (ends_at === undefined) return { error: "End time isn't a valid date." };
  if (starts_at && ends_at && Date.parse(starts_at) > Date.parse(ends_at))
    return { error: "The start time is after the end time." };

  const ctaLabel = String(formData.get("cta_label") ?? "").trim() || "Register now";
  const ctaHref = String(formData.get("cta_href") ?? "").trim() || "/register";
  const enabled = formData.get("enabled") === "on";

  const row = {
    title,
    badge: nullable(formData.get("badge")),
    body: nullable(formData.get("body")),
    stats,
    cta_label: ctaLabel,
    cta_href: ctaHref,
    footnote: nullable(formData.get("footnote")),
    enabled,
    starts_at,
    ends_at,
  };

  const id = String(formData.get("id") ?? "").trim();

  // Single active popup: if this one is being enabled, turn the others off.
  if (enabled) {
    let q = supabase.from("site_popups").update({ enabled: false }).eq("enabled", true);
    if (id) q = q.neq("id", id);
    await q;
  }

  const { error } = id
    ? await supabase.from("site_popups").update(row).eq("id", id)
    : await supabase.from("site_popups").insert(row);

  if (error) {
    console.error("savePopup:", error.message);
    return { error: "Could not save the popup. Please try again." };
  }

  revalidatePath("/admin/popup");
  return { saved: true };
}

/** Enable or disable a popup. Enabling turns every other popup off. */
export async function togglePopup(formData: FormData): Promise<void> {
  const guard = await requireAdminClient();
  if ("error" in guard) return;
  const { supabase } = guard;

  const id = String(formData.get("id") ?? "").trim();
  const enable = formData.get("enable") === "true";
  if (!id) return;

  if (enable) {
    await supabase
      .from("site_popups")
      .update({ enabled: false })
      .eq("enabled", true)
      .neq("id", id);
  }
  await supabase.from("site_popups").update({ enabled: enable }).eq("id", id);
  revalidatePath("/admin/popup");
}

/** Delete a popup. */
export async function deletePopup(formData: FormData): Promise<void> {
  const guard = await requireAdminClient();
  if ("error" in guard) return;
  const { supabase } = guard;

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  await supabase.from("site_popups").delete().eq("id", id);
  revalidatePath("/admin/popup");
}
