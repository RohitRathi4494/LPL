"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { parseLogoUrl } from "@/lib/logos";

export type SponsorState = { error?: string; ok?: boolean };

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
  if (profile?.role !== "admin") return { error: "Admins only." };
  return { supabase };
}

/** "" → null; adds https:// when missing; invalid → undefined. */
function parseWebsite(raw: FormDataEntryValue | null): string | null | undefined {
  const v = String(raw ?? "").trim();
  if (!v) return null;
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(v) ? v : `https://${v}`);
    return /^https?:$/.test(u.protocol) ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Create a sponsor, or update it when the form carries an `id`. */
export async function saveSponsor(
  _prev: SponsorState,
  formData: FormData,
): Promise<SponsorState> {
  const guard = await requireAdminClient();
  if ("error" in guard) return { error: guard.error };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Sponsor name is required." };
  const tier = String(formData.get("tier") ?? "").trim();
  if (!tier || tier.length > 40)
    return { error: "Add a label of up to 40 characters, e.g. Associate Partner." };
  const website_url = parseWebsite(formData.get("website_url"));
  if (website_url === undefined)
    return { error: "Website link isn't a valid URL." };
  const logo_url = parseLogoUrl(formData.get("logo_url"));
  if (logo_url === undefined)
    return { error: "Invalid logo. Please upload it again." };
  const display_order = Number(formData.get("display_order") || 0);
  if (!Number.isInteger(display_order) || Math.abs(display_order) > 9999)
    return { error: "Order must be a whole number." };

  const row = { name, tier, website_url, logo_url, display_order };
  const id = String(formData.get("id") ?? "");
  const { error } = id
    ? await guard.supabase.from("sponsors").update(row).eq("id", id)
    : await guard.supabase.from("sponsors").insert(row);
  if (error) {
    console.error("saveSponsor:", error.message);
    return { error: "Could not save the sponsor. Please try again." };
  }
  revalidatePath("/admin/sponsors");
  revalidatePath("/sponsors");
  return { ok: true };
}

/** Delete a sponsor. */
export async function deleteSponsor(formData: FormData): Promise<void> {
  const guard = await requireAdminClient();
  if ("error" in guard) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const { error } = await guard.supabase.from("sponsors").delete().eq("id", id);
  if (error) console.error("deleteSponsor:", error.message);
  revalidatePath("/admin/sponsors");
  revalidatePath("/sponsors");
}
