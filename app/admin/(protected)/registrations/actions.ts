"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getLeagueSettings, settingsCategories } from "@/lib/queries/settings";
import { computeCategory } from "@/lib/categorization";
import { STAT_FIELDS, type StatKey } from "@/lib/registration";
import { sendEmail } from "@/lib/email/send";
import { approvalEmail, rejectionEmail } from "@/lib/email/templates";
import { sendRegistrationEvent } from "@/lib/whatsapp-notify";
import { getPrivateViewUrl, deletePrivateObject } from "@/lib/storage";
import { isValidDocKind } from "@/lib/storage/docs";

export type ReviewState = { error?: string };
export type EditStatsState = { error?: string; saved?: boolean };
export type EditAgeState = { error?: string; saved?: boolean; age?: number };
export type ResetState = { error?: string };
export type DeleteState = { error?: string };
export type BulkState = { error?: string; approved?: number };
export type AutoAssignState = { error?: string; assigned?: number };
export type AadhaarVerifyState = { error?: string; saved?: boolean };
export type PaymentVerifyState = { error?: string; saved?: boolean };
export type ViewDocState = { url?: string; isPdf?: boolean; error?: string };

/** Resolve the signed-in admin, or an error string. Needed for operations that
 *  reach OUTSIDE Supabase RLS (presigned R2 URLs, R2 deletes). */
async function ensureAdmin(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Your session expired — please sign in again." };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || profile.role !== "admin") return { ok: false, error: "Admins only." };
  return { ok: true, userId: user.id };
}

// Columns the auto-categoriser needs.
const STAT_COLS =
  "matches_played, runs_scored, batting_average, batting_strike_rate, wickets_taken, economy";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Approve several registrations at once from the list. Keeps each player's
 * existing category (a category can still be assigned individually later), marks
 * them approved, and emails only those that weren't already approved.
 */
