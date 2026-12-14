"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type SocialState = { error?: string; saved?: boolean };

/**
 * Normalize a social URL field. "" clears the link (returns null); a value
 * missing a protocol gets https:// prepended; anything that still isn't a valid
 * http(s) URL returns undefined so the caller can report an error.
 */
function normalizeUrl(raw: string): string | null | undefined {
  const v = raw.trim();
  if (!v) return null;
  const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withProto);
    if (u.protocol !== "http:" && u.protocol !== "https:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

/** Update the public Instagram / YouTube links shown in the site footer. */
export async function updateSocialLinks(
  _prev: SocialState,
  formData: FormData,
): Promise<SocialState> {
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

  const instagram = normalizeUrl(String(formData.get("instagram") ?? ""));
  const youtube = normalizeUrl(String(formData.get("youtube") ?? ""));
  if (instagram === undefined)
    return { error: "Instagram link isn't a valid URL." };
  if (youtube === undefined)
    return { error: "YouTube link isn't a valid URL." };

  const { data: row } = await supabase
    .from("league_settings")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (!row) return { error: "League settings have not been set up yet." };

  const { error } = await supabase
    .from("league_settings")
    .update({ instagram_url: instagram, youtube_channel_url: youtube })
    .eq("id", row.id);
  if (error) {
    console.error("updateSocialLinks:", error.message);
    return { error: "Could not save the links. Please try again." };
  }

  revalidatePath("/admin/settings");
  // The footer (social links) + settings-derived copy render inside the shared
  // marketing layout on every public page, which is now ISR — refresh them so
  // the change is visible immediately rather than after the revalidate window.
  revalidatePath("/fixtures");
  revalidatePath("/franchises");
  revalidatePath("/sponsors");
  return { saved: true };
}
