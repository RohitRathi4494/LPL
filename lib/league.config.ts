/**
 * ============================================================================
 * SINGLE SOURCE OF TRUTH FOR BRAND FACTS — LiveSport Premier League (LPL)
 * ============================================================================
 *
 * Every hard brand fact (names, season label, tagline, production URL,
 * registration-code prefix, contact email, and logo/asset paths) lives HERE so
 * the rest of the codebase never hard-codes them. `lib/site.ts` re-exports from
 * this file, so existing `import { site } from "@/lib/site"` call sites keep
 * working unchanged.
 *
 * IMPORTANT: League *numbers* (franchise count, purse, squad min/max,
 * categories, fees, dates) are NOT here — those live in the `league_settings`
 * DB table and are admin-editable (the "nothing hardcoded" rule, CLAUDE.md §2).
 *
 * This file carries only static *brand copy* and *asset paths*, so it is safe
 * to import from both Server and Client Components.
 *
 * Values wrapped in [brackets] / marked TODO are placeholders to replace once
 * the real LPL details (domain, venue, phone numbers, socials) are confirmed.
 * ----------------------------------------------------------------------------
 */

export type LeagueVenue = {
  name: string;
  area: string;
  city: string;
  /** Pre-composed single-line address for footers / emails / schema.org. */
  full: string;
};

export type LeagueLogos = {
  /** Primary crest/logo — site header, register page, big screen, structured data. */
  main: string;
  /** Logo embedded (inline CID) in transactional emails. */
  email: string;
  /** Background artwork for the auction big screen (`/auction/display`). */
  bigScreenBackground: string;
  /** Background artwork for the pools creation screen (`/pools`). */
  poolsBackground: string;
  /** Hero / Open-Graph share image. */
  hero: string;
  /** Home-page "the ground" photo. */
  ground: string;
};

/** A founder shown in the "Founders" section (photo, name, role, message). */
export type LeagueFounder = {
  /** Founder's full name. */
  name: string;
  /** Designation / title, e.g. "Co-Founder & Commissioner". */
  role: string;
  /** Optional cricketing credentials, shown as a short list above the message. */
  highlights?: string[];
  /** Short first-person message / note from the founder. */
  message: string;
  /**
   * Public path to the founder's portrait (e.g. "/founders/name.jpg"). Place
   * files in `public/founders/`. Leave "" to render an initials monogram.
   */
  photo: string;
};

export type LeagueConfig = {
  /** Full league name, e.g. "LiveSport Premier League". */
  name: string;
  /** Short name / acronym, e.g. "LPL". */
  shortName: string;
  /** Season label, e.g. "Season 1". */
  season: string;
  /** One-line tagline shown in hero + metadata. */
  tagline: string;
  /**
   * 2–3 sentence statement of the league's purpose / vision, shown atop the
   * Founders section. Empty = the section's intro paragraph is hidden.
   */
  vision: string;
  /** League founders. Empty array hides the entire Founders section. */
  founders: LeagueFounder[];
  venue: LeagueVenue;
  /**
   * Canonical production domain (no trailing slash). SEO surfaces (sitemap,
   * robots, canonical/OG tags) always emit this host — never the anonymous
   * *.vercel.app URL. Must match the Vercel Production domain.
   */
  prodSiteUrl: string;
  /** Prefix for generated player registration codes, e.g. "LPL1" → "LPL1-7Q3K9M". */
  registrationCodePrefix: string;
  /**
   * Public contact / sponsor-enquiry email shown in structured data, llms.txt,
   * agents.json, etc. The *recipient* of enquiry emails is set separately via
   * the SPONSOR_ENQUIRY_TO env var (see sponsors/actions.ts).
   */
  contactEmail: string;
  /** Named contacts shown in the footer (person + email + phone). */
  contacts: { name: string; email: string; phone: string }[];
  /** Operating entity / parent organisation name (schema.org publisher). */
  operator: string;
  logos: LeagueLogos;
  /** Social profile URLs. Empty string = hidden in the UI. */
  socials: { instagram: string; linkedin: string; whatsapp: string };
  /** Public contact phone (display + tel:). Empty = hidden. */
  contactPhone: string;
  /** Support WhatsApp link (wa.me/…). Empty = hidden. */
  supportWhatsApp: string;
  /** Short venue coordinates line for the hero (e.g. "28.42° N, 77.10° E"). */
  venueCoordinates: string;
  /** Participating company / industry names for the "about" chips. Empty = hidden. */
  companies: string[];
  /**
   * Public link to the official league handbook (e.g. a Google Drive view URL).
   * Opened in a new tab from the home-page "about" section. Empty = hidden.
   */
  handbookUrl: string;
};

