export const Colors = {
  // Brand Anchors (Deep Forest / Emerald Green)
  primary: "#002018",
  primaryContainer: "#00372c",
  onPrimary: "#ffffff",
  onPrimaryContainer: "#71a192",
  primaryFixed: "#bbeddc",
  primaryFixedDim: "#9fd1c1",
  onPrimaryFixed: "#002019",
  onPrimaryFixedVariant: "#1f4f43",
  inversePrimary: "#9fd1c1",

  // Secondary Accents (Warm Amber / Gold)
  secondary: "#855400",
  secondaryContainer: "#fcaa33",
  onSecondary: "#ffffff",
  onSecondaryContainer: "#6b4200",
  secondaryFixed: "#ffddb7",
  secondaryFixedDim: "#ffb95d",
  onSecondaryFixed: "#2a1700",
  onSecondaryFixedVariant: "#653e00",

  // Tertiary (Deep Bronze / Espresso)
  tertiary: "#291700",
  tertiaryContainer: "#462a00",
  onTertiary: "#ffffff",
  onTertiaryContainer: "#c78c3b",
  tertiaryFixed: "#ffddb7",
  tertiaryFixedDim: "#fcba64",
  onTertiaryFixed: "#2a1700",
  onTertiaryFixedVariant: "#653e00",

  // Surfaces & Backgrounds (Warm Off-Whites & Neutrals)
  surface: "#f9f9f7",
  surfaceBright: "#f9f9f7",
  surfaceDim: "#dadad8",
  surfaceCream: "#f9f9f7",
  surfaceTint: "#38675a",
  surfaceContainerLowest: "#ffffff",
  surfaceContainerLow: "#f4f4f2",
  surfaceContainer: "#eeeeec",
  surfaceContainerHigh: "#e8e8e6",
  surfaceContainerHighest: "#e2e3e1",
  surfaceVariant: "#e2e3e1",
  inverseSurface: "#2f3130",
  inverseOnSurface: "#f1f1ef",

  // Text & Outlines
  onSurface: "#1a1c1b",
  onSurfaceVariant: "#404945",
  background: "#f9f9f7",
  onBackground: "#1a1c1b",
  outline: "#707975",
  outlineVariant: "#c0c8c4",

  // Semantic
  success: "#2a6959",
  error: "#ba1a1a",
  errorContainer: "#ffdad6",
  onError: "#ffffff",
  onErrorContainer: "#93000a",

  // Overlays
  jaliTexture: "rgba(0, 55, 44, 0.05)",
  shadowAmbient: "rgba(0, 32, 24, 0.06)",
} as const;

export const Shadows = {
  subtleCard: {
    shadowColor: "#002018",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  innerCard: {
    shadowColor: "#002018",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2,
  },
  elevatedCard: {
    shadowColor: "#002018",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  primaryButton: {
    shadowColor: "#002018",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  floatingCta: {
    shadowColor: "#002018",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  bottomNav: {
    shadowColor: "#002018",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 8,
  },
  stickyFooter: {
    shadowColor: "#002018",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
  modalSheet: {
    shadowColor: "#002018",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 12,
  },
  secondaryCta: {
    shadowColor: "#855400",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  radarGlow: {
    shadowColor: "#bbeddc",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
} as const;

