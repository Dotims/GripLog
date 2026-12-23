// Accent: the primary action and the one current thing. Green: a done set. Gold: a personal record.
// Blue: the streak freeze. Error: destructive actions and validation. Everything else is grey.
export const Colors = {
  background: "#0A0A0B",
  surface: "#141416",
  surfaceRaised: "#1C1C1F",
  surfaceAlt: "#26262A",
  surfacePressed: "#303036",
  hairline: "rgba(255, 255, 255, 0.09)",
  text: "#F4F4F6",
  muted: "#9B9BA4",
  /** Strokes, dividers and disabled glyphs. Too dim for text. */
  faint: "#5E5E66",
  accent: "#FF4757",
  accentPressed: "#E23E4D",
  /** Text and icons on an accent fill. */
  accentInk: "#0A0A0B",
  success: "#32D17A",
  /** Opaque, so a set row can animate to it from the background. */
  successRow: "#14261D",
  gold: "#F5C451",
  freeze: "#60A5FA",
  error: "#FF5A4F",
  overlay: "rgba(0, 0, 0, 0.6)",
  chartIdle: "#34343A",
  /** Behind exercise animations, which have a white background. */
  media: "#FFFFFF",
  /** Laid over the panel and its picture to soften the white. */
  mediaShade: "rgba(10, 10, 11, 0.08)",
  /** The glyph on the panel when an exercise has no picture. */
  mediaInk: "#6E6E77",
} as const;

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
