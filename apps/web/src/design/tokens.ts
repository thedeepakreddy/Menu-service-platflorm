/**
 * Platform design tokens and the one default preset (Phase 3; D-040 O-3, O-9; Doc 01 §15;
 * customer UI redesign, D-052).
 *
 * Components use only these semantic roles (`bg-surface`, `text-ink-muted`, `border-line`, …),
 * never raw colours, so a later approved theme mechanism can swap the values in one place. There
 * is no tenant theme selection, storage or schema (O-3): this is the platform default only.
 *
 * `apps/web/src/app/globals.css` declares the same values in its `@theme` block; a test keeps the
 * two identical and checks every text/background pairing against WCAG 2.2 contrast minimums.
 *
 * The preset ("Noir", D-052): strict monochrome. Black, white and a few deliberate greys; the
 * interface itself carries no colour at all, so that food photography, once an approved media
 * capability exists, is the only colour on the page. Status and emphasis are carried by weight,
 * size, case and rules, never by hue.
 */
export const COLOR_TOKENS = {
  /** Page background. */
  surface: '#ffffff',
  /** Quiet bands (page header strip, section washes). */
  'surface-muted': '#f3f3f3',
  /** Recessed areas (modifier groups, selected chips). */
  'surface-sunken': '#e8e8e8',
  /** Primary text, headings and rules that carry meaning. */
  ink: '#000000',
  /** Secondary text (descriptions, prices). */
  'ink-muted': '#545454',
  /** Tertiary text (notes, rules of a modifier group); still ≥ 4.5:1 on every light surface. */
  'ink-subtle': '#5e5e5e',
  /** Hairline dividers (decorative only, never the sole boundary of a control). */
  line: '#e2e2e2',
  /** Boundaries of interactive controls (≥ 3:1 against every light surface, WCAG 1.4.11). */
  'line-strong': '#757575',
  /** Filled surfaces: primary buttons, the Home hero band. */
  inverse: '#000000',
  /** Hover / pressed state of a filled control. */
  'inverse-raised': '#262626',
  /** Text and icons on `inverse`. */
  'on-inverse': '#ffffff',
  /** Secondary text on `inverse`. */
  'on-inverse-muted': '#b8b8b8',
  /** Keyboard focus ring on light surfaces (≥ 3:1). */
  focus: '#000000',
  /** Keyboard focus ring inside `inverse` areas. */
  'focus-inverse': '#ffffff',
} as const;

export type ColorToken = keyof typeof COLOR_TOKENS;

/**
 * Required contrast for every foreground/background pairing the UI uses. Text: 4.5:1 (WCAG 1.4.3,
 * AA). Control boundaries and focus indicators: 3:1 (WCAG 1.4.11, 2.4.13).
 */
export const CONTRAST_REQUIREMENTS: readonly {
  fg: ColorToken;
  bg: ColorToken;
  min: number;
}[] = [
  ...(['surface', 'surface-muted', 'surface-sunken'] as const).flatMap((bg) => [
    { fg: 'ink' as const, bg, min: 7 },
    { fg: 'ink-muted' as const, bg, min: 4.5 },
    { fg: 'ink-subtle' as const, bg, min: 4.5 },
    { fg: 'line-strong' as const, bg, min: 3 },
    { fg: 'focus' as const, bg, min: 3 },
    { fg: 'inverse' as const, bg, min: 3 },
  ]),
  { fg: 'on-inverse', bg: 'inverse', min: 7 },
  { fg: 'on-inverse', bg: 'inverse-raised', min: 4.5 },
  { fg: 'on-inverse-muted', bg: 'inverse', min: 4.5 },
  { fg: 'focus-inverse', bg: 'inverse', min: 3 },
  // The focus ring is offset outside the element (`outline-offset` in globals.css), so it is drawn
  // on the surrounding surface: `focus` on light surfaces, `focus-inverse` inside `.on-inverse`
  // areas. A test keeps the offset in place.
];

/**
 * Font stack (redesign, D-052): Inter, self-hosted from this origin by `next/font/local`
 * (`--font-inter`, `src/fonts/`), then the system faces as a fallback. No third-party font host.
 */
export const FONT_SANS =
  'var(--font-inter), ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif';

/** Display type: the same family, used heavier and tighter. */
export const FONT_DISPLAY = FONT_SANS;

/** The one font file the platform ships, and its licence (OFL 1.1), both in `src/fonts/`. */
export const FONT_FILE = 'InterVariable-latin.woff2';
export const FONT_LICENSE = 'Inter-LICENSE.txt';

/** WCAG 2.x relative-luminance contrast ratio of two `#rrggbb` colours. */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const [r, g, bl] = channels.map((c) =>
      c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (bl ?? 0);
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}
