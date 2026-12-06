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
import { HeroThree } from "@/components/site/hero-three";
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
  // Split the tagline so the last sentence drops to its own hero line, e.g.
  // "One League. One Community." / "A Legacy in the Making." (config-driven).
  const taglineParts = site.tagline.split(/(?<=\.)\s+/).filter(Boolean);
  const taglineLead =
    taglineParts.length > 1 ? taglineParts.slice(0, -1).join(" ") : "";
  const taglineTail = taglineParts[taglineParts.length - 1] ?? site.tagline;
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

      {/* ========================= HERO (three.js) ========================= */}
      <section className="relative flex min-h-svh w-full items-center justify-center overflow-hidden bg-navy-950">
        {/* Animated WebGL backdrop: crimson cricket ball + gold spark field */}
        <HeroThree className="absolute inset-0 z-0" />
        {/* Radial darkening to keep the copy legible over the animation */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{
            background:
              "radial-gradient(85% 70% at 50% 42%, rgba(7,20,46,0.12) 0%, rgba(7,20,46,0.72) 100%)",
          }}
        />
        {/* Bottom fade into the next (navy) section */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-40 bg-gradient-to-t from-navy-950 to-transparent"
        />

        <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-5 pt-28 pb-24 text-center sm:pt-32">
          {/* Registration status pill */}
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 backdrop-blur ${
              open
                ? "border-ball-red/60 bg-ball-red/15 shadow-[0_0_30px_rgba(214,40,57,0.45)]"
                : "border-white/20 bg-white/10"
            }`}
          >
            <span className={open ? "live-dot" : "size-2 rounded-full bg-muted-dusk"} aria-hidden />
            <span className={`eyebrow text-sm ${open ? "text-white" : "text-white/90"}`}>
              {open ? "Registrations Open" : "Registrations Closed"}
            </span>
          </span>

          <p className="eyebrow mt-8 text-gold-400">
            {site.shortName} · {site.season}
          </p>

          {/* Giant tricolour wordmark — echoes the crest (white · red · gold) */}
          <h1 className="display-wordmark mt-3 text-[clamp(4.5rem,18vw,12rem)] leading-[0.85] drop-shadow-[0_10px_40px_rgba(0,0,0,0.55)]">
            <span className="text-white">L</span>
            <span className="text-ball-red">P</span>
            <span className="text-gold-400">L</span>
          </h1>
          <p className="editorial-heading mt-2 text-[clamp(1.35rem,3.4vw,2.4rem)] text-white">
            {site.name}
          </p>

          <span
            aria-hidden
            className="mt-6 h-1 w-28 rounded-full bg-gradient-to-r from-ball-red via-gold-400 to-ball-red"
          />

          <p className="mt-6 max-w-2xl font-heading text-[clamp(1.05rem,1.9vw,1.35rem)] font-medium leading-snug text-white/85 text-balance">
            {taglineLead && (
              <>
                {taglineLead}
                <br />
              </>
            )}
            {taglineTail}
          </p>

          {site.venue.full && (
            <p className="mt-3 inline-flex items-center gap-2 text-white/70">
              <MapPin className="size-4 shrink-0 text-ball-red" aria-hidden />
              <span className="text-sm">{site.venue.full}</span>
            </p>
          )}

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <RollButton href="/register" variant="red">
              {open ? "Register Now" : "View Teams"}
            </RollButton>
            <RollButton href="/#format" variant="outline-dark">
              Explore the League
            </RollButton>
            {open && nextDate && <CountdownChip target={nextDate.iso} label="Closes in" />}
          </div>

          {heroSocials.length > 0 && (
            <div className="mt-8 flex gap-2.5">
              {heroSocials.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="grid size-10 place-items-center rounded-full border border-white/25 text-white transition-colors hover:border-ball-red hover:text-ball-red"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ========================= MARQUEE ========================= */}
      <section className="border-y border-white/10 bg-navy-950 py-5">
        <Marquee durationSeconds={38}>
          {[
            "PLAY HARD",
            "NETWORK HARDER",
            "ONE AUCTION",
            `${teamCount} TEAMS`,
            "WHERE CORPORATE CRICKET BEGINS",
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
            <Eyebrow variant="script" className="text-gold-400">Where Work Meets the Game</Eyebrow>
            <h2 className="editorial-heading max-w-4xl text-3xl text-white sm:text-4xl">
              {site.shortName} brings working professionals together through a shared
              love of cricket. Across companies, roles and playing styles, players
              compete, connect and build a league community.
            </h2>
            {leagueConfig.handbookUrl && (
              <div className="flex flex-col gap-2">
                <p className="max-w-xl text-white/70">
                  From the tournament format and playing rules to fees and the
                  player auction, everything you need to know is in the official
                  {" "}{site.shortName} handbook.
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
              {site.tagline}
            </span>
            {registeredCount >= 50 && (
              <AvatarStack count={registeredCount} label="players in the pool" />
            )}
            <span className="eyebrow text-white/60">{site.season} · 2027</span>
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
                    chips: ["Join the League", ageRuleChip(settings), "Share CricHeroes"],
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

      {/* ===== TEAMS — hidden until real franchises are stored (flip to show) ===== */}
      {false && (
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
      )}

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

      {/* ================= GALLERY (ground + stars at the venue) ================= */}
      {photos.length > 0 && (
        <section id="gallery" className="scroll-mt-24 bg-cream-100">
          <div className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
            <Reveal className="mb-10 flex flex-col gap-3">
              <Eyebrow variant="script" className="text-gold-600">
                {site.venue.name}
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

      {/* ===== FINAL CTA — hidden until we have sponsors (flip to show) ===== */}
      {false && (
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
      )}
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
