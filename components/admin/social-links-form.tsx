"use client";

import { useActionState } from "react";
import { Check, Loader2, Save } from "lucide-react";
import {
  updateSocialLinks,
  type SocialState,
} from "@/app/admin/(protected)/settings/actions";

/**
 * Editor for the public footer's Instagram / YouTube links. Blank = the icon is
 * hidden on the site. The landing page reads these via /api/social.
 */
export function SocialLinksForm({
  instagram,
  youtube,
}: {
  instagram: string;
  youtube: string;
}) {
  const [state, formAction, pending] = useActionState<SocialState, FormData>(
    updateSocialLinks,
    {},
  );

  const field =
    "w-full rounded-sm border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary";
  const label =
    "font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase";

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="instagram" className={label}>
          Instagram URL
        </label>
        <input
          id="instagram"
          name="instagram"
          type="url"
          inputMode="url"
          placeholder="https://instagram.com/yourhandle"
          defaultValue={instagram}
          className={field}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="youtube" className={label}>
          YouTube URL
        </label>
        <input
          id="youtube"
          name="youtube"
          type="url"
          inputMode="url"
          placeholder="https://youtube.com/@yourchannel"
          defaultValue={youtube}
          className={field}
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-sm border border-primary/50 px-4 py-2 font-heading text-xs font-bold tracking-wide text-primary uppercase transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-60"
        >
          {pending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : state.saved && !state.error ? (
            <Check className="size-3.5" />
          ) : (
            <Save className="size-3.5" />
          )}
          Save links
        </button>
        {state.saved && !state.error && (
          <span className="text-xs text-muted-foreground">Saved.</span>
        )}
      </div>

      {state.error && (
        <p className="text-xs text-[var(--closed)]">{state.error}</p>
      )}
    </form>
  );
}
