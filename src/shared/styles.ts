import { limitCodeFont, type HeadingScale, type Prefs } from "./prefs"

const markdown = '[data-component="markdown"]'
const prose = `:is([data-component="text-part"], [data-slot="session-compaction-summary"]) ${markdown}:not(:is([data-component="tool-output"], [data-component="reasoning-part"]) *)`
const headings = ":is(h1, h2, h3, h4, h5, h6)"
const afterHeading = `:is(${headings}, [data-markdown-block]:has(> ${headings}:last-child)) +`
const codeBlock = '[data-component="markdown-code"]'
const sectionBlock = `:is(p, ul, ol, blockquote, [data-component]):not(${codeBlock})`
const fence = `${codeBlock}:not([data-mermaid-pending="true"], [data-mermaid-ready="true"], [data-code-content])`
const pathCode = '[data-inline-code-kind="path"]'
const inlineCode = ':not(pre) > code'
const shell = '[data-component="bash-output"][data-variant="shell"] [data-slot="bash-pre"] code'
const diff = '[data-component="file"][data-mode="diff"] diffs-container'
const fontFeatures = '"calt" 1, "liga" 1'

function proseStyles(scale: HeadingScale): string {
  const balanced = scale === "balanced"

  // Intentionally unlayered: OpenCode's session styles are in @layer components.
  return `${prose} {
  line-height: 1.7;

  ${headings} {
    font-weight: 600;
    line-height: 1.35;
    letter-spacing: 0;
    margin: ${balanced ? "16px 0 6px" : "12px 0 5px"};
  }
  h1 { font-size: ${balanced ? "1.2em" : "1.16em"}; color: var(--v2-text-text-base); }
  h2 { font-size: ${balanced ? "1.1em" : "1.08em"}; color: var(--v2-text-text-base); }
  h3 {
    font-size: ${balanced ? "1.02em" : "0.98em"};
    color: color-mix(in srgb, var(--v2-text-text-base) 88%, var(--v2-text-text-muted));
  }
  :is(h4, h5, h6) { font-size: 1em; color: var(--v2-text-text-muted); }

  p { margin: 0 0 8px; }
  /* A direct paragraph is the last child of its own display:contents wrapper, not necessarily of the reply. */
  p:last-child:not([data-markdown-block] > p) { margin-bottom: 0; }
  li > p:first-child { margin: 0; }
  li > p + p { margin-top: 4px; }

  :is(strong, b) {
    font-weight: 650;
    color: color-mix(in srgb, var(--v2-text-text-base) 90%, var(--v2-text-text-accent));
  }
  :is(em, i) { color: color-mix(in srgb, var(--v2-text-text-base) 45%, var(--v2-text-text-muted)); }

  :is(ul, ol) { padding-inline-start: 22px; margin: 5px 0 8px; }
  li { margin: 3px 0; padding-inline-start: 2px; }
  li > :is(ul, ol) { margin: 3px 0; padding-inline-start: 18px; }
  li::marker {
    color: color-mix(in srgb, var(--v2-text-text-accent) 68%, var(--v2-text-text-muted));
    font-weight: 600;
  }

  a:not(.markdown-session-link) {
    color: var(--v2-text-text-accent);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
    text-decoration-color: color-mix(in srgb, var(--v2-text-text-accent) 42%, transparent);
  }
  a:not(.markdown-session-link):hover {
    color: var(--v2-text-text-accent-hover, var(--v2-text-text-accent));
    text-decoration-color: currentColor;
  }

  ${inlineCode}:not(a code) {
    font-size: 0.91em;
    font-weight: 440;
    padding: 1px 5px;
    border-radius: 5px;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--v2-border-border-base) 72%, transparent);
  }
  ${inlineCode}:not(${pathCode}):not(a code) {
    background: color-mix(in srgb, var(--v2-text-text-base) 4.5%, transparent);
  }
  ${inlineCode}${pathCode}:not(a code) {
    /* Same dimensions as ordinary code when an async path check succeeds; native link color and hover stay intact. */
    background-color: transparent;
  }
  :is(h1, h2, h3, h4, h5, h6, strong, b) code:not(pre > code) { font-weight: inherit; }

  /* Keep the native toolbar, wrapping and [data-code-measure] rules. Measure with the same font and padding. */
  ${fence} > pre {
    margin: var(--o3p-elegance-fence-top, 8px) 0 var(--o3p-elegance-fence-bottom, 12px);
    padding: 11px 13px;
    font-size: 12.5px;
    line-height: 1.62;
    border-radius: 7px;
    border: 1px solid var(--v2-border-border-muted);
    box-shadow: 0 1px 0 color-mix(in srgb, var(--v2-border-border-base) 40%, transparent);
  }

  blockquote {
    margin: 6px 0;
    padding: 6px 12px;
    border-inline-start: 2.5px solid color-mix(in srgb, var(--v2-border-border-strong) 65%, var(--v2-text-text-muted));
    border-start-end-radius: 6px;
    border-end-end-radius: 6px;
    background: color-mix(in srgb, var(--v2-text-text-base) 3%, transparent);
    color: var(--v2-text-text-muted);
  }
  hr {
    border: 0;
    height: 1px;
    margin: 14px 0;
    background: linear-gradient(90deg, transparent, var(--v2-border-border-base), transparent);
  }

  [data-component="markdown-table"] {
    margin: 8px 0 12px;
    padding: 0;
    max-inline-size: 100%;
    border-radius: 7px;
    border: 1px solid var(--v2-border-border-muted);
    box-shadow: none;
    background: var(--v2-background-bg-base);
    overflow-x: auto;

    tbody { box-shadow: none; border-radius: 0; background: transparent; }
    th {
      padding: 6px 10px;
      background: var(--v2-background-bg-layer-01);
      border-bottom: 1px solid var(--v2-border-border-muted);
      font-weight: 600;
      color: color-mix(in srgb, var(--v2-text-text-base) 88%, var(--v2-text-text-muted));
    }
    td { padding: 6px 10px; border-radius: 0; }
    tbody tr:nth-child(even) td { background: color-mix(in srgb, var(--v2-text-text-base) 2.2%, transparent); }
  }

  > :first-child,
  > [data-markdown-block]:first-child > :first-child,
  ${afterHeading} ${sectionBlock},
  ${afterHeading} [data-markdown-block] > ${sectionBlock}:first-child {
    margin-top: 0;
  }
  > ${fence}:first-child,
  > [data-markdown-block]:first-child > ${fence}:first-child,
  ${afterHeading} ${fence},
  ${afterHeading} [data-markdown-block] > ${fence}:first-child {
    --o3p-elegance-fence-top: 0px;
  }
  ${headings} + ${codeBlock} > [data-slot="markdown-code-content"] {
    margin-top: 0;
  }

  > :last-child,
  > :is(ul, ol):last-child > li:last-child,
  > [data-markdown-block]:last-child > :last-child,
  > [data-markdown-block]:last-child > :is(ul, ol):last-child > li:last-child {
    margin-bottom: 0;
  }
  > ${fence}:last-child,
  > [data-markdown-block]:last-child > ${fence}:last-child {
    --o3p-elegance-fence-bottom: 0px;
  }
}

:root[data-color-scheme="dark"] ${prose} {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

@media (prefers-reduced-motion: no-preference) {
  :root:not([data-motion="reduce"]) ${prose} a:not(.markdown-session-link) {
    transition: text-decoration-color 0.15s ease, color 0.15s ease;
  }
}`
}

