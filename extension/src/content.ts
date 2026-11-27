import { renderStyles } from "../../src/shared/styles"
import { attachMessage, isAutomaticHost, isOpenCodeWeb, styleId } from "./site"
import { watchPrefs } from "./storage"

const bootKey = "__o3pMarkdownElegance"

function installStyle() {
  const style = document.createElement("style")
  style.id = styleId

  const startWatching = () => watchPrefs(chrome.storage, (prefs) => {
    const css = renderStyles(prefs)
    if (!css) {
      style.remove()
      return
    }

    if (style.textContent !== css) style.textContent = css
    if (!style.isConnected) document.head.append(style)
  })

  let stopWatching = startWatching()
  window.addEventListener("pagehide", () => stopWatching())
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) stopWatching = startWatching()
  })
}

function boot() {
  // Runs in the extension's isolated world. Never subscribe to storage or touch unrelated pages.
  if (Reflect.get(globalThis, bootKey) === true) return
  if (!isOpenCodeWeb(document)) {
    if (document.readyState !== "complete" && document.getElementById("root")) {
      // The fallback signature may depend on a stylesheet that's still loading at document_end.
      window.addEventListener("load", boot, { once: true })
    }
    return
  }
  Reflect.set(globalThis, bootKey, true)

  let attached = false
  const attach = () => {
    if (attached) return
    attached = true
    installStyle()
  }

  chrome.runtime.onMessage.addListener((request: unknown, sender, reply) => {
    if (sender.id !== chrome.runtime.id || request !== attachMessage) return
    attach()
    reply(true)
  })

  if (isAutomaticHost(location.hostname)) attach()
}

boot()
