export const attachMessage = "o3p-markdown-elegance:attach"
export const styleId = "o3p-markdown-elegance"

export function isAutomaticHost(hostname: string): boolean {
  if (hostname === "localhost" || hostname === "localhost." || hostname === "127.0.0.1") return true
  if (!/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return false
  return hostname.split(".").every((octet) => Number(octet) <= 255)
}

export function isOpenCodeWeb(doc: Document): boolean {
  const head = doc.head
  const root = doc.getElementById("root")
  if (!head || !root) return false

  // Both OpenCode's built HTML and the Vite dev shell carry this marker, even before the app mounts.
  if (head.querySelector("script#oc-theme-preload-script")) return true

  // Fallback for shells that omit the preload tag. A generic #root, meta tag or Markdown renderer alone isn't enough.
  const themeToken = "--v2-background-bg-deep"
  const hasTheme = root.classList.contains("bg-v2-background-bg-deep") ||
    !!doc.defaultView?.getComputedStyle(doc.documentElement).getPropertyValue(themeToken).trim()
  if (!hasTheme) return false

  const appMeta = head.querySelector('meta[name="theme-color"]') &&
    head.querySelector('link[rel="manifest"][href$="/site.webmanifest"][crossorigin="use-credentials"]')
  const appContent = root.querySelector(
    '[data-component="markdown"], [data-component="bash-output"][data-variant="shell"]',
  )
  return !!(appMeta || appContent)
}
