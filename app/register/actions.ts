"use server";

import { createClient } from "@/lib/supabase/server";
import {
  MIN_AGE,
  MAX_AGE,
  TSHIRT_SIZES,
  LOWER_SIZES,
  OTHER_SIZE,
  SLEEVE_TYPES,
  PLAYER_ROLES,
  STAT_FIELDS,
  DEFAULT_REGISTRATION_FEE,
  normalizePhone,
  isValidIndianMobile,
  computeAge,
  generateRegistrationCode,
  toTitleCase,
  extractUrl,
} from "@/lib/registration";
import type { TablesInsert } from "@/lib/types";
import { sendEmail } from "@/lib/email/send";
import { confirmationEmail } from "@/lib/email/templates";
import { sendRegistrationEvent } from "@/lib/whatsapp-notify";
import { logRegistration, coarseUserAgent } from "@/lib/registration-log";
import { headers } from "next/headers";
import { after } from "next/server";

export type RegistrationState = {
  status: "idle" | "success" | "error" | "duplicate";
  message?: string;
  /** The assigned registration code, set on success (e.g. "LPL1-7Q3K9M"). */
  code?: string;
  errors?: Record<string, string>;
};

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withProto);
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Resolve a size dropdown value, honouring the "Other" free-text field. */
function resolveSize(
  selected: string,
  other: string,
  allowed: readonly string[],
): { value: string | null; error?: string } {
  if (!selected) return { value: null, error: "Please select a size." };
  if (selected === OTHER_SIZE) {
    const v = other.trim();
    if (!v) return { value: null, error: "Enter your size." };
    return { value: v.slice(0, 20) };
  }
  if (!allowed.includes(selected)) return { value: null, error: "Pick a valid size." };
  return { value: selected };
}