// Quote a single local family name, not a CSS font stack. Escape syntax and control characters as CSS code points.
function fontFamily(value: string): string | undefined {
  const name = limitCodeFont(value).trim()
  if (!name) return undefined
  return `"${name.replace(/[^ \p{L}\p{M}\p{N}_-]/gu, (char) => `\\${(char.codePointAt(0) ?? 0xfffd).toString(16)} `)}"`
}

function ligatureRule(selectors: string, font: string | undefined, fallback: string): string {
  return `${selectors} {
  font-variant-ligatures: contextual common-ligatures;
  font-feature-settings: ${fontFeatures};${font ? `\n  font-family: ${font}, ${fallback};` : ""}
}`
}

export function renderStyles(prefs: Prefs): string | undefined {
  const rules: string[] = []
  if (prefs.markdownElegance) rules.push(proseStyles(prefs.headingScale))
  if (prefs.ligatures === "off") return rules.length ? rules.join("\n\n") : undefined

  const font = fontFamily(prefs.codeFont)
  const mono = "var(--font-family-mono, monospace)"
  rules.push(ligatureRule(shell, font, `var(--v2-font-family-code, ${mono})`))

  if (prefs.ligatures === "shell-and-code") {
    rules.push(ligatureRule(`${prose} ${fence} > pre > code,\n${prose} ${inlineCode}`, font, mono))
    // Pierre consumes these inherited variables inside the shadow root. Set them on its host, below OpenCode's inline defaults.
    rules.push(`${diff} {
  font-variant-ligatures: contextual common-ligatures;
  --diffs-font-features: ${fontFeatures};${font ? `\n  --diffs-font-family: ${font}, ${mono};` : ""}
}`)
  }

  return rules.join("\n\n")
}
