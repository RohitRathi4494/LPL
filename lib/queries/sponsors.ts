import { createPublicClient } from "@/lib/supabase/public";
import type { Sponsor } from "@/lib/types";

/** All sponsors, ordered for display. Public-readable table. */
export async function getSponsors(): Promise<Sponsor[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("sponsors")
    .select("*")
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("getSponsors:", error.message);
    return [];
  }
  return data ?? [];
}
