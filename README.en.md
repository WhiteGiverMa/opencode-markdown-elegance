# opencode-markdown-elegance

English | [简体中文](README.md)

Bring Pi-Web’s restrained typography to OpenCode conversations: quieter headings, tighter lists, and clearer inline code, quotes and tables. Shell and code ligatures are independent. Built for OpenCode v2.4.1 Desktop and Web; it follows the current theme and leaves the UI font, reasoning text and raw tool output layout alone.

## Build

```sh
bun install --frozen-lockfile
bun run build
```

## OpenCode Desktop

Append the repository directory to `plugins` in the global `opencode.jsonc` used by **Desktop’s own server**. Use an absolute path visible to the OS running Desktop, such as `G:/dev/opencode-markdown-elegance` on Windows.

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/absolute/path/to/opencode-markdown-elegance"],
}
```

In **Settings → Extensions → Plugins**, check that `o3p.gui.markdown-elegance` is enabled. Open **Settings → Markdown Elegance** to adjust it. In a conversation with headings, lists, fenced code and Shell output, try **Toggle restrained Markdown** or **Toggle shell ligatures** in the command palette. Turn the GUI plugin off under Extensions to restore the original styles.

## OpenCode Web · Chrome / Edge

Web doesn’t load third-party GUI plugins. No server configuration is needed.

1. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, choose **Load unpacked** and select `extension/dist/`.
2. Open your OpenCode Web page. The extension detects it automatically on `localhost`, `127.0.0.1` and `192.168.x.x`, on any port. Reload tabs that were already open once after installation; later preference changes apply live.
3. For other domains or IPs, click the toolbar icon and choose **Apply to this tab**. The style stays on that page until navigation or reload.

The extension injects no style on non-OpenCode pages. It stores only the four preferences below, using browser sync storage with a local fallback. Web and Desktop preferences are independent.

## Preferences

| Setting | Default | Behavior |
| --- | --- | --- |
| Pi-Web restrained Markdown | On | Styles conversation replies and compaction summaries without changing ligatures |
| Heading scale | Pi-Web flat | **Balanced** gives the top headings a little more size and space |
| Code ligatures scope | Shell and code | Choose **Shell only** to narrow the override; **Off** restores OpenCode’s ligature and code font settings |
| Code / shell font | Blank | Uses OpenCode’s font, or one installed ligature font family such as `Cascadia Code` or `Maple Mono NF CN` |

**Shell only** styles Shell cards, not the terminal tab. **Shell and code** adds conversation inline code, fenced code and diff viewers. In the browser popup, confirm the font with Enter or leave the field to save it.

To use the defaults without the extension, paste `dist/opencode-markdown-elegance.user.css` into Stylus (scoped to your OpenCode origin) or DevTools.

## Verify

```sh
bun run typecheck
bun test
bun run build
OPENCODE_SOURCE=/path/to/opencode bun run test:browser
```

`bun test` checks CSS, preferences and build artifacts. It also uses the real GUI evaluator and checks built-in IDs when the local v2.4.1 checkout is present or `OPENCODE_SOURCE` is set. The optional browser test requires an OpenCode source checkout with dependencies installed and Chrome (`CHROME_BINARY` overrides the executable); it uses throwaway pages and a temporary profile.

[MIT](LICENSE) · WhiteGiverMa
