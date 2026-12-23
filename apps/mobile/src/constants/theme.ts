// Accent: the primary action and the one current thing. Green: a done set. Gold: a personal record.
// Blue: the streak freeze. Error: destructive actions and validation. Everything else is grey.
export const Colors = {
  background: "#0A0A0B",
  surface: "#141416",
  surfaceRaised: "#1C1C1F",
  surfaceAlt: "#26262A",
  hairline: "rgba(255, 255, 255, 0.09)",
  text: "#F4F4F6",
  muted: "#9B9BA4",
  /** Strokes, dividers and disabled glyphs. Too dim for text. */
  faint: "#5E5E66",
  accent: "#FF4757",
  accentPressed: "#E23E4D",
  accentSoft: "rgba(255, 71, 87, 0.14)",
  /** Text and icons on an accent fill. */
  accentInk: "#0A0A0B",
  success: "#32D17A",
  successSoft: "rgba(50, 209, 122, 0.12)",
  /** Opaque, so it can animate to and from the card surface. */
  successRow: "#182B22",
  gold: "#F5C451",
  goldSoft: "rgba(245, 196, 81, 0.14)",
  freeze: "#60A5FA",
  error: "#FF5A4F",
  overlay: "rgba(0, 0, 0, 0.6)",
  chartIdle: "#34343A",
  /** Behind exercise animations, which have a white background. */
  media: "#FFFFFF",
} as const;

export const SupersetColors = ["#60A5FA", "#34D3C0", "#F472B6", "#A3E635"] as const;

export function supersetColor(index: number): string {
  return SupersetColors[index % SupersetColors.length]!;
}

/** Onest in four weights, loaded in the root layout. */
export const Fonts = {
  regular: "Onest_400Regular",
  medium: "Onest_500Medium",
  semibold: "Onest_600SemiBold",
  bold: "Onest_700Bold",
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  /** Side margin of every screen. */
  gutter: 20,
  xl: 24,
  xxl: 32,
} as const;

/** sm: inputs and thumbnails. md: surfaces and buttons. lg: sheets and dialogs. */
export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

/** Digits keep their width, so timers do not jitter. */
export const tabular = { fontVariant: ["tabular-nums" as const] };
