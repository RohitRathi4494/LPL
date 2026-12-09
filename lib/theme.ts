/**
 * Crimson Royal — single source of truth for colours in JavaScript / 3D land.
 *
 * These MUST stay in sync with the CSS custom properties in `app/globals.css`
 * (and the landing page's inline `:root` in `public/landing/index.html`). CSS is
 * the source of truth for the DOM; this file mirrors the same values so Three.js
 * scenes, canvas effects, confetti, and any inline JS colour never drift from
 * the stylesheet.
 *
 * Red dominates, gold accents, navy supports.
 */
export const theme = {
  // Reds — dominant
  red900: "#3D060C", // deepest — footer / overlays
  red800: "#5C0A12", // main page background
  red700: "#7A0D18", // alternate section background
  red600: "#9E0F1F", // cards, panels, surfaces
  red500: "#D7192D", // brand red — highlights, active, icons, borders
  red400: "#E8414F", // hover state of brand red
  red100: "#FFF1F2", // light tint for light sections / forms

  // Gold — accent
  gold500: "#F5B800", // primary CTA, key numbers, badges
  gold400: "#FFD76A", // hover / shine
  gold700: "#C8901A", // gold borders, gold on light backgrounds
  goldInk: "#3A2600", // text on gold buttons

  // Navy — support
  navy900: "#0B1F4B", // navbar / stats strip / secondary buttons
  navy700: "#14306E", // navy hover

  // Neutrals
  white: "#FFFFFF",
  textOnRed: "#FFFFFF",
  textMutedOnRed: "#F0B9BF",
  textDark: "#1A1A2E", // body text on light sections

  // 3D lighting (Step 4)
  keyLight: "#FFD9A0", // warm key light
  rimLight: "#D7192D", // crimson rim light
  ball: "#C8102E", // match ball (slight clearcoat)
} as const;

/** `0x`-prefixed numeric colours for Three.js (new THREE.Color(hex)). */
export const theme3d = {
  red900: 0x3d060c,
  red800: 0x5c0a12,
  red600: 0x9e0f1f,
  red500: 0xd7192d,
  gold500: 0xf5b800,
  gold400: 0xffd76a,
  gold700: 0xc8901a,
  navy900: 0x0b1f4b,
  keyLight: 0xffd9a0,
  rimLight: 0xd7192d,
  ball: 0xc8102e,
  white: 0xffffff,
} as const;

export type Theme = typeof theme;
