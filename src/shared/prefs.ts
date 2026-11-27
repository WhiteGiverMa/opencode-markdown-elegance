export const headingScales = ["pi-flat", "balanced"] as const
export const ligatureScopes = ["shell-and-code", "shell-only", "off"] as const
export const maxCodeFontLength = 128

export type HeadingScale = (typeof headingScales)[number]
export type Ligatures = (typeof ligatureScopes)[number]

export interface Prefs {
  readonly markdownElegance: boolean
  readonly headingScale: HeadingScale
  readonly ligatures: Ligatures
  readonly codeFont: string
}

export const defaultPrefs = {
  markdownElegance: true,
  headingScale: "pi-flat",
  ligatures: "shell-and-code",
  codeFont: "",
} as const satisfies Prefs

export function isHeadingScale(value: unknown): value is HeadingScale {
  return headingScales.some((item) => item === value)
}

export function isLigatures(value: unknown): value is Ligatures {
  return ligatureScopes.some((item) => item === value)
}

export function limitCodeFont(value: string): string {
  return value.slice(0, maxCodeFontLength)
}

export function normalizePrefs(value: unknown): Prefs {
  if (typeof value !== "object" || value === null) return { ...defaultPrefs }

  return {
    markdownElegance: "markdownElegance" in value && typeof value.markdownElegance === "boolean"
      ? value.markdownElegance
      : defaultPrefs.markdownElegance,
    headingScale: "headingScale" in value && isHeadingScale(value.headingScale)
      ? value.headingScale
      : defaultPrefs.headingScale,
    ligatures: "ligatures" in value && isLigatures(value.ligatures) ? value.ligatures : defaultPrefs.ligatures,
    codeFont: "codeFont" in value && typeof value.codeFont === "string" ? limitCodeFont(value.codeFont) : defaultPrefs.codeFont,
  }
}