export async function bulkApprovePlayers(
  _prev: BulkState,
  formData: FormData,
): Promise<BulkState> {
  const ids = [
    ...new Set(
      formData
        .getAll("player_ids")
        .map((v) => String(v))
        .filter((v) => UUID_RE.test(v)),
    ),
  ];
  if (ids.length === 0) return { error: "Select at least one registration." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired — please sign in again." };

  // Fetch to decide who is newly approved (for emails) vs already approved,
  // and to auto-assign a category to anyone who doesn't have one yet.
  const { data: players, error: fetchErr } = await supabase
    .from("players")
    .select(`id, full_name, email, phone, company, registration_code, assigned_category, status, ${STAT_COLS}`)
    .in("id", ids);
  if (fetchErr) {
    console.error("bulkApprovePlayers fetch:", fetchErr.message);
    return { error: "Could not load the selected players. Please try again." };
  }

  const newlyApproved = (players ?? []).filter((p) => p.status !== "approved");

  const { error } = await supabase
    .from("players")
    .update({
      status: "approved",
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
    })
    .in("id", ids);
  if (error) {
    console.error("bulkApprovePlayers update:", error.message);
    return { error: "Could not approve the selected players. Please try again." };
  }

  // Auto-assign categories to approved players that don't have one — grouped by
  // computed category so it's a handful of updates, not one per player. Existing
  // (admin-set) categories are left untouched.
  const missing = (players ?? []).filter(
    (p) => !p.assigned_category || String(p.assigned_category).trim() === "",
  );
  const byCategory = new Map<string, string[]>();
  for (const p of missing) {
    const cat = computeCategory(p);
    const list = byCategory.get(cat) ?? [];
    list.push(p.id);
    byCategory.set(cat, list);
  }
  for (const [cat, catIds] of byCategory) {
    const { error: catErr } = await supabase
      .from("players")
      .update({ assigned_category: cat })
      .in("id", catIds);
    if (catErr) console.error("bulkApprove auto-category:", catErr.message);
  }
  // Re-read categories so approval emails carry the freshly assigned one.
  for (const p of newlyApproved) {
    if (!p.assigned_category || String(p.assigned_category).trim() === "") {
      p.assigned_category = computeCategory(p);
    }
  }

  // Notify the newly approved — best effort, never block on email failures.
  // Send in small concurrent batches (not one-at-a-time) so approving a large
  // selection isn't gated on each SMTP round-trip in series.
  const toEmail = newlyApproved.filter((p) => p.email);
  const BATCH = 8;
  for (let i = 0; i < toEmail.length; i += BATCH) {
    await Promise.all(
      toEmail.slice(i, i + BATCH).map(async (p) => {
        try {
          const mail = approvalEmail(p.full_name, p.assigned_category);
          await sendEmail({ to: p.email!, subject: mail.subject, html: mail.html });
        } catch (e) {
          console.error("bulk approval email:", e);
        }
      }),
    );
  }

  // Fire the WhatsApp "approved" event for each newly approved player — best
  // effort, never block. Dedup + logging handled in sendRegistrationEvent.
  for (let i = 0; i < newlyApproved.length; i += BATCH) {
    await Promise.all(
      newlyApproved.slice(i, i + BATCH).map((p) =>
        sendRegistrationEvent("registration_approved", {
          playerId: p.id,
          phone: p.phone,
          name: p.full_name,
          category: p.assigned_category,
        }),
      ),
    );
  }

  revalidatePath("/admin/registrations");
  // Category/approval changes can affect what the squad pages display.
  revalidatePath("/admin/squads");
  revalidatePath("/franchises");
  return { approved: newlyApproved.length };
}

/**
 * Permanently delete a player registration. Admin-only via RLS
 * ("players admin delete"). Cascades to any bids/squad rows and nulls the
 * player out of auction/match references (per the schema's FK rules).
 */
export async function deletePlayer(
  _prev: DeleteState,
  formData: FormData,
): Promise<DeleteState> {
  const playerId = String(formData.get("player_id") ?? "");
  // Defence-in-depth: only ever delete by a single, well-formed UUID. This makes
  // it impossible for a blank/garbled value to widen the delete.
  if (!UUID_RE.test(playerId)) return { error: "Missing or invalid player." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired — please sign in again." };

  const { data: deleted, error } = await supabase
    .from("players")
    .delete()
    .eq("id", playerId)
    .select("id");
  if (error) {
    console.error("deletePlayer:", error.message);
    return { error: "Could not delete this registration. Please try again." };
  }
  // A PK match can only ever hit one row; log if that assumption is violated.
  if ((deleted?.length ?? 0) !== 1) {
    console.warn(`deletePlayer: expected 1 row, deleted ${deleted?.length ?? 0}`);
  }

  revalidatePath("/admin/registrations");
  // From the review page there's nowhere to stay (the player is gone) — send
  // the admin back to the list. The list uses no redirect and just refreshes.
  const redirectTo = String(formData.get("redirect_to") ?? "");
  if (redirectTo.startsWith("/admin/")) redirect(redirectTo);
  return {};
}

/**
 * Undo a review decision: move an approved/rejected player back to "pending"
 * (neither approved nor rejected). Clears the rejection reason and the reviewed
 * stamp; keeps any assigned category. For fixing a mistaken approve/reject.
 */
export async function resetToPending(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const playerId = String(formData.get("player_id") ?? "");
  if (!UUID_RE.test(playerId)) return { error: "Missing or invalid player." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired — please sign in again." };

  const { error } = await supabase
    .from("players")
    .update({
      status: "pending",
      rejection_reason: null,
      reviewed_at: null,
      reviewed_by: null,
    })
    .eq("id", playerId);

  if (error) {
    console.error("resetToPending:", error.message);
    return { error: "Could not reset this registration. Please try again." };
  }

  revalidatePath("/admin/registrations");
  revalidatePath(`/admin/registrations/${playerId}`);
  return {};
}

export async function reviewPlayer(
  _prev: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const playerId = String(formData.get("player_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  let category = String(formData.get("assigned_category") ?? "").trim();
  const rejectionReason = String(formData.get("rejection_reason") ?? "").trim();

  if (!playerId) return { error: "Missing player." };
  if (decision !== "approve" && decision !== "reject") {
    return { error: "Invalid action." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Approving needs a category. If the admin didn't pick one, auto-assign it
  // from the player's stats (the admin can still change it afterwards).
  if (decision === "approve") {
    if (!category) {
      const { data: sp } = await supabase
        .from("players")
        .select(STAT_COLS)
        .eq("id", playerId)
        .maybeSingle();
      if (sp) category = computeCategory(sp);
    }
    const settings = await getLeagueSettings();
    const categories = settingsCategories(settings);
    if (categories.length && category && !categories.includes(category)) {
      return { error: "Pick a valid category." };
    }
    if (!category) return { error: "Assign a category before approving." };
  }

  // Rejecting requires a short reason: collapse to a single line, cap at 100
  // chars. It's emailed to the player AND sent in the WhatsApp "rejected" template.
  const reason = rejectionReason.replace(/\s+/g, " ").trim().slice(0, 100);
  if (decision === "reject" && !reason) {
    return { error: "Enter a reason for rejection (the player is emailed this)." };
  }

  // Snapshot the current status + contact BEFORE the update so WhatsApp fires
  // only on a genuine transition (not on a re-save / category edit) and so we
  // have the phone/name/email without a second read.
  const { data: before } = await supabase
    .from("players")
    .select("status, full_name, phone, email")
    .eq("id", playerId)
    .maybeSingle();
  const prevStatus = before?.status ?? null;

  const { error } = await supabase
    .from("players")
    .update({
      status: decision === "approve" ? "approved" : "rejected",
      // On reject, keep any previously assigned category as-is unless provided.
      assigned_category: decision === "approve" ? category : category || null,
      rejection_reason: decision === "reject" ? reason : null,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user?.id ?? null,
    })
    .eq("id", playerId);

  if (error) {
    console.error("reviewPlayer:", error.message);
    return { error: "Could not save the review. Please try again." };
  }

  // Notify the player by email — never let an email failure block the review.
  try {
    if (before?.email) {
      const mail =
        decision === "approve"
          ? approvalEmail(before.full_name, category || null)
          : rejectionEmail(before.full_name, reason);
      await sendEmail({ to: before.email, subject: mail.subject, html: mail.html });
    }
  } catch (e) {
    console.error("review email:", e);
  }

  // Fire the WhatsApp event ONLY on a real status transition (not a re-save or a
  // category edit of an already-reviewed player). Dedup + logging live in the
  // helper; the "Category " prefix is stripped there before the template is sent.
  if (decision === "approve" && prevStatus !== "approved") {
    await sendRegistrationEvent("registration_approved", {
      playerId,
      phone: before?.phone ?? "",
      name: before?.full_name,
      category,
    });
  } else if (decision === "reject" && prevStatus !== "rejected") {
    await sendRegistrationEvent("registration_rejected", {
      playerId,
      phone: before?.phone ?? "",
      name: before?.full_name,
      reason,
    });
  }

  revalidatePath("/admin/registrations");
  revalidatePath(`/admin/registrations/${playerId}`);
  // A category change here must flow through to the squad displays.
  revalidatePath("/admin/squads");
  revalidatePath("/franchises");
  redirect(`/admin/registrations?reviewed=1`);
}

/**
 * Correct a single player's self-reported career stats. Many registrants entered
 * "NA" (or wrong values), so the admin can overwrite the stat columns from the
 * review page. Only the known stat columns are writable here (whitelist), and an
 * empty box is stored as NULL. Admin-only via RLS ("players admin update").
 *
 * Note: the stats-based category suggestion recomputes on the next load, so
 * saving corrected stats also refreshes the "Suggested from stats" hint.
 */
export async function editPlayerStats(
  _prev: EditStatsState,
  formData: FormData,
): Promise<EditStatsState> {
  const playerId = String(formData.get("player_id") ?? "");
  if (!UUID_RE.test(playerId)) return { error: "Missing or invalid player." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired — please sign in again." };

  // Whitelist: only the recognised stat columns can be written from this form.
  const updates: Partial<Record<StatKey, string | null>> = {};
  for (const { key } of STAT_FIELDS) {
    if (!formData.has(key)) continue;
    const v = String(formData.get(key) ?? "").trim();
    updates[key] = v === "" ? null : v;
  }
  if (Object.keys(updates).length === 0) return { error: "No stats to save." };

  const { error } = await supabase
    .from("players")
    .update(updates)
    .eq("id", playerId);
  if (error) {
    console.error("editPlayerStats:", error.message);
    return { error: "Could not save the stats. Please try again." };
  }

  revalidatePath("/admin/registrations");
  revalidatePath(`/admin/registrations/${playerId}`);
  return { saved: true };
}

/**
 * Override a single player's age. The date of birth is intentionally left
 * untouched — some registrants entered a placeholder/incorrect DOB, so the admin
 * can correct the age that drives the age buckets (30–below 35 / 35 & above)
 * without rewriting their DOB. `players.age` is a non-null int, so a valid whole
 * number is required. Admin-only via RLS ("players admin update").
 */
export async function editPlayerAge(
  _prev: EditAgeState,
  formData: FormData,
): Promise<EditAgeState> {
  const playerId = String(formData.get("player_id") ?? "");
  if (!UUID_RE.test(playerId)) return { error: "Missing or invalid player." };

  const raw = String(formData.get("age") ?? "").trim();
  if (!raw) return { error: "Enter an age." };
  if (!/^\d{1,3}$/.test(raw)) return { error: "Age must be a whole number." };
  const age = Number(raw);
  if (age < 1 || age > 120) return { error: "Enter an age between 1 and 120." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired — please sign in again." };

  const { error } = await supabase
    .from("players")
    .update({ age })
    .eq("id", playerId);
  if (error) {
    console.error("editPlayerAge:", error.message);
    return { error: "Could not save the age. Please try again." };
  }

  revalidatePath("/admin/registrations");
  revalidatePath(`/admin/registrations/${playerId}`);
  return { saved: true, age };
}

/**
 * Auto-assign a category to every player that doesn't already have one, using
 * the stats-based rules in `lib/categorization.ts`. Players whose category was
 * set manually are left untouched. Grouped by computed category → a handful of
 * updates rather than one per player.
 */
export async function autoAssignCategories(): Promise<AutoAssignState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session expired — please sign in again." };

  const { data: players, error } = await supabase
    .from("players")
    .select(`id, assigned_category, ${STAT_COLS}`);
  if (error) {
    console.error("autoAssignCategories fetch:", error.message);
    return { error: "Could not load players. Please try again." };
  }

  const targets = (players ?? []).filter(
    (p) => !p.assigned_category || String(p.assigned_category).trim() === "",
  );

  const byCategory = new Map<string, string[]>();
  for (const p of targets) {
    const cat = computeCategory(p);
    const list = byCategory.get(cat) ?? [];
    list.push(p.id);
    byCategory.set(cat, list);
  }

  let assigned = 0;
  for (const [cat, ids] of byCategory) {
    const { error: uErr } = await supabase
      .from("players")
      .update({ assigned_category: cat })
      .in("id", ids);
    if (uErr) {
      console.error("autoAssignCategories update:", uErr.message);
      return { error: "Could not save some categories. Please try again." };
    }
    assigned += ids.length;
  }

  revalidatePath("/admin/registrations");
  revalidatePath("/admin/squads");
  revalidatePath("/franchises");
  return { assigned };
}

/**
 * Record the admin's Aadhaar *identity verification* for one player. We no longer
 * store the Aadhaar image (legal/liability — see migration 20261023000000); the
 * admin checks the physical/presented card once and sets `aadhaar_verified`, and
 * may optionally keep only the last 4 digits (`aadhaar_last4`) as a reference.
 * Admin-only via RLS ("players admin update").
 */
export async function setAadhaarVerification(
  _prev: AadhaarVerifyState,
  formData: FormData,
): Promise<AadhaarVerifyState> {
  const playerId = String(formData.get("player_id") ?? "");
  if (!UUID_RE.test(playerId)) return { error: "Missing or invalid player." };

  const verified = formData.get("aadhaar_verified") === "on";

  // Last 4 digits only, and only kept when the box has exactly 4 digits. Any
  // other input is treated as "no reference" rather than storing partial/garbage.
  const last4Raw = String(formData.get("aadhaar_last4") ?? "").trim();
  if (last4Raw && !/^\d{4}$/.test(last4Raw)) {
    return { error: "Last 4 digits must be exactly 4 numbers (or leave blank)." };
  }
  const aadhaar_last4 = last4Raw ? last4Raw : null;

  const admin = await ensureAdmin();
  if (!admin.ok) return { error: admin.error };
  const supabase = await createClient();

  // Marking verified means we no longer need the image: delete the private R2
  // object and clear its key. Fetch the key first so we can delete it after.
  let keysToDelete: string[] = [];
  if (verified) {
    const { data } = await supabase
      .from("players")
      .select("aadhaar_doc_key, aadhaar_back_doc_key")
      .eq("id", playerId)
      .maybeSingle();
    keysToDelete = [data?.aadhaar_doc_key, data?.aadhaar_back_doc_key].filter(
      (k): k is string => !!k,
    );
  }

  const { error } = await supabase
    .from("players")
    .update({
      aadhaar_verified: verified,
      aadhaar_last4,
      ...(verified ? { aadhaar_doc_key: null, aadhaar_back_doc_key: null } : {}),
    })
    .eq("id", playerId);
  if (error) {
    console.error("setAadhaarVerification:", error.message);
    return { error: "Could not save the verification. Please try again." };
  }

  // Best-effort delete of the stored Aadhaar images (front + back) — never
  // fail the save on it.
  for (const key of keysToDelete) {
    try {
      await deletePrivateObject(key);
    } catch (e) {
      console.error("delete aadhaar object:", e);
    }
  }

  revalidatePath("/admin/registrations");
  revalidatePath(`/admin/registrations/${playerId}`);
  return { saved: true };
}

/**
 * Return a SHORT-LIVED (5-minute) presigned URL for an admin to view a private
 * document (Aadhaar / payment screenshot). The URL is never rendered into page
 * HTML or cached — the client fetches it on click and opens it in a new tab.
 */
export async function viewPrivateDoc(
  playerId: string,
  kind: string,
): Promise<ViewDocState> {
  if (!UUID_RE.test(playerId)) return { error: "Invalid player." };
  // "aadhaar_back" is a view-only kind (uploads of the back use kind "aadhaar").
  if (!isValidDocKind(kind) && kind !== "aadhaar_back")
    return { error: "Invalid document type." };

  const admin = await ensureAdmin();
  if (!admin.ok) return { error: admin.error };

  const supabase = await createClient();
  const { data } = await supabase
    .from("players")
    .select("aadhaar_doc_key, aadhaar_back_doc_key, payment_screenshot_key")
    .eq("id", playerId)
    .maybeSingle();
  const key =
    kind === "aadhaar"
      ? data?.aadhaar_doc_key
      : kind === "aadhaar_back"
        ? data?.aadhaar_back_doc_key
        : data?.payment_screenshot_key;
  if (!key) return { error: "No document on file." };

  try {
    const url = await getPrivateViewUrl(key);
    const isPdf = /\.pdf(\?|$)/i.test(key);
    return { url, isPdf };
  } catch (e) {
    console.error("viewPrivateDoc:", e);
    return { error: "Could not open the document. Please try again." };
  }
}

/**
 * Record the admin's payment verification for one player. Sets the verified
 * flag + the verified-at/by stamp (cleared when un-verifying). The payment
 * screenshot itself is kept until registration closes (bulk-deletable from the
 * exports page). Admin-only.
 */
export async function setPaymentVerified(
  _prev: PaymentVerifyState,
  formData: FormData,
): Promise<PaymentVerifyState> {
  const playerId = String(formData.get("player_id") ?? "");
  if (!UUID_RE.test(playerId)) return { error: "Missing or invalid player." };

  const admin = await ensureAdmin();
  if (!admin.ok) return { error: admin.error };

  const verified = formData.get("payment_verified") === "on";
  const supabase = await createClient();
  const { error } = await supabase
    .from("players")
    .update({
      payment_verified: verified,
      payment_verified_at: verified ? new Date().toISOString() : null,
      payment_verified_by: verified ? admin.userId : null,
    })
    .eq("id", playerId);
  if (error) {
    console.error("setPaymentVerified:", error.message);
    return { error: "Could not save the payment status. Please try again." };
  }

  revalidatePath("/admin/registrations");
  revalidatePath(`/admin/registrations/${playerId}`);
  return { saved: true };
}
