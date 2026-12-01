-- =============================================================================
-- Ballpark — registration attempt log (observability for the /register flow)
--
-- One row per notable registration event so failures can be root-caused and
-- successes audited. Written ONLY by trusted server code via the service-role
-- client (which bypasses RLS). Two steps are logged:
--
--   step = 'doc_upload' — a private document (Aadhaar / payment screenshot)
--                         upload attempt. detail = the doc kind. On failure,
--                         error_code + error_message say exactly why.
--   step = 'submit'     — the final registration submit. detail = 'registration'.
--                         success=false rows carry the reason (validation,
--                         duplicate_phone, duplicate_utr, insert_error, …).
--
-- `correlation_id` is a per-form-session id (generated in the browser) so a
-- player's upload attempts and their final submit can be tied together.
--
-- Privacy: this table stores NO document bytes and NO Aadhaar/payment numbers.
-- `context` holds only diagnostic metadata (content type, byte size, a coarse
-- user-agent). A trimmed phone + name may be present to correlate a failed
-- attempt with a follow-up — the table is admin-read / service-role-write only.
-- =============================================================================

create table if not exists public.registration_log (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  correlation_id   text,
  step             text not null,                 -- 'doc_upload' | 'submit'
  detail           text,                          -- 'aadhaar' | 'payment' | 'registration'
  success          boolean not null,
  error_code       text,                          -- short machine code, e.g. 'r2_put_failed'
  error_message    text,                          -- human-readable reason
  registration_code text,                         -- set on a successful submit
  context          jsonb not null default '{}'::jsonb
);

-- Fast lookups for the "find the root cause" workflow.
create index if not exists registration_log_created_idx
  on public.registration_log (created_at desc);
create index if not exists registration_log_correlation_idx
  on public.registration_log (correlation_id);
create index if not exists registration_log_step_success_idx
  on public.registration_log (step, success);

-- ---------------------------------------------------------------------------
-- RLS — writes are service-role only (bypasses RLS); reads are admins only.
-- The baseline grant migration sets DEFAULT PRIVILEGES that would otherwise
-- auto-grant this new table to anon/authenticated — lock those down so only an
-- admin (via the read policy) can SELECT, and nobody but service-role can write.
-- ---------------------------------------------------------------------------
alter table public.registration_log enable row level security;

create policy "registration_log admin read"
  on public.registration_log for select
  to authenticated
  using (public.current_app_role() = 'admin');

revoke all on public.registration_log from anon;
revoke insert, update, delete on public.registration_log from authenticated;
grant select on public.registration_log to authenticated;
grant all on public.registration_log to service_role;