export async function submitRegistration(
  _prev: RegistrationState,
  formData: FormData,
): Promise<RegistrationState> {
  const correlationId = String(formData.get("correlation_id") ?? "") || null;
  let ua = "unknown";
  try {
    ua = coarseUserAgent((await headers()).get("user-agent"));
  } catch {
    /* headers() unavailable in some contexts — non-fatal for logging */
  }

  const supabaseGuard = await createClient();
  // Hard gate: refuse new registrations once the admin has closed them (the page
  // also hides the form, but this guards direct POSTs).
  const { data: regSettings } = await supabaseGuard
    .from("league_settings")
    .select("registration_open, registration_fee, min_age, age_as_of")
    .limit(1)
    .maybeSingle();
  if (regSettings && regSettings.registration_open === false) {
    await logRegistration({
      correlationId,
      step: "submit",
      detail: "registration",
      success: false,
      errorCode: "closed",
      errorMessage: "Registration is closed.",
      context: { ua },
    });
    return {
      status: "error",
      message: "Registrations are now closed. Thank you for your interest.",
    };
  }

  const get = (k: string) => String(formData.get(k) ?? "").trim();

  const full_name = toTitleCase(get("full_name"));
  const dob = get("dob");
  const phoneRaw = get("phone");
  const email = get("email");
  const company = get("company");
  const work_email = get("work_email");
  const photo_url = get("photo_url");
  const cricheroesRaw = get("cricheroes_url");
  const linkedinRaw = get("linkedin_url");
  const jersey_number = get("jersey_number");
  const jersey_name = get("jersey_name");
  // Private document R2 object keys (uploaded by the browser before submit).
  const aadhaar_doc_key = get("aadhaar_doc_key");
  const payment_screenshot_key = get("payment_screenshot_key");
  const payment_utr = get("payment_utr");
  // Optional free-text history fields (capped to a sane length; null when blank).
  const professional_cricket_history =
    get("professional_cricket_history").slice(0, 2000) || null;
  const medical_history = get("medical_history").slice(0, 2000) || null;
  const data_consent = formData.get("data_consent") === "on";
  const confirmDuplicate = formData.get("confirm_duplicate") === "true";

  const errors: Record<string, string> = {};

  if (!full_name) errors.full_name = "Please enter your full name.";

  // DOB → age, enforcing the registration floor. The floor + the "assessed as
  // of" reference date are the single source of truth in league_settings
  // (min_age / age_as_of); the constants are only a fallback when unset.
  const minAge = regSettings?.min_age ?? MIN_AGE;
  const ageRef = regSettings?.age_as_of
    ? new Date(`${regSettings.age_as_of}T00:00:00Z`)
    : undefined;
  let age = 0;
  if (!dob) {
    errors.dob = "Please enter your date of birth.";
  } else {
    const parsed = new Date(dob);
    if (Number.isNaN(parsed.getTime()) || parsed > new Date()) {
      errors.dob = "Enter a valid date of birth.";
    } else {
      age = ageRef ? computeAge(dob, ageRef) : computeAge(dob);
      if (age < minAge) errors.dob = `Registration is open to players aged ${minAge} and above.`;
      else if (age > MAX_AGE) errors.dob = "Please double-check your date of birth.";
    }
  }

  const phone = normalizePhone(phoneRaw);
  if (!phoneRaw) errors.phone = "Please enter a contact number.";
  else if (!isValidIndianMobile(phoneRaw))
    errors.phone = "Enter a valid 10-digit Indian mobile number (starting 6–9).";

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) errors.email = "Please enter your email.";
  else if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address.";

  if (!company) errors.company = "Please enter your company.";

  // Work email preferred, but a personal email is accepted as a fallback.
  if (!work_email) errors.work_email = "Please enter a work or personal email.";
  else if (!EMAIL_RE.test(work_email))
    errors.work_email = "Enter a valid email address.";

  if (!photo_url) errors.photo_url = "Please upload a player photo.";

  // Players often paste a whole share message; pull the link out before validating.
  const cricheroes_url = normalizeUrl(extractUrl(cricheroesRaw, "cricheroes"));
  if (!cricheroesRaw) errors.cricheroes_url = "A CricHeroes profile link is required.";
  else if (!cricheroes_url) errors.cricheroes_url = "Enter a valid link.";

  const linkedin_url = normalizeUrl(extractUrl(linkedinRaw, "linkedin"));
  if (!linkedinRaw) errors.linkedin_url = "A LinkedIn profile link is required.";
  else if (!linkedin_url) errors.linkedin_url = "Enter a valid LinkedIn URL.";

  const tshirt = resolveSize(get("tshirt_size"), get("tshirt_size_other"), TSHIRT_SIZES);
  if (tshirt.error) errors.tshirt_size = tshirt.error;

  const lower = resolveSize(get("lower_size"), get("lower_size_other"), LOWER_SIZES);
  if (lower.error) errors.lower_size = lower.error;

  const sleeve_type = get("sleeve_type");
  if (!sleeve_type) errors.sleeve_type = "Please pick a sleeve type.";
  else if (!(SLEEVE_TYPES as readonly string[]).includes(sleeve_type))
    errors.sleeve_type = "Pick a valid sleeve type.";

  if (!jersey_number) errors.jersey_number = "Enter your jersey number.";
  else if (!/^\d{1,3}$/.test(jersey_number))
    errors.jersey_number = "Jersey number must be 1–3 digits.";

  if (!jersey_name) errors.jersey_name = "Enter the name for your jersey.";
  else if (jersey_name.length > 20) errors.jersey_name = "Keep it under 20 characters.";

  // Playing roles — multi-select, at least one, all from the known list.
  const allowedRoles = new Set<string>(PLAYER_ROLES);
  const roles = formData
    .getAll("roles")
    .map((r) => String(r).trim())
    .filter((r) => allowedRoles.has(r));
  if (roles.length === 0) errors.roles = "Select at least one playing role.";

  // Career stats — all required; "NA" is a valid answer where inapplicable.
  const stats: Record<string, string> = {};
  for (const f of STAT_FIELDS) {
    const v = get(f.key);
    if (!v) errors[f.key] = `Enter ${f.label} (or NA).`;
    else if (v.length > 20) errors[f.key] = "Keep it under 20 characters.";
    else stats[f.key] = v;
  }

  // Private documents (stored as R2 object keys, uploaded before submit).
  if (!aadhaar_doc_key) errors.aadhaar_doc_key = "Please upload your masked Aadhaar.";
  if (!payment_screenshot_key)
    errors.payment_screenshot_key = "Please upload your payment screenshot.";

  // UPI transaction id / UTR — exactly 12 digits.
  if (!payment_utr) errors.payment_utr = "Enter your UPI transaction ID (UTR).";
  else if (!/^\d{12}$/.test(payment_utr))
    errors.payment_utr = "The UTR must be exactly 12 digits.";

  if (!data_consent)
    errors.data_consent =
      "Please consent to the verification use of your documents to register.";

  if (Object.keys(errors).length > 0) {
    await logRegistration({
      correlationId,
      step: "submit",
      detail: "registration",
      success: false,
      errorCode: "validation",
      errorMessage: `Invalid fields: ${Object.keys(errors).join(", ")}`,
      context: { ua, fields: Object.keys(errors) },
    });
    return { status: "error", message: "Please fix the highlighted fields.", errors };
  }

  const supabase = await createClient();

  // Soft duplicate-phone check (warn, don't hard-block).
  if (!confirmDuplicate) {
    const { data: count, error: rpcError } = await supabase.rpc(
      "check_phone_registered",
      { p_phone: phone },
    );
    if (!rpcError && typeof count === "number" && count > 0) {
      await logRegistration({
        correlationId,
        step: "submit",
        detail: "registration",
        success: false,
        errorCode: "duplicate_phone_warning",
        errorMessage: "Phone already registered — asked user to confirm.",
        context: { ua },
      });
      return {
        status: "duplicate",
        message:
          "A registration with this contact number already exists. If this is a correction or a second attempt, you can submit anyway.",
      };
    }
    if (rpcError) console.error("check_phone_registered:", rpcError.message);
  }

  // Amount paid = the current registration fee (server-sourced, never trusted
  // from the client). consent_at is stamped server-side when consent is given.
  const payment_amount = regSettings?.registration_fee ?? DEFAULT_REGISTRATION_FEE;

  const payload: TablesInsert<"players"> = {
    full_name,
    phone,
    email,
    age,
    dob,
    company,
    work_email,
    photo_url,
    cricheroes_url,
    linkedin_url,
    tshirt_size: tshirt.value,
    lower_size: lower.value,
    sleeve_type,
    jersey_number,
    jersey_name,
    roles,
    ...stats,
    professional_cricket_history,
    medical_history,
    aadhaar_doc_key,
    payment_screenshot_key,
    payment_utr,
    payment_amount,
    consent_at: new Date().toISOString(),
    registration_fee_agreed: true,
  };

  // Assign a unique registration code, retrying on the rare code collision
  // (23505 = unique_violation). No .select() — RLS lets the public INSERT but
  // not SELECT the players table, so we track the code we generated ourselves.
  let registrationCode = "";
  let insertError: { code?: string; message: string; details?: string } | null =
    null;
  for (let attempt = 0; attempt < 5; attempt++) {
    registrationCode = generateRegistrationCode();
    const { error } = await supabase
      .from("players")
      .insert({ ...payload, registration_code: registrationCode });
    if (!error) {
      insertError = null;
      break;
    }
    insertError = error;
    if (error.code !== "23505") break; // not a unique collision — real failure
    // A 23505 on the UTR index means a reused payment reference — surface it
    // clearly instead of retrying (retrying only re-rolls the registration code).
    const blob = `${error.message} ${error.details ?? ""}`.toLowerCase();
    if (blob.includes("payment_utr") || blob.includes("players_payment_utr_key")) {
      await logRegistration({
        correlationId,
        step: "submit",
        detail: "registration",
        success: false,
        errorCode: "duplicate_utr",
        errorMessage: "UPI transaction ID already used.",
        context: { ua },
      });
      return {
        status: "error",
        message: "Please fix the highlighted fields.",
        errors: {
          payment_utr:
            "This UPI transaction ID has already been used. Enter the correct UTR.",
        },
      };
    }
    // Otherwise it's a registration-code collision — loop to regenerate.
  }

  if (insertError) {
    console.error("submitRegistration:", insertError.message);
    await logRegistration({
      correlationId,
      step: "submit",
      detail: "registration",
      success: false,
      errorCode: `insert_error${insertError.code ? `_${insertError.code}` : ""}`,
      errorMessage: `${insertError.message}${insertError.details ? ` | ${insertError.details}` : ""}`,
      context: { ua },
    });
    return {
      status: "error",
      message: "Something went wrong saving your registration. Please try again.",
    };
  }

  // Audit the successful registration (best-effort; never blocks).
  await logRegistration({
    correlationId,
    step: "submit",
    detail: "registration",
    success: true,
    registrationCode,
    context: { ua },
  });

  // Deliver the confirmation email + WhatsApp AFTER the response is sent. Both
  // were previously awaited inline, holding the registration function open for
  // an SMTP round-trip plus an up-to-8s Pabbly fetch on every submit — the main
  // per-registration Active-CPU/duration cost. `after()` runs them via the
  // platform's waitUntil (NOT fire-and-forget: the invocation stays alive until
  // they settle), and each still logs so failed sends remain visible. The record
  // is already committed above, so delivery failing never affects the result.
  after(async () => {
    try {
      const { subject, html } = confirmationEmail(full_name, registrationCode);
      await sendEmail({ to: email, subject, html });
    } catch (e) {
      console.error("confirmation email:", e);
    }
    // Looks up the just-inserted player's id by its unique registration code so
    // the send can be de-duplicated + logged.
    try {
      await sendRegistrationEvent("registration_received", {
        registrationCode,
        phone,
        name: full_name,
      });
    } catch (e) {
      console.error("registration whatsapp:", e);
    }
  });

  return {
    status: "success",
    code: registrationCode,
    message:
      "You're registered! We've emailed your registration ID to you too. " +
      "Our reviewers will assess your profile ahead of the auction.",
  };
}
