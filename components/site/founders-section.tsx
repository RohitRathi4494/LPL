import Image from "next/image";
import { Quote } from "lucide-react";
import { Reveal } from "@/components/site/reveal";
import { Eyebrow, BallGlyph } from "@/components/site/primitives";
import { leagueConfig, type LeagueFounder } from "@/lib/league.config";

/**
 * Founders section — redesigned for LPL. A dark navy field (distinct from the
 * lighter sections around it and from the old cream card grid), with large
 * editorial founder features: an indexed monogram with a red glow + gold ring,
 * a pull-quote message, and red/gold brand finishing.
 *
 * Content is driven entirely by `leagueConfig.vision` / `leagueConfig.founders`
 * (the single brand source of truth). Renders nothing when there are no
 * founders, so it's safe to leave the array empty until real data is in.
 */

/** Lay the feature rows out sensibly for 1–4 founders (static Tailwind classes). */
const gridByCount: Record<number, string> = {
  1: "mx-auto max-w-2xl",
  2: "md:grid-cols-2",
  3: "md:grid-cols-2 lg:grid-cols-3",
  4: "md:grid-cols-2 lg:grid-cols-4",
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function FounderFeature({ founder, index }: { founder: LeagueFounder; index: number }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl bg-navy-900 ring-1 ring-white/10 transition-all duration-300 hover:-translate-y-1.5 hover:ring-ball-red/40">
      {/* Tricolour top edge */}
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-ball-red via-gold-400 to-ball-red"
      />
      {/* Index watermark */}
      <span
        aria-hidden
        className="pointer-events-none absolute right-5 top-4 font-display text-6xl font-black leading-none text-white/[0.04]"
      >
        {String(index + 1).padStart(2, "0")}
      </span>

      <div className="flex flex-col gap-6 p-7 sm:p-9">
        {/* Portrait / monogram with a red glow + gold ring */}
        <div className="flex items-center gap-5">
          <div className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-navy-950 ring-1 ring-gold-400/40 shadow-[0_0_40px_-8px_rgba(214,40,57,0.55)]">
            {founder.photo ? (
              <Image
                src={founder.photo}
                alt={`${founder.name} — ${founder.role}`}
                fill
                sizes="6rem"
                className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
              />
            ) : (
              <>
                <BallGlyph className="absolute text-5xl text-ball-red/20" />
                <span className="display-wordmark text-3xl text-white">
                  {initials(founder.name)}
                </span>
              </>
            )}
          </div>
          <div className="flex flex-col">
            <span className="editorial-heading text-[1.8rem] leading-none text-gold-400">
              {founder.name}
            </span>
            <span className="mt-2 flex flex-col gap-0.5 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-ball-red">
              {founder.role.split("\n").map((line, i) => (
                <span key={i}>{line}</span>
              ))}
            </span>
          </div>
        </div>

        {founder.highlights && founder.highlights.length > 0 && (
          <ul className="flex flex-col gap-1.5 text-sm font-semibold text-white/85">
            {founder.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2.5">
                <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-ball-red" />
                {h}
              </li>
            ))}
          </ul>
        )}

        {/* Pull-quote message */}
        <div className="relative">
          <Quote
            aria-hidden
            className="absolute -left-1 -top-2 size-7 text-ball-red/30"
            strokeWidth={2.5}
          />
          <div className="flex flex-col gap-3 pl-7 text-[15px] leading-relaxed text-white/70">
            {founder.message.split(/\n\n+/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

export function FoundersSection() {
  const { vision, founders } = leagueConfig;
  if (founders.length === 0) return null;

  const grid = gridByCount[founders.length] ?? "md:grid-cols-2 lg:grid-cols-3";

  return (
    <section
      id="founders"
      className="relative scroll-mt-24 overflow-hidden bg-gradient-to-b from-navy-950 via-navy-950 to-[#05101f] text-white"
    >
      {/* Red glow top-left, gold glow bottom-right — brand ambience */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-ball-red/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-[34rem] rounded-full bg-gold-400/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl px-5 py-16 sm:py-24">
        <Reveal className="flex max-w-3xl flex-col gap-5">
          <Eyebrow variant="script" className="text-ball-red">
            The people behind it
          </Eyebrow>
          <h2 className="editorial-heading text-4xl sm:text-5xl">
            Built by players,{" "}
            <span className="bg-gradient-to-r from-ball-red via-gold-400 to-ball-red bg-clip-text text-transparent">
              for players.
            </span>
          </h2>
          {vision && (
            <p className="text-lg leading-relaxed text-white/70">{vision}</p>
          )}
        </Reveal>

        <Reveal className="mt-10 flex items-center gap-3">
          <span className="h-px w-10 bg-ball-red" />
          <span className="eyebrow text-gold-400">The Founders</span>
        </Reveal>

        <Reveal className={`mt-8 grid grid-cols-1 gap-7 ${grid}`}>
          {founders.map((f, i) => (
            <FounderFeature key={f.name} founder={f} index={i} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}
