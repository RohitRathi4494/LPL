import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PopupManager } from "@/components/admin/popup-manager";

export const metadata: Metadata = {
  title: "Website Popup · LPL Admin",
  robots: { index: false, follow: false },
};

export default async function PopupAdminPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_popups")
    .select("*")
    .order("updated_at", { ascending: false });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground uppercase">
        Website popup
      </h1>
      <p className="mt-1 mb-8 max-w-2xl text-sm text-muted-foreground">
        The popup appears over the public homepage. Only one popup is live at a
        time — turning one on turns the others off. Set an optional start/end
        window to schedule when it shows, or just toggle it on and off.
      </p>

      <PopupManager popups={data ?? []} />
    </div>
  );
}
