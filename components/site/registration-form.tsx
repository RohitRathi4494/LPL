"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Check,
  Loader2,
  AlertTriangle,
  Copy,
  ArrowRight,
  ArrowLeft,
  Pencil,
  CheckCircle2,
  Download,
} from "lucide-react";
import {
  submitRegistration,
  type RegistrationState,
} from "@/app/register/actions";
import {
  TSHIRT_SIZES,
  TSHIRT_SIZE_LABELS,
  LOWER_SIZES,
  OTHER_SIZE,
  SLEEVE_TYPES,
  MIN_AGE,
  MAX_AGE,
  ROLE_GROUPS,
  STAT_FIELDS,
  computeAge,
  isValidIndianMobile,
  AUCTION_SELECTION_FEE,
  BANK_TRANSFER_DETAILS,
  extractUrl,
  normalizeUrl,
  type StatKey,
} from "@/lib/registration";
import { PhotoUpload } from "@/components/site/photo-upload";
import {
  PrivateDocUpload,
  type PrivateDocHandle,
} from "@/components/site/private-doc-upload";
import { Confetti } from "@/components/site/confetti";
import { WhatsAppIcon } from "@/components/site/social-icons";
import { leagueConfig } from "@/lib/league.config";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-lg border border-navy-900/15 bg-card px-4 py-3 text-base text-ink-900 placeholder:text-muted-ink/50 outline-none transition-colors focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20";
const labelClass =
  "text-[11px] font-semibold tracking-[0.1em] text-muted-ink uppercase";

const initial: RegistrationState = { status: "idle" };

type StatValues = Record<StatKey, string>;
type FormValues = {
  full_name: string;
  dob: string;
  phone: string;
  email: string;
  company: string;
  work_email: string;
  photo_url: string;
  cricheroes_url: string;
  linkedin_url: string;
  roles: string[];
  professional_cricket_history: string;
  medical_history: string;
  tshirt_size: string;
  tshirt_size_other: string;
  lower_size: string;
  lower_size_other: string;
  sleeve_type: string;
  jersey_number: string;
  jersey_name: string;
  data_consent: boolean;
  terms_accepted: boolean;
} & StatValues;

const EMPTY_STATS = Object.fromEntries(STAT_FIELDS.map((f) => [f.key, ""])) as StatValues;
const EMPTY_VALUES: FormValues = {
  full_name: "", dob: "", phone: "", email: "", company: "", work_email: "",
  photo_url: "", cricheroes_url: "", linkedin_url: "", roles: [],
  professional_cricket_history: "", medical_history: "",
  tshirt_size: "", tshirt_size_other: "", lower_size: "", lower_size_other: "",
  sleeve_type: "",
  jersey_number: "", jersey_name: "", data_consent: false,
  terms_accepted: false,
  ...EMPTY_STATS,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DRAFT_KEY = "lpl-reg-draft";

const STEPS = [
  { n: 1, label: "Personal" },
  { n: 2, label: "Cricket" },
  { n: 3, label: "Jersey Details" },
  { n: 4, label: "Docs & Pay" },
  { n: 5, label: "Review" },
] as const;

// Readable names for fields, used when listing errors in the banner.
const FIELD_LABELS: Record<string, string> = {
  full_name: "Full name", dob: "Date of birth", phone: "Phone", email: "Email",
  company: "Company", work_email: "Work email", linkedin_url: "LinkedIn profile link",
  roles: "Playing role", cricheroes_url: "CricHeroes profile link",
  tshirt_size: "T-shirt size", lower_size: "Lower size", sleeve_type: "Sleeve type",
  jersey_number: "Jersey number", jersey_name: "Jersey name",
  photo_url: "Player photo", aadhaar_doc_key: "Aadhaar front", payment_screenshot_key: "Payment screenshot",
  data_consent: "Consent", terms_accepted: "Terms & conditions",
  ...Object.fromEntries(STAT_FIELDS.map((f) => [f.key, f.label])),
};

// Which field keys are validated on each step.
const STEP_KEYS: Record<number, string[]> = {
  1: ["full_name", "dob", "phone", "email", "company", "work_email", "linkedin_url"],
  2: ["roles", "cricheroes_url", ...STAT_FIELDS.map((f) => f.key)],
  3: ["tshirt_size", "lower_size", "sleeve_type", "jersey_number", "jersey_name"],
  4: ["photo_url", "aadhaar_doc_key", "payment_screenshot_key", "data_consent"],
};

function validate(v: FormValues, hasAadhaar: boolean, hasPayment: boolean): Record<string, string> {
  const e: Record<string, string> = {};
  if (!v.full_name.trim()) e.full_name = "Please enter your full name.";
  if (!v.dob) e.dob = "Please enter your date of birth.";
  else {
    const d = new Date(v.dob);
    if (Number.isNaN(d.getTime()) || d > new Date()) e.dob = "Enter a valid date of birth.";
    else {
      const age = computeAge(v.dob);
      if (age < MIN_AGE) e.dob = `Open to players aged ${MIN_AGE} and above.`;
      else if (age > MAX_AGE) e.dob = "Please double-check your date of birth.";
    }
  }
  if (!v.phone.trim()) e.phone = "Please enter a contact number.";
  else if (!isValidIndianMobile(v.phone)) e.phone = "Enter a valid 10-digit Indian mobile number (starting 6–9).";
  if (!v.email.trim()) e.email = "Please enter your email.";
  else if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (!v.company.trim()) e.company = "Please enter your company.";
  if (!v.work_email.trim()) e.work_email = "Please enter a work or personal email.";
  else if (!EMAIL_RE.test(v.work_email.trim())) e.work_email = "Enter a valid email address.";
  if (!v.cricheroes_url.trim()) e.cricheroes_url = "A CricHeroes profile link is required.";
  else if (!normalizeUrl(extractUrl(v.cricheroes_url, "cricheroes")))
    e.cricheroes_url = "Enter a valid CricHeroes profile link (open your profile in the CricHeroes app → Share → copy link).";
  if (!v.linkedin_url.trim()) e.linkedin_url = "A LinkedIn profile link is required.";
  else if (!normalizeUrl(extractUrl(v.linkedin_url, "linkedin")))
    e.linkedin_url = "Enter a valid LinkedIn profile link, e.g. linkedin.com/in/your-name.";
  const sizeOk = (sel: string, other: string) => (sel === OTHER_SIZE ? other.trim().length > 0 : sel.length > 0);
  if (!sizeOk(v.tshirt_size, v.tshirt_size_other)) e.tshirt_size = "Please select a size.";
  if (!sizeOk(v.lower_size, v.lower_size_other)) e.lower_size = "Please select a size.";
  if (!v.sleeve_type) e.sleeve_type = "Please pick a sleeve type.";
  if (!v.jersey_number.trim()) e.jersey_number = "Enter your jersey number.";
  else if (!/^\d{1,3}$/.test(v.jersey_number)) e.jersey_number = "Jersey number must be 1–3 digits.";
  if (!v.jersey_name.trim()) e.jersey_name = "Enter the name for your jersey.";
  if (v.roles.length === 0) e.roles = "Select at least one playing role.";
  for (const f of STAT_FIELDS) if (!v[f.key].trim()) e[f.key] = `Enter ${f.label} (or NA).`;
  if (!v.photo_url) e.photo_url = "Please upload a player photo.";
  if (!hasAadhaar) e.aadhaar_doc_key = "Please upload a photo of the front of your Aadhaar.";
  if (!hasPayment) e.payment_screenshot_key = "Please upload your payment screenshot.";
  if (!v.data_consent) e.data_consent = "Please consent to the verification use of your documents.";
  if (!v.terms_accepted) e.terms_accepted = "Please accept the terms & conditions to submit.";
  return e;
}

function Err({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="mt-1 text-xs text-ball-red">{msg}</p>;
}

function Field({
  label, htmlFor, required, error, hint, children,
}: {
  label: string; htmlFor: string; required?: boolean; error?: string; hint?: string; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className={labelClass}>
        {label} {required && <span className="text-ball-red">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted-ink">{hint}</p>}
      <Err msg={error} />
    </div>
  );
}

// --- Date of birth: typed as dd/mm/yyyy, stored as ISO (YYYY-MM-DD) --------
/** ISO (YYYY-MM-DD) -> "dd/mm/yyyy" for display; "" if not a full ISO date. */
function isoToDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}
/** "dd/mm/yyyy" (complete, real calendar date) -> ISO; "" otherwise. */
function displayToIso(display: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display);
  if (!m) return "";
  const [dd, mm, yyyy] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(yyyy, mm - 1, dd));
  // Reject rolled-over dates like 31/02/2000.
  if (d.getUTCFullYear() !== yyyy || d.getUTCMonth() !== mm - 1 || d.getUTCDate() !== dd) return "";
  return `${m[3]}-${m[2]}-${m[1]}`;
}
/** Progressively mask raw input into dd/mm/yyyy as the user types. */
function maskDob(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean);
  return parts.join("/");
}

