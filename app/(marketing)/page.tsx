import Image from "next/image";
import Link from "next/link";
import { CalendarPlus, ArrowUpRight, MapPin, BookOpen } from "lucide-react";
import {
  InstagramIcon,
  LinkedInIcon,
  WhatsAppIcon,
} from "@/components/site/social-icons";
import { createClient } from "@/lib/supabase/server";
import { getLeagueSettings } from "@/lib/queries/settings";
import { getSponsors } from "@/lib/queries/sponsors";
import { getPublicFranchises } from "@/lib/queries/franchises";
import { getVisibleFaqs, getGroundPhotos } from "@/lib/queries/ground";
import { getVisibleReels } from "@/lib/queries/reels";
import { ImageAutoSlider } from "@/components/ui/image-auto-slider";
import { ReelsSection } from "@/components/site/reels-section";
import { ageRuleChip } from "@/lib/ground/age";
import { renderFaqAnswer } from "@/lib/ground/faq";
import { SeasonEventsJsonLd } from "@/components/site/structured-data";
import { Reveal } from "@/components/site/reveal";
import { CountdownChip } from "@/components/site/countdown-chip";
import { Accordion } from "@/components/site/accordion";
import { StatCounter } from "@/components/site/stat-counter";
import { FoundersSection } from "@/components/site/founders-section";
import {
  Eyebrow,
  DisplayWordmark,
  RollButton,
  Marquee,
  BallGlyph,
  Chip,
  AvatarStack,
  DateTile,
  GlassCaption,
} from "@/components/site/primitives";
import { site } from "@/lib/site";
import { leagueConfig } from "@/lib/league.config";

export const dynamic = "force-dynamic";

function fmtDateTime(iso: string | null): { day: string; time: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return {
    day: d.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      timeZone: "Asia/Kolkata",
    }),
    time: d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }),
  };
}

function icsHref(title: string, iso: string): string {
  return `/api/ics?title=${encodeURIComponent(title)}&date=${encodeURIComponent(iso)}`;
}

