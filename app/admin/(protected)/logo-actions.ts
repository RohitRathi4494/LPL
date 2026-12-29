"use server";

import { createClient } from "@/lib/supabase/server";
import { uploadPublicObject } from "@/lib/storage";

const EXT_BY_TYPE: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
};
// Stays under Next's 1 MB server-action body limit. The browser compresses to
// ~150 KB first, so this only guards against a client that skipped that.
const MAX_BYTES = 900_000;

/** Store a (client-compressed) team/sponsor logo in the public bucket. Admin only. */
export async function uploadLogo(
  formData: FormData,
): Promise<{ url?: string; error?: string }> {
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

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0)
    return { error: "No image was provided." };
  const ext = EXT_BY_TYPE[file.type];
  if (!ext) return { error: "Use a JPG, PNG or WebP image." };
  if (file.size > MAX_BYTES)
    return { error: "Image is too large — please try a smaller one." };

  try {
    return await uploadPublicObject({
      key: `logos/${crypto.randomUUID()}.${ext}`,
      bytes: new Uint8Array(await file.arrayBuffer()),
      contentType: file.type,
    });
  } catch (e) {
    console.error("uploadLogo:", e);
    return { error: "Upload failed — please try again." };
  }
}
