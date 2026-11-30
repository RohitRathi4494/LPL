/**
 * ============================================================================
 * SINGLE SOURCE OF TRUTH FOR BRAND FACTS — BallPark Corporate Cricket League
 * ============================================================================
 *
 * Every hard brand fact (names, season label, tagline, venue, production URL,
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
 * the real BallPark details are confirmed.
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
  /** Short first-person message / note from the founder. */
  message: string;
  /**
   * Public path to the founder's portrait (e.g. "/founders/name.jpg"). Place
   * files in `public/founders/`. Leave "" to render an initials monogram.
   */
  photo: string;
};

export type LeagueConfig = {
  /** Full league name, e.g. "BallPark Corporate Cricket League". */
  name: string;
  /** Short name / acronym, e.g. "BCCL". */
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
  /** Prefix for generated player registration codes, e.g. "BCCL1" → "BCCL1-7Q3K9M". */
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
  name: "BallPark Corporate Cricket League",
  shortName: "BPCCL",
  season: "Season 1",
  tagline: "One League. One Community. A Legacy in the Making.",
  vision:
    "BallPark Corporate Cricket League was founded on a simple idea: bring the " +
    "excitement and structure of professional cricket to working professionals. " +
    "With a team auction, company-backed franchises and a strong focus on fair " +
    "play, BPCCL creates a place for colleagues to compete, connect and build a " +
    "lasting cricket community — one season at a time.",
  // TODO: replace placeholders with the real founders, roles, messages and
  // portraits. Drop portrait files into `public/founders/`. Empty array hides
  // the Founders section entirely.
  founders: [
    {
      name: "Ashish Kapur",
      role: "Co-conceptualizer, BPCCL\nDirector, BallPark Sports India",
      message:
        "For me, the BallPark Corporate Cricket League is much more than a " +
        "cricket tournament. It is an opportunity to bring professionals, " +
        "entrepreneurs and corporate leaders together through the spirit of " +
        "sport, creating meaningful connections, lasting friendships and a " +
        "shared sense of achievement.\n\n" +
        "I look forward to welcoming all the teams to The BallPark and to " +
        "building a league that grows stronger with every season.",
      photo: "/founders/aashish-kapur.webp",
    },
    {
      name: "Ayush Soni",
      role: "Co-conceptualizer, BPCCL",
      message:
        "Our vision for BPCCL is to create a competitive yet enjoyable platform " +
        "where every team can build connections, create memories and be part of " +
        "a growing sporting legacy.\n\n" +
        "I look forward to an exciting first season and to making BPCCL a league " +
        "that everyone is proud to be part of.",
      photo: "/founders/ayush-soni.webp",
    },
  ],
  venue: {
    name: "The BallPark",
    area: "",
    city: "",
    full: "The BallPark",
  },
  // Canonical production domain — www is canonical; the apex (bpccl.in) 301s to
  // it. Keep in sync with the Vercel Production domain + NEXT_PUBLIC_SITE_URL.
  prodSiteUrl: "https://www.bpccl.in",
  registrationCodePrefix: "BPCCL1",
  contactEmail: "ashish@bpccl.in",
  contacts: [
    { name: "Ashish Kapur", email: "ashish@bpccl.in", phone: "8800553510" },
    { name: "Ayush Soni", email: "ayush@bpccl.in", phone: "9810595262" },
  ],
  operator: "BallPark Corporate Cricket League",
  logos: {
    main: "/brand/bpccl-logo.png",
    email: "/brand/bpccl-logo.png",
    bigScreenBackground: "/auction-bg.png",
    poolsBackground: "/pool-bg.png",
    hero: "/hero-sky.jpg",
    ground: "/ground.png",
  },
  // TODO: fill these in. Empty strings/arrays are hidden in the UI.
  socials: { instagram: "", linkedin: "", whatsapp: "" },
  contactPhone: "",
  supportWhatsApp: "",
  // TODO: real venue coordinates once the ground is confirmed.
  venueCoordinates: "",
  companies: [],
  handbookUrl:
    "https://drive.google.com/file/d/152hnx4UjldBS9jGKhBn483-zMeUkUnHU/view?usp=sharing",
};

export default leagueConfig;
