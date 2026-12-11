import { getLeagueSettings } from "@/lib/queries/settings";
import { SocialLinksForm } from "@/components/admin/social-links-form";

export const metadata = { title: "Settings · LPL Admin" };

export default async function SettingsPage() {
  const settings = await getLeagueSettings();

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
        Social links
      </h1>
      <p className="mt-2 mb-8 text-sm text-muted-foreground">
        These power the Instagram and YouTube icons in the public site footer.
        Paste a full profile/channel URL, or leave a field blank to hide that
        icon on the site.
      </p>

      <SocialLinksForm
        instagram={settings?.instagram_url ?? ""}
        youtube={settings?.youtube_channel_url ?? ""}
      />
    </div>
  );
}
