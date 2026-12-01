import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { uploadPrivateDoc } from "@/lib/storage";
import {
  isValidDocKind,
  isStorableDocType,
  DOC_PDF_TYPE,
  MAX_PDF_BYTES,
  MAX_COMPRESSED_DOC_BYTES,
  type DocKind,
} from "@/lib/storage/docs";
import { logRegistration, coarseUserAgent } from "@/lib/registration-log";

/**
 * Receive a private registration doc (Aadhaar / payment screenshot) and store
 * it SERVER-SIDE in the private R2 bucket. Returns the object KEY.
 *
 * Why a server proxy (not a browser→R2 presigned PUT): phones on flaky mobile
 * data were failing the direct cross-origin PUT to R2 intermittently. Routing
 * the (tiny, <1 MB compressed) file through our own origin removes the R2 CORS
 * dependency and the presign-expiry race, and lets us retry + log. Mirrors the
 * already-reliable player-photo upload.
 *
 * Every attempt is recorded in registration_log so failures can be root-caused.
 */
export async function POST(req: NextRequest) {
  const correlationId = req.headers.get("x-correlation-id");
  const ua = coarseUserAgent(req.headers.get("user-agent"));

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const kind = form.get("kind");
  const file = form.get("file");

  if (!isValidDocKind(kind)) {
    return NextResponse.json({ error: "Invalid document type." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "No file was received. Please choose the file again." },
      { status: 400 },
    );
  }

  const contentType = file.type;
  const detail = kind as DocKind;

  /** Record a failed attempt + return the user-facing error in one place. */
  async function fail(status: number, errorCode: string, message: string) {
    await logRegistration({
      correlationId,
      step: "doc_upload",
      detail,
      success: false,
      errorCode,
      errorMessage: message,
      context: { contentType, size: file instanceof File ? file.size : null, ua },
    });
    return NextResponse.json({ error: message }, { status });
  }

  if (!isStorableDocType(detail, contentType)) {
    return fail(
      415,
      "bad_type",
      detail === "aadhaar"
        ? "That file type isn't supported. Upload a JPG, PNG or PDF."
        : "That file type isn't supported. Upload a JPG or PNG.",
    );
  }

  // Size guard (the browser compresses images to ~280 KB; PDFs are capped at
  // 1 MB and sent as-is). A generous ceiling so a stray large file is caught
  // with a clear message rather than a silent failure deeper in.
  const isPdf = contentType === DOC_PDF_TYPE;
  const maxBytes = isPdf ? MAX_PDF_BYTES : MAX_COMPRESSED_DOC_BYTES;
  if (file.size > maxBytes) {
    return fail(
      413,
      "too_large",
      isPdf
        ? "That PDF is too large — it must be under 1 MB."
        : "That image is too large. Please choose a smaller photo and try again.",
    );
  }
  if (file.size === 0) {
    return fail(400, "empty", "That file looks empty. Please choose it again.");
  }

  // Only accept uploads while registration is open (mirrors the submit gate).
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("league_settings")
      .select("registration_open")
      .limit(1)
      .maybeSingle();
    if (data && data.registration_open === false) {
      return fail(403, "closed", "Registrations are now closed.");
    }
  } catch {
    // If the settings read fails, don't block the upload on it — the submit
    // step re-checks the gate authoritatively.
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { key } = await uploadPrivateDoc(detail, contentType, bytes);
    await logRegistration({
      correlationId,
      step: "doc_upload",
      detail,
      success: true,
      context: { contentType, size: file.size, ua },
    });
    return NextResponse.json({ key });
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    // Distinguish "not set up" (needs an operator fix) from a transient R2 error.
    const notConfigured = /not configured/i.test(raw);
    const message = notConfigured
      ? "Uploads aren't set up on the server yet. Please contact us so we can fix it."
      : "We couldn't save the file just now. Please check your connection and try again.";
    await logRegistration({
      correlationId,
      step: "doc_upload",
      detail,
      success: false,
      errorCode: notConfigured ? "not_configured" : "r2_put_failed",
      errorMessage: raw,
      context: { contentType, size: file.size, ua },
    });
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
