import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getSponsors } from "@/lib/queries/sponsors";
import { SponsorManager } from "@/components/admin/sponsor-manager";

export const metadata: Metadata = {
  title: "Sponsors",
  robots: { index: false, follow: false },
};

export default async function AdminSponsorsPage() {
  await requireAdmin();
  const sponsors = await getSponsors();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground uppercase">
          Sponsors
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          These sponsors appear on the homepage, the sponsors page and the
          auction big screen, lowest order number first. The label is what
          visitors see under the logo; &ldquo;Title&rdquo; also gets the title
          sponsor slot.
        </p>
      </div>
      <SponsorManager sponsors={sponsors} />
    </div>
  );
}
