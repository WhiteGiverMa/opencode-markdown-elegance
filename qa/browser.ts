import assert from "node:assert/strict"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { chromium, type BrowserContext, type Page } from "playwright-core"
import { styleId } from "../extension/src/site"

const root = resolve(import.meta.dir, "..")
const checkout = process.env.OPENCODE_SOURCE ?? resolve(root, "../../../dev/projects/opencode")
const cssFiles = ["markdown.css", "message-part.css"]
const nativeCss = await Promise.all(cssFiles.map((name) => Bun.file(join(checkout, "packages/session-ui/src/components", name)).text()))
const fixture = (await Bun.file(join(import.meta.dir, "fixture.html")).text()).replace(
  '<style id="host-css"></style>',
  `<style id="host-css">@layer components {${nativeCss.join("\n")}}</style>`,
)
// Pierre's actual styles live in the OpenCode checkout's installed package and are pure data.
const pierrePath = join(checkout, "packages/session-ui/node_modules/@pierre/diffs/dist/style.js")
const { default: pierreCss }: { default: string } = await import(pierrePath)

const systemTemp = tmpdir()
const temp = basename(systemTemp) === "opencode" ? systemTemp : join(systemTemp, "opencode")
await mkdir(temp, { recursive: true })
const profile = await mkdtemp(join(temp, "markdown-elegance-chrome-"))
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === "/unrelated") {
      return new Response('<main id="root"><div data-component="text-part"><div data-component="markdown">Generic markup</div></div></main>', {
        headers: { "content-type": "text/html" },
      })
    }
    if (url.pathname === "/site.webmanifest") return Response.json({ name: "Fixture" })
    if (url.pathname === "/favicon.ico") return new Response(null, { status: 204 })
    const html = url.pathname === "/fallback" ? fixture.replace('<script id="oc-theme-preload-script"></script>', "") : fixture
    return new Response(html, {
      headers: { "content-type": "text/html", "content-security-policy": "default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'" },
    })
  },
})

const style = (page: Page) => page.locator(`head > #${styleId}`)
const computed = (page: Page, selector: string, property: string) =>
  page.locator(selector).evaluate((element, name) => getComputedStyle(element).getPropertyValue(name).trim(), property)
const waitForCss = (page: Page, text: string) => page.waitForFunction(
  ({ id, text }) => document.getElementById(id)?.textContent?.includes(text), { id: styleId, text },
)

