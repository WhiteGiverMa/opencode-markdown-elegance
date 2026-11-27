import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { Script } from "node:vm"
import { Schema } from "effect"
import * as sdk from "@opencode/plugin/gui"
import * as mainSdk from "@opencode/plugin/gui/main"
import packageJson from "../package.json"
import expectedManifest from "../extension/manifest.json"
import { buildAll } from "../scripts/build"
import type guiEntry from "../src/gui"
import { defaultPrefs, type Prefs } from "../src/shared/prefs"
import { renderStyles } from "../src/shared/styles"
import server from "../src/server"

let output: string | undefined
let cjs: string

beforeAll(async () => {
  const systemTemp = tmpdir()
  const temp = basename(systemTemp) === "opencode" ? systemTemp : join(systemTemp, "opencode")
  await mkdir(temp, { recursive: true })
  output = await mkdtemp(join(temp, "markdown-elegance-build-"))
  await buildAll(output)
  cjs = await Bun.file(join(output, "dist", "gui-experimental.cjs")).text()
}, 30_000)

afterAll(async () => {
  if (output) await rm(output, { recursive: true, force: true })
})

test("build emits the declared entrypoints, one GUI bundle, and the default stylesheet", async () => {
  if (!output) throw new Error("Missing build output")
  expect(packageJson.devDependencies["@opencode/plugin"]).toBe("2.4.2")
  expect(packageJson.exports["./gui-experimental"]).toBe("./dist/gui-experimental.cjs")
  expect((await readdir(join(output, "dist"))).sort()).toEqual([
    "gui-experimental.cjs", "opencode-markdown-elegance.user.css", "server.js",
  ])
  expect(await Bun.file(join(output, "dist", "server.js")).text()).toContain('from "@opencode/plugin"')
  expect(server.id).toBe("o3p.gui.markdown-elegance")
  expect(server.setup).toBeFunction()

  const css = await Bun.file(join(output, "dist", "opencode-markdown-elegance.user.css")).text()
  expect(renderStyles(defaultPrefs)).toBe(css.split("\n").slice(1).join("\n").trim())
})

