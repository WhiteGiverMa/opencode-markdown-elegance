import { copyFile, mkdir } from "node:fs/promises"
import { resolve } from "node:path"
import { gui } from "@opencode/plugin/gui/vite"
import { build } from "vite"
import { defaultPrefs } from "../src/shared/prefs"
import { renderStyles } from "../src/shared/styles"

const root = resolve(import.meta.dir, "..")

export async function buildAll(out = root) {
  const dist = resolve(out, "dist")
  const extension = resolve(out, "extension", "dist")
  await Promise.all([mkdir(dist, { recursive: true }), mkdir(extension, { recursive: true })])

  await build({
    root,
    configFile: false,
    logLevel: "warn",
    plugins: gui({ entry: resolve(root, "src/gui.tsx"), outFile: resolve(dist, "gui-experimental.cjs") }),
  })

  const server = await Bun.build({
    entrypoints: [resolve(root, "src/server.ts")],
    outdir: dist,
    target: "node",
    external: ["@opencode/plugin"],
  })
  if (!server.success) throw new AggregateError(server.logs, "Server build failed")

  const browser = await Bun.build({
    entrypoints: [resolve(root, "extension/src/content.ts"), resolve(root, "extension/src/popup.ts")],
    outdir: extension,
    target: "browser",
    format: "iife",
    splitting: false,
    minify: true,
  })
  if (!browser.success) throw new AggregateError(browser.logs, "Extension build failed")

  const css = renderStyles(defaultPrefs)
  if (!css) throw new Error("Default preferences must produce CSS")
  await Promise.all([
    ...["manifest.json", "popup.html", "popup.css"].map((name) => copyFile(resolve(root, "extension", name), resolve(extension, name))),
    Bun.write(resolve(dist, "opencode-markdown-elegance.user.css"), `/* OpenCode Markdown Elegance — default preferences */\n${css}\n`),
  ])
}

if (import.meta.main) {
  await buildAll()
  console.log("built: dist/gui-experimental.cjs, dist/server.js, dist/opencode-markdown-elegance.user.css, extension/dist/")
}