export const leagueConfig: LeagueConfig = {
  name: "LiveSport Premier League",
  shortName: "LPL",
  season: "Season 1",
  tagline: "One League. One Community. A Legacy in the Making.",
  vision:
    "The LiveSport Premier League was founded on a simple idea: bring the " +
    "excitement, structure and spectacle of professional cricket to working " +
    "professionals. With a live player auction, company-backed franchises, " +
    "DRS, third-umpire reviews, live streaming and a strong focus on fair play, " +
    "LPL creates a place for corporate cricketers to compete, connect and build " +
    "a lasting cricket community — one season at a time.",
  // TODO: refine roles/messages and add portraits for the founders below. Drop
  // portrait files into `public/founders/` and set each `photo` path (leave ""
  // to render an initials monogram). An empty array hides the whole section.
  founders: [
    {
      name: "Mayank Raghav",
      role: "Co-Founder & Commissioner, LPL",
      highlights: [
        "Ex U-23 Delhi State Player",
        "Ex First Class Syed Mushtaq Ali Player",
        "Minor League Cricket (USA) Player",
        "Professional Coach",
        "Founder – Livesport Events",
      ],
      message:
        "Our vision for LPL is to create a competitive yet enjoyable platform " +
        "where every team can build connections, create memories and be part of " +
        "a growing sporting legacy.\n\n" +
        "I look forward to an exciting first season — professionally run, " +
        "broadcast live, and remembered by everyone who takes part.",
      photo: "/founders/mayank.jpg",
    },
    {
      name: "Rajiv Bose",
      role: "Co-Founder, LPL",
      highlights: [
        "Ex U-19 DDCA State Player",
        "Ex Syed Mushtaq Ali Trophy Probable",
        "National Champion, SGFI (U-14, U-16 & U-19)",
        "Personal Cricket Coach & Mentor",
      ],
      message:
        "For me, the LiveSport Premier League is much more than a cricket " +
        "tournament. It is an opportunity to bring professionals, entrepreneurs " +
        "and corporate leaders together through the spirit of sport — creating " +
        "meaningful connections, lasting friendships and a shared sense of " +
        "achievement.\n\n" +
        "I look forward to welcoming every franchise and player to LPL Season 1, " +
        "and to building a league that grows stronger with every season.",
      photo: "/founders/rajiv.jpg",
    },
  ],
  // TODO: confirm the real match venue once announced. Values are also stored in
  // `league_settings.ground_name` and override this at runtime where used.
  venue: {
    name: "The Arena",
    area: "",
    city: "",
    full: "The Arena",
  },
  // Canonical production domain (www; apex redirects to www). Keep in sync with
  // the Vercel Production primary domain + the NEXT_PUBLIC_SITE_URL env var.
  prodSiteUrl: "https://www.livesportpremierleague.in",
  registrationCodePrefix: "LPL1",
  contactEmail: "livesportpremierleague@gmail.com",
  contacts: [
    { name: "Rajiv Bose", email: "", phone: "+91 99112 30365" },
    { name: "Mayank Raghav", email: "", phone: "+91 99902 45804" },
  ],
  operator: "LiveSport Premier League",
  logos: {
    main: "/brand/lpl-logo.png",
    // Email clients render transparent PNGs on a white shell fine; the crest's
    // navy shield reads well against the email's light background.
    email: "/brand/lpl-logo.png",
    bigScreenBackground: "/auction-bg.png",
    poolsBackground: "/pool-bg.png",
    hero: "/hero-sky.jpg",
    ground: "/ground.png",
  },
  // TODO: fill these in. Empty strings/arrays are hidden in the UI.
  socials: { instagram: "", linkedin: "", whatsapp: "" },
  contactPhone: "+91 93191 20505",
  supportWhatsApp: "",
  // TODO: real venue coordinates once the ground is confirmed.
  venueCoordinates: "",
  companies: [],
  // TODO: link the official LPL handbook once published. Empty = hidden.
  handbookUrl: "",
};

export default leagueConfig;
