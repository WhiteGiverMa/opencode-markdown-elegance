import { describe, expect, test } from "bun:test"
import { transform } from "lightningcss"
import { defaultPrefs, headingScales, ligatureScopes, normalizePrefs } from "../src/shared/prefs"
import { renderStyles } from "../src/shared/styles"

function parse(css: string) {
  return transform({ filename: "elegance.css", code: Buffer.from(css), targets: { chrome: 120 << 16 } })
}

describe("shared preferences", () => {
  test("defaults invalid values individually and discards unknown fields", () => {
    expect(normalizePrefs({ markdownElegance: false, headingScale: "huge", ligatures: "shell-only", codeFont: null, unused: true }))
      .toEqual({ ...defaultPrefs, markdownElegance: false, ligatures: "shell-only" })
    expect(normalizePrefs(null)).toEqual(defaultPrefs)
    expect(normalizePrefs({ codeFont: "字".repeat(200) }).codeFont).toHaveLength(128)
  })
})

describe("shared CSS", () => {
  for (const markdownElegance of [true, false]) {
    for (const headingScale of headingScales) {
      for (const ligatures of ligatureScopes) {
        test(`${markdownElegance ? "prose on" : "prose off"} / ${headingScale} / ${ligatures}`, () => {
          const prefs = { markdownElegance, headingScale, ligatures, codeFont: "" }
          for (const codeFont of ["", "Maple Mono NF CN"]) {
            const css = renderStyles({ ...prefs, codeFont })
            if (!markdownElegance && ligatures === "off") {
              expect(css).toBeUndefined()
              continue
            }

            expect(css).toBeDefined()
            if (!css) throw new Error("Missing CSS")
            expect(parse(css).warnings).toEqual([])
            expect(css.includes("line-height: 1.7")).toBe(markdownElegance)
            expect(css.includes("[data-slot=\"bash-pre\"]")).toBe(ligatures !== "off")
            expect(css.includes("--diffs-font-features")).toBe(ligatures === "shell-and-code")
            expect(css.includes('"Maple Mono NF CN"')).toBe(!!codeFont && ligatures !== "off")
            expect(css).not.toContain("--font-family-sans")
            if (markdownElegance) {
              expect(css).toContain(headingScale === "pi-flat" ? "font-size: 1.16em" : "font-size: 1.2em")
            }
          }
        })
      }
    }
  }

  test("keeps file paths, tool/reasoning boundaries, wrapped reply edges, and code measurement", () => {
    const css = renderStyles(defaultPrefs)
    expect(css).toContain('[data-inline-code-kind="path"]')
    expect(css).toContain(':not(:is([data-component="tool-output"], [data-component="reasoning-part"]) *)')
    expect(css).toContain('> [data-markdown-block]:last-child > :is(ul, ol):last-child > li:last-child')
    expect(css).toContain('[data-code-measure]')
    expect(css).toContain(':not([data-mermaid-pending="true"], [data-mermaid-ready="true"], [data-code-content])')
    expect(css?.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/white-space:|overflow-wrap:|!important|\bdisplay:/)
  })

  test.each([
    'evil"; } body { display: none; } /*',
    "Font\\\n\r\u0000\t, var(--bad)\u000c;@import url(https://example.invalid)",
    "</style><script>alert(1)</script>",
    "Family `名` 🫧 \uD800",
  ])("escapes a font as one CSS string: %j", (codeFont) => {
    const prefs = { ...defaultPrefs, codeFont, markdownElegance: false, ligatures: "shell-only" } as const
    const css = renderStyles(prefs)
    if (!css) throw new Error("Missing CSS")
    expect(parse(css).warnings).toEqual([])
    expect(css).toMatch(/font-family: "[^"\r\n]*", var\(--v2-font-family-code/)
    expect(css.match(/[{};]/g)).toEqual(["{", ";", ";", ";", "}"])
    expect(css).not.toMatch(/<|@import|url\(|display:\s*none/)
  })

  test("uses the native fonts when the override is blank", () => {
    expect(renderStyles({ ...defaultPrefs, codeFont: "  " })).not.toMatch(/font-family\s*:/)
    expect(renderStyles({ ...defaultPrefs, codeFont: "Cascadia Code", ligatures: "shell-only" }))
      .toContain('font-family: "Cascadia Code", var(--v2-font-family-code, var(--font-family-mono, monospace));')
  })
})