test("extension emits a valid MV3 manifest, popup and self-contained classic scripts", async () => {
  if (!output) throw new Error("Missing build output")
  const dir = join(output, "extension", "dist")
  expect((await readdir(dir)).sort()).toEqual(["content.js", "manifest.json", "popup.css", "popup.html", "popup.js"])
  expect(await Bun.file(join(dir, "manifest.json")).json()).toEqual(expectedManifest)
  expect(expectedManifest.manifest_version).toBe(3)
  expect(expectedManifest.action.default_popup).toBe("popup.html")
  const popup = await Bun.file(join(dir, "popup.html")).text()
  expect(popup).toContain('src="popup.js"')
  expect(popup).toContain('href="popup.css"')
  for (const name of ["popup.js", "content.js"]) {
    const js = await Bun.file(join(dir, name)).text()
    expect(() => new Script(js)).not.toThrow()
    expect(js).not.toMatch(/\b(?:require|import)\s*\(/)
  }
})

const sdkModules = new Map<string, object>([
  ["effect", await import("effect")],
  ["@opencode/plugin/gui", sdk],
  ["solid-js/web", await import("solid-js/web")],
])

function windowRequire(name: string): object {
  const module = sdkModules.get(name)
  if (!module) throw new Error(`Unexpected GUI module: ${name}`)
  return module
}

function exportedGui(code: string): unknown {
  const exports: { default?: unknown } = {}
  new Function("require", "module", "exports", code)(windowRequire, { exports }, exports)
  return exports.default
}

test("the bundle uses only window/shared SDK externals and exports typed store, catalogs and setup", () => {
  const required = new Set([...cjs.matchAll(/require\(["']([^"']+)["']\)/g)].map((match) => match[1]))
  expect(required).toEqual(new Set(sdkModules.keys()))
  const plugin = exportedGui(cjs)
  expect(plugin).toMatchObject({
    stores: { prefs: { scope: "global", initial: defaultPrefs } },
    i18n: { en: { "page.title": "Markdown Elegance" }, zh: { "page.title": "Markdown 雅排" } },
    setup: expect.any(Function),
  })
  expect(plugin).not.toHaveProperty("id")
})

test("the built GUI registers reactive CSS, localized settings and working toggles", () => {
  // The preceding bundle test validates the export. Supply just the host surfaces this plugin uses.
  const plugin = exportedGui(cjs) as typeof guiEntry
  type Context = Parameters<NonNullable<typeof plugin.setup>>[0]
  let prefs: Prefs = defaultPrefs
  const contributions: unknown[] = []
  const tokens: string[] = []
  const ctx = {
    stores: {
      prefs: {
        get value() { return prefs },
        ready: () => true,
        set: (next: Prefs) => { prefs = next },
        update: (mutate: (draft: sdk.Mutable<Prefs>) => undefined) => {
          const draft = { ...prefs }
          mutate(draft)
          prefs = draft
        },
      },
    },
    t: (key: string) => plugin.i18n?.zh?.[key] ?? key,
    add: (token: sdk.Registry<unknown>, value: unknown) => {
      tokens.push(token.id)
      contributions.push(value)
    },
  } satisfies Pick<Context, "stores" | "t"> & { add: (token: sdk.Registry<unknown>, value: unknown) => void }
  plugin.setup?.(ctx as Context)
  expect(tokens).toEqual([sdk.Style.id, sdk.Command.id, sdk.Command.id, sdk.SettingsPage.id])

  const [style, markdownCommand, ligaturesCommand, page] = contributions as [
    () => string | undefined, () => sdk.Command, () => sdk.Command, sdk.SettingsPage,
  ]
  expect(style()).toBe(renderStyles(defaultPrefs))
  expect(page.id).toBe("markdown-elegance")
  expect(page.icon).toBe("appearance")
  expect(page.title).toBe("Markdown 雅排")
  expect(page.entries?.map((entry) => entry.id)).toEqual([
    "markdown-elegance", "restrained-markdown", "heading-scale", "code-ligatures", "code-font",
  ])
  expect(markdownCommand().id).toBe("toggle-markdown")
  markdownCommand().run()
  expect(style()).not.toContain("line-height: 1.7")
  expect(ligaturesCommand().id).toBe("toggle-shell-ligatures")
  ligaturesCommand().run()
  expect(style()).toBeUndefined()
  ligaturesCommand().run()
  expect(prefs.ligatures).toBe("shell-and-code")
  expect(style()).toContain("--diffs-font-features")
})

const localCheckout = resolve(import.meta.dir, "../../../../dev/projects/opencode")
const checkout = process.env.OPENCODE_SOURCE ?? localCheckout
const hostPath = join(checkout, "packages/plugin/src/gui/host.ts")
const hasHost = await Bun.file(hostPath).exists()

test.skipIf(!hasHost && !process.env.OPENCODE_SOURCE)("passes the actual OpenCode GUI evaluator in both processes and reserves no built-in IDs", async () => {
  // @opencode/plugin/gui/host is intentionally not published. Load the trusted local checkout read-only instead.
  type Host = {
    evaluatePluginBundle(code: string, host: { process: "main" | "window"; require(name: string): object }): {
      setup?: (ctx: never) => unknown
      main?: (ctx: never) => unknown
      definition: { stores?: { prefs?: { scope: string; schema: unknown; initial: unknown } }; i18n?: unknown }
    }
    inertModule(name: string): object
    pluginIdAvailable(id: string, builtins: ReadonlyArray<{ id: string }>): boolean
    pluginSharedModules: readonly string[]
    pluginWindowModules: readonly string[]
  }
  const host: Host = await import(pathToFileURL(hostPath).href)
  for (const process of ["main", "window"] as const) {
    const bundle = host.evaluatePluginBundle(cjs, {
      process,
      require(name) {
        if (process === "window") return windowRequire(name)
        if (name === "@opencode/plugin/gui") return mainSdk
        if (host.pluginWindowModules.includes(name)) return host.inertModule(name)
        if (host.pluginSharedModules.includes(name)) return windowRequire(name)
        throw new Error(`Unexpected main-process module: ${name}`)
      },
    })
    expect(bundle.setup).toBeFunction()
    expect(bundle.main).toBeUndefined()
    expect(bundle.definition.i18n).toMatchObject({ zh: { "page.title": "Markdown 雅排" } })
    const store = bundle.definition.stores?.prefs
    if (!store || !Schema.isSchema(store.schema)) throw new Error("Missing preference schema")
    expect(store.scope).toBe("global")
    expect(store.initial).toEqual(defaultPrefs)
    const isPrefs = Schema.is(store.schema)
    expect(isPrefs(defaultPrefs)).toBe(true)
    expect(isPrefs({ ...defaultPrefs, headingScale: "unknown" })).toBe(false)
  }

  for (const entry of ["main", "renderer"]) {
    // Read compose() keys without importing built-ins that need Electron, app aliases or CSS transforms.
    const source = await Bun.file(join(checkout, `packages/gui-plugins/src/${entry}.ts`)).text()
    const ids = [...source.slice(source.indexOf("compose({")).matchAll(/^ {2}(?:"([\w-]+)"|([\w-]+))[:,]/gm)]
      .flatMap(([, quoted, bare]) => quoted ?? bare ?? [])
    expect(ids).toContain("review")
    expect(ids).toContain("microsoft-office")
    expect(host.pluginIdAvailable(server.id, ids.map((id) => ({ id })))).toBe(true)
  }
})