/** Text input that reads/writes dd/mm/yyyy but reports the value to the form as
 *  ISO (YYYY-MM-DD), so validation, submission and the server stay unchanged. */
function DobInput({
  iso, onChangeIso, className, id,
}: {
  iso: string; onChangeIso: (iso: string) => void; className?: string; id?: string;
}) {
  const [text, setText] = useState(() => isoToDisplay(iso));
  // Keep the field in sync when the ISO value changes elsewhere (e.g. a draft
  // is restored) without clobbering what the user is mid-way through typing.
  // React's "adjust state during render" pattern (tracking the previous prop)
  // avoids a setState-in-effect and its extra render pass.
  const [lastIso, setLastIso] = useState(iso);
  if (iso !== lastIso) {
    setLastIso(iso);
    if (displayToIso(text) !== iso) setText(isoToDisplay(iso));
  }
  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="bday"
      placeholder="dd/mm/yyyy"
      maxLength={10}
      value={text}
      onChange={(e) => {
        const masked = maskDob(e.target.value);
        setText(masked);
        onChangeIso(displayToIso(masked));
      }}
      className={className}
    />
  );
}

export function RegistrationForm({
  registrationFee, upiId, upiQrUrl,
}: {
  registrationFee: number; upiId: string | null; upiQrUrl: string | null;
}) {
  const [state, formAction, pending] = useActionState(submitRegistration, initial);
  const aadhaarRef = useRef<PrivateDocHandle>(null);
  const aadhaarBackRef = useRef<PrivateDocHandle>(null);
  const paymentRef = useRef<PrivateDocHandle>(null);
  // Per-form-session id so the server can tie this player's doc uploads to their
  // final submit in registration_log (used to root-cause failures). Generated
  // lazily inside event handlers (never during render) via `ensureCorrelationId`.
  const correlationRef = useRef<string>("");
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [step, setStep] = useState(1);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [docKeys, setDocKeys] = useState({ aadhaar: "", aadhaarBack: "", payment: "" });
  const [docSel, setDocSel] = useState({ aadhaar: false, aadhaarBack: false, payment: false });
  const [uploading, setUploading] = useState(false);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [copied, setCopied] = useState<"upi" | "code" | "account" | null>(null);
  const [draftLoaded, setDraftLoaded] = useState(false);
  // Client-side submit error (e.g. the on-submit private-doc upload failing),
  // surfaced so a failed submit is never a silent dead-end on the Review step.
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Load the saved draft (text fields only) once on mount. Deferred out of the
  // effect body so it isn't a synchronous setState-in-effect.
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<FormValues>;
          // Never restore files or contact/payment PII, even from a draft that
          // predates the no-PII change above (defence against a stale draft).
          setValues((v) => ({
            ...v,
            ...saved,
            photo_url: "",
            phone: "",
            email: "",
            work_email: "",
            medical_history: "",
            terms_accepted: false,
          }));
        }
      } catch {}
      setDraftLoaded(true);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  // Persist the draft (never files) whenever values change. Contact / payment
  // PII is deliberately NOT persisted: the draft lives in the browser, so on a
  // shared or public device it must never carry one person's phone/email/UTR
  // into the next person's form.
  useEffect(() => {
    if (!draftLoaded) return;
    try {
      const {
        photo_url: _p,
        phone: _ph,
        email: _em,
        work_email: _we,
        medical_history: _mh,
        terms_accepted: _tc,
        ...rest
      } = values;
      void _p; void _ph; void _em; void _we; void _mh; void _tc;
      // Drop any UTR left in an old draft from before the field was removed.
      delete (rest as Record<string, unknown>).payment_utr;
      localStorage.setItem(DRAFT_KEY, JSON.stringify(rest));
    } catch {}
  }, [values, draftLoaded]);

  // Clear the draft on success.
  useEffect(() => {
    if (state.status === "success") {
      try { localStorage.removeItem(DRAFT_KEY); } catch {}
    }
  }, [state.status]);

  // Surface a server-side error/duplicate result: scroll the banner (rendered at
  // the top of the form) into view, so a failed submit from the Review step
  // never looks like the button silently "stuck".
  useEffect(() => {
    if (state.status === "error" || state.status === "duplicate") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [state]);

  const set =
    (key: keyof FormValues) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const value =
        e.target instanceof HTMLInputElement && e.target.type === "checkbox" ? e.target.checked : e.target.value;
      setValues((v) => ({ ...v, [key]: value }));
      if (confirmDuplicate) setConfirmDuplicate(false);
      if (clientErrors[key as string]) {
        setClientErrors((c) => { const n = { ...c }; delete n[key as string]; return n; });
      }
    };

  // Profile-link fields: players often paste a whole share message. On paste,
  // pull the link out and insert just that; also tidy up on blur as a fallback.
  const pasteLink =
    (key: "cricheroes_url" | "linkedin_url", host: string) =>
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      const text = e.clipboardData.getData("text");
      if (!text) return;
      const url = extractUrl(text, host);
      if (url && url !== text.trim()) {
        e.preventDefault();
        setValues((v) => ({ ...v, [key]: url }));
        if (clientErrors[key]) {
          setClientErrors((c) => { const n = { ...c }; delete n[key]; return n; });
        }
      }
    };
  const cleanLink =
    (key: "cricheroes_url" | "linkedin_url", host: string) => () => {
      setValues((v) => {
        const cur = v[key];
        const url = extractUrl(cur, host);
        return url && url !== cur ? { ...v, [key]: url } : v;
      });
    };

  const toggleRoleInGroup = (groupRoles: readonly string[], role: string) => () => {
    setValues((v) => {
      const already = v.roles.includes(role);
      const withoutGroup = v.roles.filter((r) => !groupRoles.includes(r));
      return { ...v, roles: already ? withoutGroup : [...withoutGroup, role] };
    });
    if (confirmDuplicate) setConfirmDuplicate(false);
  };

  function stepErrorsFor(n: number): Record<string, string> {
    const all = validate(values, docSel.aadhaar, docSel.payment);
    const out: Record<string, string> = {};
    for (const k of STEP_KEYS[n] ?? []) if (all[k]) out[k] = all[k];
    return out;
  }

  function goNext() {
    const errs = stepErrorsFor(step);
    setClientErrors(errs);
    if (Object.keys(errs).length === 0) {
      setStep((s) => Math.min(5, s + 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  function goBack() {
    setClientErrors({});
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function goEdit(n: number) {
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Build FormData from state + the uploaded keys and dispatch the action
   *  directly. Avoids relying on input name attributes and on requestSubmit()
   *  (which was aborting the server-action POST in the wizard). */
  function submit(aadhaarKey: string, aadhaarBackKey: string, paymentKey: string, confirm: boolean) {
    const fd = new FormData();
    const s = (k: string, v: string) => fd.set(k, v ?? "");
    s("full_name", values.full_name);
    s("dob", values.dob);
    s("phone", values.phone);
    s("email", values.email);
    s("company", values.company);
    s("work_email", values.work_email);
    s("cricheroes_url", values.cricheroes_url);
    s("linkedin_url", values.linkedin_url);
    s("professional_cricket_history", values.professional_cricket_history);
    s("medical_history", values.medical_history);
    s("tshirt_size", values.tshirt_size);
    s("tshirt_size_other", values.tshirt_size_other);
    s("lower_size", values.lower_size);
    s("lower_size_other", values.lower_size_other);
    s("sleeve_type", values.sleeve_type);
    s("jersey_number", values.jersey_number);
    s("jersey_name", values.jersey_name);
    for (const f of STAT_FIELDS) s(f.key, values[f.key]);
    for (const r of values.roles) fd.append("roles", r);
    s("photo_url", values.photo_url);
    s("aadhaar_doc_key", aadhaarKey);
    s("aadhaar_back_doc_key", aadhaarBackKey);
    s("payment_screenshot_key", paymentKey);
    s("correlation_id", ensureCorrelationId());
    if (values.data_consent) fd.set("data_consent", "on");
    fd.set("confirm_duplicate", confirm ? "true" : "false");
    startTransition(() => formAction(fd));
  }

  /** Lazily mint the per-session correlation id. Only ever called from event
   *  handlers (submit), so the impure id generation never runs during render. */
  function ensureCorrelationId(): string {
    if (!correlationRef.current) {
      correlationRef.current =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `rc_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    }
    return correlationRef.current;
  }

  async function handleSubmit() {
    const errs = validate(values, docSel.aadhaar, docSel.payment);
    if (Object.keys(errs).length > 0) {
      setClientErrors(errs);
      // Jump to the earliest step that has an error.
      const firstStep = [1, 2, 3, 4].find((n) => STEP_KEYS[n].some((k) => errs[k]));
      if (firstStep) setStep(firstStep);
      return;
    }
    setSubmitError(null);
    setUploading(true);
    const cid = ensureCorrelationId();
    // Reuse keys if already uploaded (e.g. the duplicate-confirm re-submit).
    const aKey = docKeys.aadhaar || (await aadhaarRef.current!.upload(cid));
    // Aadhaar back is optional: only upload when a file was chosen.
    const bKey = !aKey
      ? null
      : docKeys.aadhaarBack || (aadhaarBackRef.current?.hasFile() ? await aadhaarBackRef.current.upload(cid) : "");
    const pKey = aKey && bKey !== null ? docKeys.payment || (await paymentRef.current!.upload(cid)) : null;
    setUploading(false);
    if (!aKey || bKey === null || !pKey) {
      // An upload failed — surface which document, and point to the per-file
      // error shown on the Docs step, so the user isn't stranded on Review.
      const which = !aKey ? "Aadhaar (front)" : bKey === null ? "Aadhaar (back)" : "payment screenshot";
      setSubmitError(
        `We couldn't upload your ${which}. See the highlighted document below for the exact reason, then try submitting again. If it keeps failing, contact us.`,
      );
      setStep(4);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setDocKeys({ aadhaar: aKey, aadhaarBack: bKey, payment: pKey });
    submit(aKey, bKey, pKey, confirmDuplicate);
  }

  /** Download the payment QR as a real image file (.png / .jpg). Fetching it as
   *  a blob makes the download work even when the QR is hosted on another
   *  domain (where the plain `download` attribute is ignored). */
  async function saveQr(url: string) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const type = blob.type.toLowerCase();
      const ext = type.includes("png") ? "png" : "jpg";
      const fileBlob = type.includes("png") || type.includes("jpeg") || type.includes("jpg")
        ? blob
        : await toJpeg(blob);
      const href = URL.createObjectURL(fileBlob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `LPL-payment-qr.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 4000);
    } catch {
      // Last resort: open the image so the player can long-press / save it.
      window.open(url, "_blank", "noopener");
    }
  }

  /** Re-encode any other image type (e.g. WebP) as JPEG so it saves as .jpg. */
  async function toJpeg(blob: Blob): Promise<Blob> {
    const bmp = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.92),
    );
  }

  async function copy(kind: "upi" | "code" | "account", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1600);
    } catch {}
  }

  const feeText = new Intl.NumberFormat("en-IN").format(registrationFee);
  const selectionFeeText = new Intl.NumberFormat("en-IN").format(AUCTION_SELECTION_FEE);
  const err = (k: string) => clientErrors[k] ?? state.errors?.[k];
  const busy = pending || uploading;

  // When the SERVER rejects the submission (it re-checks every field), the
  // player is on the Review step where the inputs aren't shown. Jump back to
  // the earliest step with a problem so the highlighted field is visible.
  // (Adjusting state during render on a changed `state`, per React docs.)
  const [seenState, setSeenState] = useState(state);
  if (seenState !== state) {
    setSeenState(state);
    if (state.status === "error" && state.errors) {
      const keys = Object.keys(state.errors);
      const firstStep = [1, 2, 3, 4].find((n) => STEP_KEYS[n].some((k) => keys.includes(k)));
      if (firstStep) setStep(firstStep);
    }
  }
  const serverErrorList = state.status === "error" && state.errors
    ? Object.entries(state.errors).filter(([, m]) => !!m)
    : [];

  // ----- Success screen -----
  if (state.status === "success") {
    const shareText = `I just registered for ${site.name} ${site.season}! Join the corporate cricket league:`;
    const shareHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${leagueConfig.prodSiteUrl}/register`)}`;
    return (
      <div className="relative">
        <Confetti />
        <div className="flex flex-col items-center gap-6 rounded-2xl border border-navy-700/30 bg-card p-8 text-center sm:p-12">
          <span className="grid size-16 place-items-center rounded-full bg-navy-700/10 text-navy-700">
            <CheckCircle2 className="size-9" />
          </span>
          <div>
            <h2 className="editorial-heading text-3xl text-navy-900 sm:text-4xl">You&apos;re in!</h2>
            <p className="mt-2 max-w-md text-sm text-muted-ink">{state.message}</p>
          </div>
          {state.code && (
            <div className="w-full max-w-xs">
              <span className={labelClass}>Your registration ID</span>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-navy-900/15 bg-cream-100 px-4 py-3">
                <span className="font-display text-xl font-extrabold tracking-wider text-navy-900">{state.code}</span>
                <button
                  type="button"
                  onClick={() => copy("code", state.code!)}
                  className="inline-flex items-center gap-1 rounded-md border border-navy-900/15 px-2.5 py-1.5 text-xs font-medium text-navy-700 hover:border-navy-700"
                >
                  {copied === "code" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied === "code" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}
          <div className="w-full max-w-sm text-left">
            <span className={labelClass}>What happens next</span>
            <ol className="mt-3 flex flex-col gap-3">
              {[
                ["Verification", "We verify your identity, age and payment."],
                ["Categorisation", "Selectors assess your profile and set a category."],
                ["Auction day", "Franchises bid to draft you into a squad."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-navy-950 text-xs font-bold text-white">{i + 1}</span>
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{t}</p>
                    <p className="text-xs text-muted-ink">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <a
            href={shareHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-navy-700 px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <WhatsAppIcon className="size-4" /> Share on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  const stepPanel = (n: number, children: React.ReactNode) => (
    <div className={cn("flex flex-col gap-6", step === n ? "" : "hidden")}>{children}</div>
  );

  return (
    <form onSubmit={(e) => e.preventDefault()} autoComplete="off" className="flex flex-col gap-8">
      {/* Progress */}
      <div>
        <div className="flex items-center justify-between">
          {STEPS.map((s) => (
            <div key={s.n} className="flex flex-1 flex-col items-center gap-1.5">
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-full text-xs font-bold transition-colors",
                  step > s.n ? "bg-navy-700 text-white"
                    : step === s.n ? "bg-navy-950 text-white"
                    : "bg-navy-900/10 text-muted-ink",
                )}
              >
                {step > s.n ? <Check className="size-4" /> : s.n}
              </span>
              <span className={cn("text-[10px] font-medium tracking-wide uppercase", step === s.n ? "text-navy-900" : "text-muted-ink")}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-navy-900/10">
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${((step - 1) / 4) * 100}%` }} />
        </div>
      </div>

      {state.status === "error" && state.message && (
        <div className="rounded-lg border border-ball-red/30 bg-ball-red/5 px-4 py-3 text-sm text-ball-red">
          <p className="font-medium">
            {serverErrorList.length > 0 ? "Please correct the following and submit again:" : state.message}
          </p>
          {serverErrorList.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1.5">
              {serverErrorList.map(([key, msg]) => {
                const n = [1, 2, 3, 4].find((s) => STEP_KEYS[s].includes(key));
                return (
                  <li key={key} className="flex flex-wrap items-baseline gap-x-2">
                    <span>• <b>{FIELD_LABELS[key] ?? key}:</b> {msg}</span>
                    {n && n !== step && (
                      <button type="button" onClick={() => setStep(n)} className="text-xs font-semibold underline underline-offset-2">
                        Go to step {n}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {submitError && (
        <p className="rounded-lg border border-ball-red/30 bg-ball-red/5 px-4 py-3 text-sm text-ball-red">{submitError}</p>
      )}
      {state.status === "duplicate" && (
        <div className="flex items-start gap-3 rounded-lg border border-gold-600/40 bg-gold-400/10 px-4 py-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold-600" />
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink-900">{state.message}</p>
            <button
              type="button" disabled={busy}
              onClick={() => { setConfirmDuplicate(true); submit(docKeys.aadhaar, docKeys.aadhaarBack, docKeys.payment, true); }}
              className="inline-flex w-fit items-center gap-2 rounded-full border border-navy-900 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-navy-900 hover:bg-navy-950 hover:text-white disabled:opacity-70"
            >
              {busy && <Loader2 className="size-3.5 animate-spin" />} Submit Anyway
            </button>
          </div>
        </div>
      )}

      {/* STEP 1 — Personal */}
      {stepPanel(1, <>
        <h3 className="editorial-heading text-2xl text-navy-900">Personal details</h3>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full Name" htmlFor="full_name" required error={err("full_name")}>
            <input id="full_name" autoComplete="off" value={values.full_name} onChange={set("full_name")} className={fieldClass} placeholder="Your full name" />
          </Field>
          <Field label="Date of Birth" htmlFor="dob" required error={err("dob")} hint={`Format dd/mm/yyyy · Open to players aged ${MIN_AGE}+ (as of 1 Dec 2026)`}>
            <DobInput
              id="dob"
              iso={values.dob}
              onChangeIso={(iso) => {
                setValues((v) => ({ ...v, dob: iso }));
                if (confirmDuplicate) setConfirmDuplicate(false);
                if (clientErrors.dob) {
                  setClientErrors((c) => { const n = { ...c }; delete n.dob; return n; });
                }
              }}
              className={fieldClass}
            />
          </Field>
          <Field label="Contact Number" htmlFor="phone" required error={err("phone")}>
            <input id="phone" type="tel" inputMode="tel" autoComplete="off" value={values.phone} onChange={set("phone")} className={fieldClass} placeholder="10-digit mobile" />
          </Field>
          <Field label="Email ID" htmlFor="email" required error={err("email")}>
            <input id="email" type="email" inputMode="email" autoComplete="off" value={values.email} onChange={set("email")} className={fieldClass} placeholder="you@email.com" />
          </Field>
          <Field label="Company" htmlFor="company" required error={err("company")}>
            <input id="company" autoComplete="off" value={values.company} onChange={set("company")} className={fieldClass} placeholder="Where you work" />
          </Field>
          <Field label="Work Email" htmlFor="work_email" required error={err("work_email")} hint="Prefer your company email; a personal email is fine.">
            <input id="work_email" type="email" inputMode="email" autoComplete="off" value={values.work_email} onChange={set("work_email")} className={fieldClass} placeholder="you@company.com" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="LinkedIn Profile Link" htmlFor="linkedin_url" required error={err("linkedin_url")} hint="Paste the link or the whole share message — we'll pull out the link.">
              <input id="linkedin_url" autoComplete="off" value={values.linkedin_url} onChange={set("linkedin_url")} onPaste={pasteLink("linkedin_url", "linkedin")} onBlur={cleanLink("linkedin_url", "linkedin")} className={fieldClass} placeholder="linkedin.com/in/…" />
            </Field>
          </div>
        </div>
      </>)}

      {/* STEP 2 — Cricket */}
      {stepPanel(2, <>
        <h3 className="editorial-heading text-2xl text-navy-900">Your cricket</h3>
        <Field label="CricHeroes Profile Link" htmlFor="cricheroes_url" required error={err("cricheroes_url")} hint="Paste the link or the whole share message — we'll pull out the link. Selectors open this to assess your profile.">
          <input id="cricheroes_url" value={values.cricheroes_url} onChange={set("cricheroes_url")} onPaste={pasteLink("cricheroes_url", "cricheroes")} onBlur={cleanLink("cricheroes_url", "cricheroes")} className={fieldClass} placeholder="cricheroes.com/player/…" />
        </Field>
        <div className="flex flex-col gap-3">
          <span className={labelClass}>Playing Role <span className="text-ball-red">*</span></span>
          <p className="text-xs text-muted-ink">Pick one per category; you can select across categories.</p>
          <div className="flex flex-col gap-4">
            {ROLE_GROUPS.map((group) => (
              <div key={group.label} className="flex flex-col gap-2">
                <span className="text-[10px] font-semibold tracking-wide text-muted-ink uppercase">{group.label}</span>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {group.roles.map((role) => {
                    const checked = values.roles.includes(role);
                    return (
                      <label key={role} className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors", checked ? "border-navy-700 bg-navy-700/5 text-navy-900" : "border-navy-900/15 text-ink-900 hover:border-navy-700/40")}>
                        <input type="radio" checked={checked} onChange={() => {}} onClick={toggleRoleInGroup(group.roles, role)} className="size-4 shrink-0 accent-navy-700" />
                        {role}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <Err msg={err("roles")} />
        </div>
        <div className="flex flex-col gap-2">
          <span className={labelClass}>Career Stats <span className="text-ball-red">*</span></span>
          <p className="text-xs text-muted-ink">Please enter the stats shown on your <span className="font-medium text-ink-900">CricHeroes</span> profile. Enter <span className="font-medium text-ink-900">NA</span> for any stat that doesn&apos;t apply.</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {STAT_FIELDS.map((f) => (
              <Field key={f.key} label={f.label} htmlFor={f.key} required error={err(f.key)}>
                <input id={f.key} value={values[f.key]} onChange={set(f.key)} className={fieldClass} placeholder="e.g. 42 or NA" />
              </Field>
            ))}
          </div>
        </div>
        <Field label="Professional Cricketing History (optional)" htmlFor="professional_cricket_history" hint="Any board, state, district, university or professional/club cricket you have played — level, teams and years. Leave blank if none.">
          <textarea id="professional_cricket_history" rows={3} maxLength={2000} value={values.professional_cricket_history} onChange={set("professional_cricket_history")} className={cn(fieldClass, "resize-y")} placeholder="e.g. District U-19 (2010–2012), club cricket for…" />
        </Field>
        <Field label="Medical History (optional)" htmlFor="medical_history" hint="Any medical condition, allergy or injury the league should be aware of. Leave blank if none.">
          <textarea id="medical_history" rows={3} maxLength={2000} value={values.medical_history} onChange={set("medical_history")} className={cn(fieldClass, "resize-y")} placeholder="e.g. Recovering knee injury; asthma…" />
        </Field>
      </>)}

      {/* STEP 3 — Kit */}
      {stepPanel(3, <>
        <h3 className="editorial-heading text-2xl text-navy-900">Jersey Details</h3>
        <div className="grid gap-8 lg:grid-cols-[1fr_auto]">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="T-Shirt Size" htmlFor="tshirt_size" required error={err("tshirt_size")}>
              <div className="flex flex-col gap-2">
                <select id="tshirt_size" value={values.tshirt_size} onChange={set("tshirt_size")} className={cn(fieldClass, "appearance-none")}>
                  <option value="" disabled>Select size…</option>
                  {TSHIRT_SIZES.map((s) => (<option key={s} value={s}>{TSHIRT_SIZE_LABELS[s] ? `${s} / ${TSHIRT_SIZE_LABELS[s]}` : s}</option>))}
                  <option value={OTHER_SIZE}>Other</option>
                </select>
                {values.tshirt_size === OTHER_SIZE && (<input value={values.tshirt_size_other} onChange={set("tshirt_size_other")} className={fieldClass} placeholder="Enter your size" />)}
              </div>
            </Field>
            <Field label="Lower Size" htmlFor="lower_size" required error={err("lower_size")}>
              <div className="flex flex-col gap-2">
                <select id="lower_size" value={values.lower_size} onChange={set("lower_size")} className={cn(fieldClass, "appearance-none")}>
                  <option value="" disabled>Select size…</option>
                  {LOWER_SIZES.map((s) => (<option key={s} value={s}>{s}</option>))}
                  <option value={OTHER_SIZE}>Other</option>
                </select>
                {values.lower_size === OTHER_SIZE && (<input value={values.lower_size_other} onChange={set("lower_size_other")} className={fieldClass} placeholder="Enter your size" />)}
              </div>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Sleeve Type" htmlFor="sleeve_type" required error={err("sleeve_type")}>
                <div className="grid grid-cols-2 gap-2">
                  {SLEEVE_TYPES.map((s) => {
                    const checked = values.sleeve_type === s;
                    return (
                      <label key={s} className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors", checked ? "border-navy-700 bg-navy-700/5 text-navy-900" : "border-navy-900/15 text-ink-900 hover:border-navy-700/40")}>
                        <input type="radio" name="sleeve_type" checked={checked} onChange={set("sleeve_type")} value={s} className="size-4 shrink-0 accent-navy-700" />
                        {s}
                      </label>
                    );
                  })}
                </div>
              </Field>
            </div>
            <Field label="Number on Jersey" htmlFor="jersey_number" required error={err("jersey_number")}>
              <input id="jersey_number" inputMode="numeric" maxLength={3} value={values.jersey_number} onChange={set("jersey_number")} className={fieldClass} placeholder="e.g. 7" />
            </Field>
            <Field label="Name on Jersey" htmlFor="jersey_name" required error={err("jersey_name")}>
              <input id="jersey_name" maxLength={20} value={values.jersey_name} onChange={set("jersey_name")} className={fieldClass} placeholder="As printed on the back" />
            </Field>
          </div>
          {/* Live jersey preview */}
          <div className="flex flex-col items-center gap-2">
            <span className={labelClass}>Preview</span>
            <div className="relative grid h-56 w-44 place-items-center rounded-t-[3rem] bg-gradient-to-b from-navy-700 to-navy-900 shadow-lg">
              <div className="absolute inset-x-0 top-0 h-6 rounded-t-[3rem] bg-navy-900/40" />
              <div className="flex flex-col items-center">
                <span className="max-w-[9rem] truncate px-2 font-display text-lg font-bold tracking-wide text-white uppercase">{values.jersey_name || "NAME"}</span>
                <span className="font-display text-6xl font-extrabold text-gold-400">{values.jersey_number || "0"}</span>
              </div>
            </div>
          </div>
        </div>
      </>)}

      {/* STEP 4 — Documents & Payment */}
      {stepPanel(4, <>
        <h3 className="editorial-heading text-2xl text-navy-900">Documents &amp; payment</h3>
        <PhotoUpload value={values.photo_url} error={err("photo_url")} onUploaded={(url) => {
          setValues((v) => ({ ...v, photo_url: url }));
          if (confirmDuplicate) setConfirmDuplicate(false);
          setClientErrors((c) => { const n = { ...c }; delete n.photo_url; return n; });
        }} />
        <div className="grid gap-5 sm:grid-cols-2">
          <PrivateDocUpload ref={aadhaarRef} kind="aadhaar" label="Aadhaar Front" help="A clear photo of the front of your Aadhaar card. JPG, PNG or PDF." error={err("aadhaar_doc_key")} onChange={(h) => setDocSel((d) => ({ ...d, aadhaar: h }))} />
          <PrivateDocUpload ref={aadhaarBackRef} kind="aadhaar" label="Aadhaar Back" optional help="A photo of the back of your Aadhaar card (optional). JPG, PNG or PDF." onChange={(h) => setDocSel((d) => ({ ...d, aadhaarBack: h }))} />
        </div>

        <div className="rounded-xl border border-navy-900/10 bg-cream-100 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className={labelClass}>Registration fee</span>
              <p className="font-display text-3xl font-extrabold text-navy-900">₹{feeText}</p>
              {upiId ? (
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-sm text-ink-900">Pay via UPI to <span className="font-mono font-semibold">{upiId}</span></span>
                  <button type="button" onClick={() => copy("upi", upiId)} className="inline-flex items-center gap-1 rounded-md border border-navy-900/15 px-2 py-1 text-xs font-medium text-navy-700 hover:border-navy-700">
                    {copied === "upi" ? <Check className="size-3" /> : <Copy className="size-3" />} {copied === "upi" ? "Copied" : "Copy"}
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-ink">Pay the fee via UPI, then upload the payment screenshot below.</p>
              )}
            </div>
            {upiQrUrl && (
              <div className="flex shrink-0 flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => saveQr(upiQrUrl)}
                  title="Click to save the QR"
                  className="block rounded-lg border border-navy-900/10 bg-card p-2 transition-colors hover:border-navy-700"
                >
                  <Image src={upiQrUrl} alt="UPI payment QR — click to save" width={120} height={120} unoptimized className="size-28 object-contain" />
                </button>
                <button
                  type="button"
                  onClick={() => saveQr(upiQrUrl)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:text-gold-600"
                >
                  <Download className="size-3" /> Click QR to save
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 border-t border-navy-900/10 pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className={labelClass}>Or pay by bank transfer (NEFT / IMPS)</span>
              <button
                type="button"
                onClick={() => copy("account", BANK_TRANSFER_DETAILS.accountNumber)}
                className="inline-flex items-center gap-1 rounded-md border border-navy-900/15 px-2 py-1 text-xs font-medium text-navy-700 hover:border-navy-700"
              >
                {copied === "account" ? <Check className="size-3" /> : <Copy className="size-3" />} {copied === "account" ? "Copied" : "Copy A/c no."}
              </button>
            </div>
            <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-muted-ink">Account name</dt>
                <dd className="font-medium text-ink-900">{BANK_TRANSFER_DETAILS.accountName}</dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-muted-ink">Account number</dt>
                <dd className="font-mono font-medium text-ink-900">{BANK_TRANSFER_DETAILS.accountNumber}</dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-muted-ink">IFSC</dt>
                <dd className="font-mono font-medium text-ink-900">{BANK_TRANSFER_DETAILS.ifsc}</dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-muted-ink">Bank</dt>
                <dd className="font-medium text-ink-900">{BANK_TRANSFER_DETAILS.bank}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-muted-ink">After paying by bank transfer, upload a screenshot of the successful transfer below.</p>
          </div>
        </div>

        <PrivateDocUpload ref={paymentRef} kind="payment" label="Payment Screenshot" help="A screenshot of the successful payment. JPG or PNG." error={err("payment_screenshot_key")} onChange={(h) => setDocSel((d) => ({ ...d, payment: h }))} />

        <div className="rounded-xl border border-navy-900/10 bg-card p-4">
          <label className="flex items-start gap-3 text-sm text-ink-900">
            <input type="checkbox" name="data_consent" checked={values.data_consent} onChange={set("data_consent")} className="mt-0.5 size-4 shrink-0 accent-navy-700" />
            <span>I consent to the league using my Aadhaar and payment proof <span className="font-semibold">only</span> to verify my identity, age and payment. They will be deleted after verification.</span>
          </label>
          <Err msg={err("data_consent")} />
        </div>
      </>)}

      {/* STEP 5 — Review */}
      {stepPanel(5, <>
        <h3 className="editorial-heading text-2xl text-navy-900">Review &amp; submit</h3>
        <ReviewBlock title="Personal" onEdit={() => goEdit(1)} rows={[
          ["Name", values.full_name], ["DOB", isoToDisplay(values.dob) || values.dob], ["Phone", values.phone],
          ["Email", values.email], ["Company", values.company], ["LinkedIn", values.linkedin_url],
        ]} />
        <ReviewBlock title="Cricket" onEdit={() => goEdit(2)} rows={[
          ["Roles", values.roles.join(", ")], ["CricHeroes", values.cricheroes_url],
          ["Pro cricket history", values.professional_cricket_history],
          ["Medical history", values.medical_history],
        ]} />
        <ReviewBlock title="Jersey Details" onEdit={() => goEdit(3)} rows={[
          ["T-Shirt", values.tshirt_size === OTHER_SIZE ? values.tshirt_size_other : (TSHIRT_SIZE_LABELS[values.tshirt_size] ? `${values.tshirt_size} / ${TSHIRT_SIZE_LABELS[values.tshirt_size]}` : values.tshirt_size)],
          ["Lower", values.lower_size === OTHER_SIZE ? values.lower_size_other : values.lower_size],
          ["Sleeves", values.sleeve_type],
          ["Jersey", `${values.jersey_name} · ${values.jersey_number}`],
        ]} />
        <ReviewBlock title="Documents & Payment" onEdit={() => goEdit(4)} rows={[
          ["Photo", values.photo_url ? "Uploaded" : "—"],
          ["Aadhaar front", docSel.aadhaar ? "Ready" : "—"],
          ["Aadhaar back", docSel.aadhaarBack ? "Ready" : "Not added"],
          ["Amount", `₹${feeText}`],
          ["Payment proof", docSel.payment ? "Ready" : "—"],
        ]} />
        <div className="rounded-xl border border-gold-500/30 bg-gold-400/10 p-4">
          <p className="text-sm text-ink-900">
            <span className="font-semibold">Please note:</span> the ₹{feeText} paid now is
            your registration fee. If you are picked by a franchise in the auction, a
            further selection fee of <span className="font-semibold">₹{selectionFeeText}</span> is payable.
          </p>
        </div>

        <div className="rounded-xl border border-navy-900/10 bg-card p-4">
          <p className="text-sm font-semibold text-ink-900">Terms &amp; Conditions</p>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-xs leading-relaxed text-muted-ink">
            <li>The registration fee is non-refundable.</li>
            <li>If I am selected in the auction, I agree to pay the ₹{selectionFeeText} selection fee.</li>
            <li>I confirm the information I have provided is accurate, complete and authentic. Any false, misleading or manipulated information may lead to disciplinary action, rejection or disqualification, or revision of my category. Fair play, honesty and transparency are mandatory.</li>
            <li>I agree to abide by the league&apos;s rules and code of conduct.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-navy-900/10 bg-card p-4">
          <label className="flex items-start gap-3 text-sm text-ink-900">
            <input type="checkbox" name="terms_accepted" checked={values.terms_accepted} onChange={set("terms_accepted")} className="mt-0.5 size-4 shrink-0 accent-navy-700" />
            <span>
              I have read and accept the <span className="font-semibold">Terms &amp; Conditions</span> above.
            </span>
          </label>
          <Err msg={err("terms_accepted")} />
        </div>

        <p className="text-xs text-muted-ink">By submitting, your documents are uploaded securely and your registration is sent for review.</p>
      </>)}

      {/* Nav */}
      <div className="flex items-center justify-between gap-3 border-t border-navy-900/10 pt-6">
        {step > 1 ? (
          <button type="button" onClick={goBack} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border border-navy-900/20 px-5 py-3 text-sm font-semibold text-navy-900 transition-colors hover:border-navy-900 disabled:opacity-60">
            <ArrowLeft className="size-4" /> Back
          </button>
        ) : <span />}
        {step < 5 ? (
          <button type="button" onClick={goNext} className="inline-flex items-center gap-1.5 rounded-full bg-navy-950 px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90">
            Next <ArrowRight className="size-4" />
          </button>
        ) : (
          <button type="button" onClick={handleSubmit} disabled={busy || !values.terms_accepted} className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-bold uppercase tracking-wide text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
            {busy && <Loader2 className="size-4 animate-spin" />}
            {uploading ? "Uploading…" : pending ? "Submitting…" : "Submit Registration"}
          </button>
        )}
      </div>
    </form>
  );
}

function ReviewBlock({ title, rows, onEdit }: { title: string; rows: [string, string][]; onEdit: () => void }) {
  return (
    <div className="rounded-xl border border-navy-900/10 bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className={labelClass}>{title}</span>
        <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:text-gold-600">
          <Pencil className="size-3" /> Edit
        </button>
      </div>
      <dl className="grid gap-2 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col">
            <dt className="text-[10px] font-semibold tracking-wide text-muted-ink uppercase">{k}</dt>
            <dd className="truncate text-sm text-ink-900">{v || "—"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