let context: BrowserContext | undefined
try {
  // The profile and the HTTP server contain fixture data only. Never attach to a running browser or OpenCode service.
  context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROME_BINARY ?? Bun.which("google-chrome") ?? undefined,
    channel: "chrome",
    headless: true,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: [
      "--enable-unsafe-extension-debugging", "--no-proxy-server",
      "--host-resolver-rules=MAP 192.168.1.145 127.0.0.1, MAP 192.168.1.145.elegance.test 127.0.0.1, MAP elegance.test 127.0.0.1",
    ],
    viewport: { width: 720, height: 900 },
  })
  const browser = context.browser()
  if (!browser) throw new Error("Browser context did not start")
  const cdp = await browser.newBrowserCDPSession()
  const { id } = await cdp.send("Extensions.loadUnpacked", { path: join(root, "extension/dist"), enableInIncognito: false })
  const origin = (host = "127.0.0.1") => `http://${host}:${server.port}`
  const page = await context.newPage()
  await page.goto(origin())
  await style(page).waitFor({ state: "attached" })

  assert.equal(await computed(page, "#prose", "line-height"), "23.8px")
  assert.equal(await computed(page, "#prose", "-webkit-font-smoothing"), "antialiased")
  assert.equal(await computed(page, "#first", "font-size"), "16.24px")
  assert.equal(await computed(page, "#first", "margin-top"), "0px")
  assert.equal(await computed(page, "#subheading", "margin-top"), "12px")
  assert.equal(await computed(page, "#middle", "margin-bottom"), "8px")
  assert.equal(await computed(page, "#after-heading", "margin-top"), "0px")
  assert.equal(await computed(page, "#last-list", "margin-bottom"), "0px")
  assert.equal(await computed(page, "#last-item", "margin-bottom"), "0px")
  assert.equal(await computed(page, "#last-paragraph", "margin-bottom"), "0px")
  assert.equal(await computed(page, "#summary", "line-height"), "23.8px")
  assert.equal(await computed(page, "#strong-code", "font-weight"), "650")
  assert.equal(await computed(page, "#linked", "padding-inline-start"), "0px")
  assert.equal(await computed(page, "#rule", "height"), "1px")
  assert.equal(await computed(page, "#table", "box-shadow"), "none")
  assert.equal(await computed(page, "#table", "overflow-x"), "auto")
  assert.equal(await computed(page, "#table tbody", "box-shadow"), "none")
  assert.equal(await computed(page, "#even-cell", "background-color"), "color(srgb 0.92549 0.92549 0.92549 / 0.022)")
  assert.equal(await page.locator("#table").evaluate((el) => el.scrollWidth > el.clientWidth), true)

  await page.locator("#path").evaluate((el) => el.setAttribute("data-inline-code-kind", "path"))
  assert.equal(await computed(page, "#path", "cursor"), "pointer")
  assert.equal(await computed(page, "#path", "transition-duration"), "0.2s, 0.2s")
  await page.waitForFunction(() => {
    const path = document.getElementById("path")
    return path && getComputedStyle(path).color === "rgb(235, 185, 138)"
  })
  await page.locator("#path").hover()
  assert.equal(await computed(page, "#path", "text-decoration-line"), "underline")

  assert.equal(await computed(page, "#reasoning", "font-size"), "13px")
  assert.equal(await computed(page, "#reasoning", "color"), "rgb(153, 153, 153)")
  assert.equal(await computed(page, "#tool pre", "padding"), "0px")
  assert.equal(await computed(page, "#tool-code", "font-feature-settings"), '"liga" 0')
  assert.equal(await computed(page, "#fence > pre", "padding"), "11px 13px")
  assert.equal(await computed(page, "#fence > pre", "margin-top"), "0px")
  assert.equal(await computed(page, "#edge-fence > pre", "margin-bottom"), "0px")
  assert.equal(await computed(page, "#fence > pre", "white-space"), "pre-wrap")
  await page.locator("#fence").evaluate((el) => el.setAttribute("data-code-measure", ""))
  assert.equal(await computed(page, "#fence > pre", "white-space"), "pre")
  assert.equal(await computed(page, "#fence > pre", "overflow-wrap"), "normal")
  await page.locator("#fence").evaluate((el) => el.removeAttribute("data-code-measure"))
  assert.equal(await computed(page, "#fence [data-slot='markdown-code-toolbar']", "position"), "absolute")
  for (const special of ["pending", "diagram", "replacement"]) {
    assert.equal(await computed(page, `#${special} > pre`, "display"), "none")
    assert.equal(await computed(page, `#${special} > pre`, "padding"), "12px")
  }

  for (const id of ["diff", "file"]) {
    await page.locator(`#${id}`).evaluate((el, css) => {
      const shadow = el.attachShadow({ mode: "open" })
      const style = document.createElement("style")
      style.textContent = css
      const pre = document.createElement("pre")
      const code = document.createElement("code")
      code.textContent = "a => b"
      pre.append(code)
      shadow.append(style, pre)
    }, pierreCss)
  }
  const features = '"calt", "liga"'
  for (const selector of ["#shell", "#inline", "#fenced-code", "#diff code"]) {
    assert.equal(await computed(page, selector, "font-feature-settings"), features)
  }
  for (const selector of ["#file code", "#not-shell"]) {
    assert.equal(await computed(page, selector, "font-feature-settings"), '"liga" 0')
  }
  assert.equal(await computed(page, "#ui", "font-family"), "Arial, sans-serif")
  await page.locator("html").evaluate((element) => element.setAttribute("data-color-scheme", "light"))
  assert.equal(await computed(page, "#prose", "-webkit-font-smoothing"), "auto")
  await page.emulateMedia({ reducedMotion: "reduce" })
  assert.equal(await computed(page, "#middle a", "transition-duration"), "0s")

  const lan = await context.newPage()
  await lan.goto(`${origin("192.168.1.145")}/fallback`)
  await style(lan).waitFor({ state: "attached" })
  const unrelated = await context.newPage()
  await unrelated.goto(`${origin("localhost")}/unrelated`)
  assert.equal(await style(unrelated).count(), 0)
  const unrelatedLan = await context.newPage()
  await unrelatedLan.goto(`${origin("192.168.1.145")}/unrelated`)
  assert.equal(await style(unrelatedLan).count(), 0)
  const lookalike = await context.newPage()
  await lookalike.goto(origin("192.168.1.145.elegance.test"))
  assert.equal(await style(lookalike).count(), 0)

  const custom = await context.newPage()
  await custom.goto(origin("elegance.test"))
  assert.equal(await style(custom).count(), 0)
  await custom.bringToFront()
  const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] })
  const target = targetInfos.find((info) => info.url === custom.url())
  if (!target) throw new Error(`Missing tab target: ${JSON.stringify(targetInfos)}`)
  await cdp.send("Extensions.triggerAction", { id, targetId: target.targetId })
  // Headless Chrome doesn't expose the toolbar bubble as a Playwright page. The action above grants activeTab;
  // open the same popup document as a page and direct tabs.query at that tab (scripting and storage remain real).
  const popup = await context.newPage()
  await popup.addInitScript((url) => {
    const query = chrome.tabs.query.bind(chrome.tabs)
    chrome.tabs.query = async () => (await query({})).filter((tab) => tab.url === url)
  }, custom.url())
  await popup.goto(`chrome-extension://${id}/popup.html`)
  await popup.getByRole("button", { name: "Apply to this tab" }).click()
  await popup.waitForFunction(() => document.getElementById("tab-status")?.textContent !== "Local and LAN OpenCode pages are styled automatically.")
  assert.match(await popup.locator("#tab-status").innerText(), /Applied to this tab/)
  await style(custom).waitFor({ state: "attached", timeout: 4_000 })

  await popup.getByLabel("Heading scale").selectOption("balanced")
  await waitForCss(page, "font-size: 1.2em")
  assert.equal(await computed(page, "#first", "font-size"), "16.8px")
  await popup.getByLabel("Code / shell font").fill("Cascadia Code")
  await popup.getByLabel("Code / shell font").press("Enter")
  await waitForCss(custom, '"Cascadia Code"')
  assert.match(await computed(page, "#diff code", "font-family"), /^"Cascadia Code"/)
  assert.equal(await computed(page, "#ui", "font-family"), "Arial, sans-serif")
  await popup.getByLabel("Code ligatures scope").selectOption("shell-only")
  await page.waitForFunction((id) => !document.getElementById(id)?.textContent?.includes("--diffs-font-features"), styleId)
  assert.match(await computed(page, "#shell", "font-family"), /^"Cascadia Code"/)
  assert.equal(await computed(page, "#inline", "font-feature-settings"), '"liga" 0')
  await popup.getByLabel("Pi-Web restrained Markdown").uncheck()
  await page.waitForFunction((id) => !document.getElementById(id)?.textContent?.includes("line-height: 1.7"), styleId)
  assert.equal(await computed(page, "#prose", "line-height"), "22.4px")
  await popup.getByLabel("Code ligatures scope").selectOption("off")
  await style(page).waitFor({ state: "detached" })
  await style(custom).waitFor({ state: "detached" })
  const stored: unknown = await popup.evaluate(async () => (await chrome.storage.sync.get("prefs"))["prefs"])
  assert.deepEqual(stored, { markdownElegance: false, headingScale: "balanced", ligatures: "off", codeFont: "Cascadia Code" })
  assert.equal(await style(unrelated).count(), 0)

  await popup.evaluate(() => chrome.storage.sync.remove("prefs"))
  await style(page).waitFor({ state: "attached" })
  await style(lan).waitFor({ state: "attached" })
  await style(custom).waitFor({ state: "attached" })
  assert.equal(await style(page).count(), 1)
  assert.equal(await style(lookalike).count(), 0)
  await custom.reload()
  assert.equal(await style(custom).count(), 0)
  console.log("Chrome MV3: host gating, activeTab, live preferences, scoped CSS, tool/diagram boundaries and shadow-DOM diffs passed")
} finally {
  await context?.close()
  server.stop(true)
  await rm(profile, { recursive: true, force: true })
}