export default async function HomePage() {
  const [settings, sponsors, franchises, faqs, photos, reels] = await Promise.all([
    getLeagueSettings(),
    getSponsors(),
    getPublicFranchises(),
    getVisibleFaqs(),
    getGroundPhotos(),
    getVisibleReels(),
  ]);

  // Approved-player count (public view). Shown only when it's a meaningful
  // number. TODO: a dedicated public "registered" count RPC if the raw
  // registration total should be shown instead of approved players.
  const supabase = await createClient();
  const { count: approvedCount } = await supabase
    .from("players_public")
    .select("id", { count: "exact", head: true });
  const registeredCount = approvedCount ?? 0;

  const open = settings?.registration_open !== false;
  const teamCount = settings?.franchise_count ?? franchises.length;
  const socials = leagueConfig.socials;

  const dates = [
    { key: "reg", label: "Registration closes", iso: settings?.registration_closes_at ?? null },
    { key: "auction", label: "Player auction", iso: settings?.auction_day_at ?? null },
    { key: "season", label: "Season starts", iso: settings?.season_starts_at ?? null },
  ].filter((d) => d.iso);

  const nextDate = dates[0] ?? null;
  const auctionFmt = fmtDateTime(settings?.auction_day_at ?? null);

  // "How it works" stats — read from league_settings; a null/0 value is HIDDEN,
  // never shown as 0 (the old 0/0/0 trust bug).
  const statItems = [
    { value: settings?.franchise_count ?? franchises.length, label: "Franchises" },
    { value: settings?.squad_max ?? 0, label: "Squad cap" },
    { value: settings?.matchday_size ?? 0, label: "Play each match" },
  ].filter((s) => typeof s.value === "number" && s.value > 0);

  // FAQ copy lives in the `faqs` table; tokens ({{age_rule}}, {{fee_clause}}) are
  // resolved from settings so the age rule + fee have one source and ₹0 is never
  // shown. Empty answers (e.g. an un-set refund policy) are skipped.
  const faqItems = faqs
    .map((f) => ({ id: f.id, title: f.question, body: renderFaqAnswer(f.answer, settings ?? {}) }))
    .filter((f) => f.body.length > 0);

  const heroSocials = [
    { label: "Instagram", href: socials.instagram, Icon: InstagramIcon },
    { label: "LinkedIn", href: socials.linkedin, Icon: LinkedInIcon },
    { label: "WhatsApp", href: socials.whatsapp, Icon: WhatsAppIcon },
  ].filter((s) => s.href);

  return (
    <>
      <SeasonEventsJsonLd settings={settings} />

      {/* ========================= HERO ========================= */}
      <section className="relative w-full overflow-hidden bg-navy-950 sm:h-svh sm:min-h-[640px]">
        {/* Hero image — a contained block on mobile, full-bleed behind the copy on desktop */}
        <div className="relative h-[40vh] min-h-[240px] w-full sm:absolute sm:inset-0 sm:h-full sm:min-h-0">
          <Image
            src={leagueConfig.logos.hero}
            alt={`${site.name} — The BallPark`}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          {/* Mobile: keep the photo clear; only the bottom sliver fades into the navy content below */}
          <div
            className="absolute inset-0 sm:hidden"
            style={{
              backgroundImage:
                "linear-gradient(to top, #07142e 0%, rgba(7,20,46,0.55) 14%, transparent 38%)",
            }}
          />
          {/* Desktop: full-bleed darkening so the overlaid copy stays legible */}
          <div className="absolute inset-0 hidden bg-gradient-to-t from-navy-950/90 via-navy-950/40 to-transparent sm:block" />
          <div className="absolute inset-0 hidden bg-gradient-to-tr from-navy-950/90 via-navy-950/40 to-transparent sm:block" />
        </div>

        <div className="relative z-10 mx-auto flex max-w-6xl flex-col px-5 pb-12 pt-6 sm:h-full sm:pt-24 sm:pb-8">
          {/* top row — registration status + crest (crest hidden on mobile; it's in the header) */}
          <div className="flex items-start justify-between gap-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 backdrop-blur">
              <span
                className={`size-1.5 rounded-full ${open ? "animate-pulse bg-gold-400" : "bg-muted-dusk"}`}
                aria-hidden
              />
              <span className="eyebrow text-white/90">
                {open ? "Registrations Open" : "Registrations Closed"}
              </span>
            </span>
            <Image
              src={leagueConfig.logos.main}
              alt={`${site.name} crest`}
              width={260}
              height={272}
              priority
              className="hidden h-20 w-auto drop-shadow-[0_8px_30px_rgba(0,0,0,0.45)] sm:block sm:h-28"
            />
          </div>

          {/* main hero copy — below the image on mobile, anchored lower-left on desktop */}
          <div className="mt-8 flex flex-col gap-8 sm:mt-auto sm:flex-row sm:items-end sm:justify-between">
            <div className="flex max-w-3xl flex-col items-start text-left lg:max-w-none">
              <h1 className="font-heading text-[clamp(2.25rem,4.2vw,3.5rem)] font-semibold leading-[1.05] tracking-tight text-white lg:whitespace-nowrap">
                {site.name}
              </h1>
              <span aria-hidden className="mt-6 h-1 w-24 rounded-full bg-gold-400" />
              <p className="eyebrow mt-5 text-white/80">
                {site.tagline} · {site.season}
              </p>
              {site.venue.full && (
                <p className="mt-3 inline-flex items-center gap-2 text-white/75">
                  <MapPin className="size-4 shrink-0 text-gold-400" aria-hidden />
                  <span className="text-sm">{site.venue.full}</span>
                </p>
              )}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <RollButton href="/register" variant="gold">
                  {open ? "Register Now" : "View Teams"}
                </RollButton>
                {open && nextDate && (
                  <CountdownChip target={nextDate.iso} label="Closes in" />
                )}
              </div>
            </div>

            {heroSocials.length > 0 && (
              <div className="hidden gap-2.5 sm:flex">
                {heroSocials.map(({ label, href, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="grid size-10 place-items-center rounded-full border border-white/25 text-white transition-colors hover:border-gold-400 hover:text-gold-400"
                  >
                    <Icon className="size-4" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ========================= MARQUEE ========================= */}
      <section className="border-y border-white/10 bg-navy-950 py-5">
        <Marquee durationSeconds={38}>
          {[
            "PLAY HARD.",
            "NETWORK HARDER.",
            "ONE AUCTION.",
            `${teamCount} TEAMS.`,
            "WHERE CORPORATE CRICKET BEGINS.",
          ].map((t) => (
            <span key={t} className="inline-flex items-center">
              <span className="display-wordmark px-5 text-base text-white/90 sm:text-lg">
                {t}
              </span>
              <BallGlyph className="text-gold-400" />
            </span>
          ))}
        </Marquee>
      </section>

      {/* ========================= ABOUT ========================= */}
      <section id="about" className="scroll-mt-24 bg-navy-950 text-white">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
          <Reveal className="flex flex-col gap-6">
            <Eyebrow variant="script" className="text-gold-400">Corporate cricket, done right</Eyebrow>
            <h2 className="editorial-heading max-w-3xl text-4xl text-white sm:text-5xl">
              We&apos;re bringing working professionals together—across companies,
              roles and playing styles.
            </h2>
            {leagueConfig.handbookUrl && (
              <div className="flex flex-col gap-2">
                <p className="max-w-xl text-white/70">
                  Everything about the league—format, rules, fees and auction—lives
                  in our official handbook.
                </p>
                <a
                  href={leagueConfig.handbookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-fit items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-gold-400 hover:text-gold-400"
                >
                  <BookOpen className="size-4" /> Read the Official Handbook
                  <ArrowUpRight className="size-4" />
                </a>
              </div>
            )}
          </Reveal>

          {leagueConfig.companies.length > 0 && (
            <Reveal className="mt-8 flex flex-wrap gap-2">
              {leagueConfig.companies.map((c) => (
                <Chip key={c} className="border-white/20 text-white">
                  {c}
                </Chip>
              ))}
            </Reveal>
          )}

          <div className="mt-12 flex flex-col items-start justify-between gap-6 border-t border-white/10 pt-8 sm:flex-row sm:items-center">
            <span className="eyebrow text-white/60">
              One league. Every industry. Pure competition.
            </span>
            {registeredCount >= 50 && (
              <AvatarStack count={registeredCount} label="players in the pool" />
            )}
            <span className="eyebrow text-white/60">/ {site.season} · 2027</span>
          </div>
        </div>
      </section>

      {/* ========================= FOUNDERS ========================= */}
      <FoundersSection />

      {/* ========================= FORMAT ========================= */}
      <section id="format" className="scroll-mt-24 bg-navy-950 text-white">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
          <div className="flex flex-col gap-10 lg:flex-row lg:justify-between">
            <div className="lg:max-w-sm">
              <Eyebrow variant="script" className="text-gold-400">
                How it works
              </Eyebrow>
              <h2 className="editorial-heading mt-5 text-4xl sm:text-5xl">
                From registration to the final over.
              </h2>
              {statItems.length > 0 && (
                <div
                  className={`mt-10 grid gap-4 ${
                    statItems.length === 1
                      ? "grid-cols-1"
                      : statItems.length === 2
                        ? "grid-cols-2"
                        : "grid-cols-3"
                  }`}
                >
                  {statItems.map((s) => (
                    <StatCounter key={s.label} value={s.value} label={s.label} />
                  ))}
                </div>
              )}
              {open && (
                <RollButton href="/register" variant="gold" className="mt-8">
                  Register Now
                </RollButton>
              )}
            </div>

            <div className="flex-1 lg:max-w-xl">
              <Accordion
                tone="dark"
                items={[
                  {
                    id: "register",
                    title: "Register",
                    tag: "01",
                    chips: ["Public form", ageRuleChip(settings), "Share CricHeroes"],
                    body: "Fill the registration form, pay the fee, and submit your CricHeroes profile. No account needed.",
                  },
                  {
                    id: "categorise",
                    title: "Get categorised",
                    tag: "02",
                    chips: ["Marquee", "Category A", "Category B"],
                    body: "Our selectors assess your profile and assign a category ahead of the auction.",
                  },
                  {
                    id: "auction",
                    title: "Player auction",
                    tag: "03",
                    chips: ["Live", "Owners bid", "Mock purse"],
                    body: "All franchises bid to draft players into their squads on auction day.",
                  },
                  {
                    id: "league",
                    title: "League stage",
                    tag: "04",
                    chips: ["T20", "Two groups", "Points table"],
                    body: "Teams face off through the group stage, climbing the points table.",
                  },
                  {
                    id: "playoffs",
                    title: "Playoffs",
                    tag: "05",
                    chips: ["Knockouts", "Final"],
                    body: "The top teams fight through the knockouts to the final for the trophy.",
                  },
                ]}
              />
            </div>
          </div>

          {auctionFmt && (
            <Reveal className="mt-14">
              <div className="relative overflow-hidden rounded-2xl">
                <Image
                  src="/images/format.webp"
                  alt="A cricket ground at dusk"
                  width={1200}
                  height={420}
                  sizes="(min-width:1024px) 60rem, 100vw"
                  className="h-56 w-full object-cover sm:h-72"
                />
                <GlassCaption className="absolute bottom-4 left-4">
                  <span className="eyebrow text-white/70">Auction Day</span>
                  <p className="font-display text-lg font-semibold">
                    {auctionFmt.day} · {auctionFmt.time}
                  </p>
                </GlassCaption>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* ========================= KEY DATES ========================= */}
      {dates.length > 0 && (
      <section id="dates" className="scroll-mt-24 bg-cream-100">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
          <Eyebrow variant="script" className="text-gold-600">
            Mark your calendar
          </Eyebrow>
          <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <DisplayWordmark className="text-[clamp(3rem,10vw,7rem)] text-navy-900">
              SEASON 01
            </DisplayWordmark>
            <p className="max-w-sm text-muted-ink">
              There&apos;s always a match coming up. Here&apos;s what&apos;s next on the
              road to the trophy.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {dates.map((d) => {
                const f = fmtDateTime(d.iso);
                return (
                  <div
                    key={d.key}
                    className="flex items-center gap-4 rounded-2xl border border-navy-900/10 bg-white p-4"
                  >
                    <DateTile date={d.iso!} />
                    <div className="flex flex-1 flex-col">
                      <span className="eyebrow text-muted-ink">{d.label}</span>
                      <span className="font-display text-base font-semibold text-navy-900">
                        {f?.day}
                      </span>
                      <span className="text-sm text-muted-ink">{f?.time} IST</span>
                    </div>
                    <a
                      href={icsHref(d.label, d.iso!)}
                      aria-label={`Add ${d.label} to calendar`}
                      className="grid size-9 shrink-0 place-items-center rounded-full border border-navy-900/15 text-navy-700 transition-colors hover:border-gold-400 hover:text-gold-600"
                    >
                      <CalendarPlus className="size-4" />
                    </a>
                  </div>
                );
              })}
          </div>
        </div>
      </section>
      )}

      {/* ========================= PICK YOUR ROLE ========================= */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-y-0 left-0 hidden w-1/2 lg:block">
          <Image
            src="/images/dates.webp"
            alt=""
            fill
            sizes="50vw"
            className="object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950/40 to-navy-950" />
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:py-20 lg:grid-cols-2">
          <div className="lg:col-start-2">
            <Eyebrow variant="script" className="text-gold-400">
              Choose your role
            </Eyebrow>
            <h2 className="editorial-heading mt-5 text-4xl sm:text-5xl">
              Every team needs eleven. Where do you fit?
            </h2>
            <div className="mt-8">
              <Accordion
                tone="dark"
                items={[
                  { id: "bat", title: "Batter", body: "Anchor the innings or go big up top." },
                  { id: "bowl", title: "Bowler", body: "Pace or spin — strike with the new ball or at the death." },
                  { id: "ar", title: "All-Rounder", body: "Do it all: contribute with bat and ball." },
                  { id: "wk", title: "Wicket-Keeper", body: "Marshal the field and finish the chase." },
                ]}
              />
            </div>
            <p className="mt-6 text-sm text-white/60">
              Not sure? Register and our selectors will assess your CricHeroes
              profile.
            </p>
            {open && (
              <RollButton href="/register" variant="gold" className="mt-6">
                Register Now
              </RollButton>
            )}

            <div className="mt-10 grid gap-3 sm:grid-cols-3">
              {[
                { t: "Pro-standard ground", d: "Play under lights on a proper pitch.", href: "/ballpark" },
                { t: "Live auction", d: "Get drafted like a pro, for real." },
                { t: "Network that matters", d: "Meet professionals across industries." },
              ].map((b, i) => {
                const cardClass =
                  "group rounded-2xl border border-white/12 bg-white/5 p-4 transition-colors";
                const content = (
                  <>
                    <span className="eyebrow text-gold-400">{i + 1}/3</span>
                    <p className="mt-2 flex items-center gap-1 font-display text-base font-semibold">
                      {b.t}
                      {b.href && (
                        <ArrowUpRight className="size-4 text-gold-400 opacity-0 transition-opacity group-hover:opacity-100" />
                      )}
                    </p>
                    <p className="mt-1 text-sm text-white/60">{b.d}</p>
                  </>
                );
                return b.href ? (
                  <Link key={b.t} href={b.href} className={`${cardClass} hover:border-gold-400/50`}>
                    {content}
                  </Link>
                ) : (
                  <div key={b.t} className={cardClass}>
                    {content}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ========================= TEAMS ========================= */}
      <section id="teams" className="scroll-mt-24 bg-cream-100">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <Eyebrow variant="script" className="text-gold-600">
                The franchises
              </Eyebrow>
              <h2 className="editorial-heading mt-5 text-4xl text-navy-900 sm:text-5xl">
                {teamCount} franchises. One trophy.
              </h2>
            </div>
            <Link
              href="/franchises"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:text-gold-600"
            >
              View all teams <ArrowUpRight className="size-4" />
            </Link>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            <TeamRevealCard featured />
            <div className="grid gap-4 sm:grid-cols-2 md:col-span-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <TeamRevealCard key={i} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ========================= SPONSORS ========================= */}
      {sponsors.length > 0 && (
        <section className="border-y border-white/10 bg-navy-950 py-12">
          <div className="mx-auto max-w-6xl px-5">
            <div className="mb-6 flex items-center justify-between">
              <Eyebrow variant="script" className="text-gold-400">Our partners</Eyebrow>
              <Link
                href="/sponsors"
                className="text-sm font-medium text-white/70 hover:text-gold-400"
              >
                Become a sponsor
              </Link>
            </div>
          </div>
          <Marquee durationSeconds={30}>
            {sponsors
              .filter((s) => s.logo_url)
              .map((s) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={s.id}
                  src={s.logo_url!}
                  alt={s.name}
                  className="mx-10 h-10 w-auto opacity-60 grayscale transition hover:opacity-100 hover:grayscale-0"
                />
              ))}
          </Marquee>
        </section>
      )}

      {/* ================= GALLERY (ground + stars at Ballpark) ================= */}
      {photos.length > 0 && (
        <section id="gallery" className="scroll-mt-24 bg-cream-100">
          <div className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
            <Reveal className="mb-10 flex flex-col gap-3">
              <Eyebrow variant="script" className="text-gold-600">
                Inside BallPark
              </Eyebrow>
              <h2 className="editorial-heading text-4xl text-navy-900 sm:text-5xl">
                The ground, and the players who&apos;ve graced it.
              </h2>
            </Reveal>
            <ImageAutoSlider
              images={photos.map((p) => ({ src: p.src, alt: p.alt }))}
            />
          </div>
        </section>
      )}

      {/* ===================== REELS ===================== */}
      {reels.length > 0 && (
        <ReelsSection reels={reels} channelUrl={settings?.youtube_channel_url ?? null} />
      )}

      {/* ========================= FAQ ========================= */}
      {faqItems.length > 0 && (
        <section id="faq" className="scroll-mt-24 bg-cream-100">
          <div className="mx-auto max-w-3xl px-5 py-14 sm:py-20">
            <Eyebrow variant="script" className="text-gold-600">
              Good to know
            </Eyebrow>
            <h2 className="editorial-heading mt-5 mb-10 text-4xl text-ink-900 sm:text-5xl">
              Questions, answered.
            </h2>
            <Accordion tone="light" items={faqItems} />
          </div>
        </section>
      )}

      {/* ========================= FINAL CTA ========================= */}
      <section className="bg-gold-400">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-14 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="editorial-heading max-w-xl text-4xl text-navy-950 sm:text-5xl">
            Your company. Your colours. Your season.
          </h2>
          <RollButton href="/register" variant="navy" className="shrink-0">
            {open ? "Register Now" : "View Teams"}
          </RollButton>
        </div>
      </section>
    </>
  );
}

/** Placeholder franchise card shown until real crests are added. */
function TeamRevealCard({ featured = false }: { featured?: boolean }) {
  return (
    <div
      className={`group relative flex items-end overflow-hidden rounded-2xl border border-navy-900/10 bg-navy-950 ${
        featured ? "min-h-[20rem] md:row-span-2" : "min-h-[9.5rem]"
      }`}
    >
      <div className="absolute inset-0 grid place-items-center opacity-20">
        <BallGlyph className="text-6xl text-gold-400" />
      </div>
      <GlassCaption className="m-3 flex-1">
        <div className="flex items-center justify-between">
          <div>
            <span className="eyebrow text-white/60">Franchise</span>
            <p className="font-display text-lg font-semibold">Team reveal soon</p>
          </div>
          <span className="grid size-8 place-items-center rounded-full border border-white/25 text-gold-400">
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </GlassCaption>
    </div>
  );
}
