import { defaultPrefs, headingScales, isHeadingScale, isLigatures, ligatureScopes, maxCodeFontLength, type Prefs } from "../../src/shared/prefs"
import { attachMessage, isAutomaticHost } from "./site"
import { watchPrefs, writePrefs } from "./storage"

const preferences = document.querySelector<HTMLFieldSetElement>("#preferences")
const markdown = document.querySelector<HTMLInputElement>("#markdownElegance")
const headings = document.querySelector<HTMLSelectElement>("#headingScale")
const ligatures = document.querySelector<HTMLSelectElement>("#ligatures")
const font = document.querySelector<HTMLInputElement>("#codeFont")
const saveStatus = document.getElementById("save-status")
const tabStatus = document.getElementById("tab-status")
const apply = document.querySelector<HTMLButtonElement>("#apply")

if (!preferences || !markdown || !headings || !ligatures || !font || !saveStatus || !tabStatus || !apply) {
  throw new Error("Missing Markdown Elegance popup controls")
}

const headingLabels = { "pi-flat": "Pi-Web flat", balanced: "Balanced" }
const ligatureLabels = { "shell-and-code": "Shell and code", "shell-only": "Shell only", off: "Off" }
for (const value of headingScales) headings.add(new Option(headingLabels[value], value))
for (const value of ligatureScopes) ligatures.add(new Option(ligatureLabels[value], value))
font.maxLength = maxCodeFontLength

let queue = Promise.resolve()
let pending = 0
let fontDirty = false

const stopWatching = watchPrefs(chrome.storage, (prefs) => {
  if (pending) return
  markdown.checked = prefs.markdownElegance
  headings.value = prefs.headingScale
  ligatures.value = prefs.ligatures
  if (!fontDirty) font.value = prefs.codeFont
  headings.disabled = !prefs.markdownElegance
  font.disabled = prefs.ligatures === "off"
  preferences.disabled = false
})
window.addEventListener("pagehide", stopWatching, { once: true })

font.addEventListener("input", () => { fontDirty = true })

preferences.addEventListener("change", (event) => {
  if (event.target === font) fontDirty = false
  const next: Prefs = {
    markdownElegance: markdown.checked,
    headingScale: isHeadingScale(headings.value) ? headings.value : defaultPrefs.headingScale,
    ligatures: isLigatures(ligatures.value) ? ligatures.value : defaultPrefs.ligatures,
    codeFont: font.value,
  }
  headings.disabled = !next.markdownElegance
  font.disabled = next.ligatures === "off"

  // A font edit commits on blur/Enter, not on every key (sync storage has write quotas).
  pending++
  queue = queue.then(async () => {
    try {
      const area = await writePrefs(chrome.storage, next)
      saveStatus.textContent = area === "local" ? "Saved on this device." : "Preferences saved."
    } catch {
      saveStatus.textContent = "Could not save preferences. Try changing a setting again."
    } finally {
      pending--
    }
  })
})

font.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing) font.blur()
})

apply.addEventListener("click", async () => {
  apply.disabled = true

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    const url = tab?.url ? new URL(tab.url) : undefined
    if (tab?.id === undefined || !url || !["http:", "https:"].includes(url.protocol)) {
      tabStatus.textContent = "Open an OpenCode Web page first."
      return
    }

    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] })
    const attached: unknown = await chrome.tabs.sendMessage(tab.id, attachMessage, { frameId: 0 }).catch(() => false)
    tabStatus.textContent = attached !== true
      ? "This tab wasn’t recognized as OpenCode Web."
      : isAutomaticHost(url.hostname) ? "Applied. This host is styled automatically." : "Applied to this tab until you reload or navigate away."
  } catch {
    tabStatus.textContent = "Could not access this tab. Open an OpenCode Web page and try again."
  } finally {
    apply.disabled = false
  }
})
