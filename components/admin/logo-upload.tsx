"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { uploadLogo } from "@/app/admin/(protected)/logo-actions";
import { compressImage } from "@/lib/images/compress";
import { PHOTO_MIME_TYPES } from "@/lib/registration";

const MAX_SOURCE_BYTES = 20 * 1024 * 1024;

/**
 * Logo picker for an admin form. Shrinks the image in the browser (keeping
 * transparency), uploads it, and submits the URL as the `logo_url` field — so
 * the new logo only goes live when the surrounding form is saved.
 */
export function LogoUpload({
  initialUrl,
  alt,
}: {
  initialUrl: string | null;
  alt: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    if (!PHOTO_MIME_TYPES.includes(file.type))
      return setError("Use a JPG, PNG or WebP image.");
    if (file.size > MAX_SOURCE_BYTES)
      return setError("Image must be under 20 MB.");
    setUploading(true);
    try {
      const { blob, type } = await compressImage(file, {
        maxEdge: 480,
        targetBytes: 150_000,
        transparent: true,
      });
      const fd = new FormData();
      fd.append("file", new File([blob], "logo", { type }));
      const result = await uploadLogo(fd);
      if (result.url) setUrl(result.url);
      else setError(result.error ?? "Upload failed — please try again.");
    } catch (e) {
      console.error("logo upload:", e);
      setError("Couldn't process that image — please try another.");
    } finally {
      setUploading(false);
    }
  }

  const buttonClass =
    "inline-flex items-center gap-2 rounded-sm border border-border px-3 py-1.5 text-xs text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60";

  return (
    <div className="flex items-center gap-4">
      <input type="hidden" name="logo_url" value={url} />
      <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white p-1.5">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={alt} className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-center text-[10px] text-neutral-500">No logo</span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className={buttonClass}
          >
            {uploading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <ImagePlus className="size-3.5" />
            )}
            {url ? "Change logo" : "Upload logo"}
          </button>
          {url && (
            <button type="button" onClick={() => setUrl("")} className={buttonClass}>
              Remove
            </button>
          )}
        </div>
        <span className="text-[11px] text-muted-foreground">
          {url !== (initialUrl ?? "")
            ? "Not live yet — save to publish."
            : "JPG, PNG or WebP."}
        </span>
        {error && <span className="text-xs text-[var(--closed)]">{error}</span>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_MIME_TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void handleFile(file);
        }}
      />
    </div>
  );
}
