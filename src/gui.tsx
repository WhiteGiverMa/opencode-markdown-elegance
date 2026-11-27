import { Command, Plugin, SettingsPage, Store, Style } from "@opencode/plugin/gui"
import { Schema } from "effect"
import { defaultPrefs, headingScales, ligatureScopes, limitCodeFont } from "./shared/prefs"
import { renderStyles } from "./shared/styles"

const PrefsSchema = Schema.Struct({
  markdownElegance: Schema.Boolean,
  headingScale: Schema.Literals(headingScales),
  ligatures: Schema.Literals(ligatureScopes),
  codeFont: Schema.String,
})

const en = {
  "page.title": "Markdown Elegance",
  "page.description": "Conversation typography inspired by Pi-Web, with separate controls for code ligatures.",
  "section.markdown": "Conversation",
  "section.code": "Code & shell",
  "markdown.title": "Pi-Web restrained Markdown",
  "markdown.description": "Use tighter spacing and quieter headings in replies and compaction summaries.",
  "headings.title": "Heading scale",
  "headings.description": "Choose how much headings stand out when restrained Markdown is on.",
  "headings.pi-flat": "Pi-Web flat",
  "headings.balanced": "Balanced",
  "ligatures.title": "Code ligatures scope",
  "ligatures.description": "Enable ligatures in shell cards, or also in Markdown code and diffs.",
  "ligatures.shell-and-code": "Shell and code",
  "ligatures.shell-only": "Shell only",
  "ligatures.off": "Off",
  "font.title": "Code / shell font",
  "font.description": "Use one installed font family where ligatures are enabled. Leave blank to use OpenCode’s font.",
  "command.markdown": "Toggle restrained Markdown",
  "command.ligatures": "Toggle shell ligatures",
  "command.ligatures.description": "Pause or restore ligature overrides for the selected scope.",
}

const zh: Record<keyof typeof en, string> = {
  "page.title": "Markdown 雅排",
  "page.description": "为对话应用 Pi-Web 风格的排版，并单独控制代码连字。",
  "section.markdown": "对话",
  "section.code": "代码与 Shell",
  "markdown.title": "Pi-Web 克制排版",
  "markdown.description": "收紧回复与压缩摘要的间距，弱化过大的标题。",
  "headings.title": "标题比例",
  "headings.description": "启用克制排版时，调整标题与正文之间的字号差距。",
  "headings.pi-flat": "Pi-Web 扁平",
  "headings.balanced": "均衡",
  "ligatures.title": "代码连字范围",
  "ligatures.description": "仅在 Shell 卡片中启用连字，或同时应用于 Markdown 代码和差异视图。",
  "ligatures.shell-and-code": "Shell 与代码",
  "ligatures.shell-only": "仅 Shell",
  "ligatures.off": "关闭",
  "font.title": "代码 / Shell 字体",
  "font.description": "为启用连字的范围指定一个已安装的字体族。留空则沿用 OpenCode 字体。",
  "command.markdown": "切换 Markdown 克制排版",
  "command.ligatures": "切换 Shell 连字",
  "command.ligatures.description": "暂时关闭连字，或恢复上次选择的范围。",
}

const pageId = "markdown-elegance"
const settings = [
  { id: pageId, key: "page" },
  { id: "restrained-markdown", key: "markdown" },
  { id: "heading-scale", key: "headings" },
  { id: "code-ligatures", key: "ligatures" },
  { id: "code-font", key: "font" },
] as const

export default Plugin.define({
  stores: { prefs: Store.global(PrefsSchema, defaultPrefs) },
  i18n: { en, zh },
  setup(ctx) {
    const prefs = ctx.stores.prefs
    const ui = ctx.ui
    // Restore the last scope on a quick off/on; a saved `off` on startup defaults to shell-only.
    let previousLigatures = prefs.value.ligatures === "off" ? "shell-only" : prefs.value.ligatures

    ctx.add(Style, () => renderStyles(ctx.stores.prefs.value))

    ctx.add(Command, () => ({
      id: "toggle-markdown",
      title: ctx.t("command.markdown"),
      group: ctx.t("page.title"),
      run: () => prefs.update((draft) => { draft.markdownElegance = !draft.markdownElegance }),
    }))
    ctx.add(Command, () => ({
      id: "toggle-shell-ligatures",
      title: ctx.t("command.ligatures"),
      description: ctx.t("command.ligatures.description"),
      group: ctx.t("page.title"),
      run: () => prefs.update((draft) => {
        if (draft.ligatures === "off") {
          draft.ligatures = previousLigatures
        } else {
          previousLigatures = draft.ligatures
          draft.ligatures = "off"
        }
      }),
    }))

    const Page = () => (
      <ui.SettingsLayout title={ctx.t("page.title")} description={ctx.t("page.description")}>
        <ui.SettingsSection title={ctx.t("section.markdown")}>
          <ui.SettingsRow id="restrained-markdown" title={ctx.t("markdown.title")} description={ctx.t("markdown.description")}>
            <ui.Switch
              label={ctx.t("markdown.title")}
              hideLabel
              checked={prefs.value.markdownElegance}
              onChange={(value) => prefs.update((draft) => { draft.markdownElegance = value })}
            />
          </ui.SettingsRow>
          <ui.SettingsRow id="heading-scale" title={ctx.t("headings.title")} description={ctx.t("headings.description")}>
            <ui.Select
              label={ctx.t("headings.title")}
              options={headingScales.map((value) => ({ value, label: ctx.t(`headings.${value}`) }))}
              value={prefs.value.headingScale}
              disabled={!prefs.value.markdownElegance}
              onChange={(value) => prefs.update((draft) => { draft.headingScale = value })}
            />
          </ui.SettingsRow>
        </ui.SettingsSection>
        <ui.SettingsSection title={ctx.t("section.code")}>
          <ui.SettingsRow id="code-ligatures" title={ctx.t("ligatures.title")} description={ctx.t("ligatures.description")}>
            <ui.Select
              label={ctx.t("ligatures.title")}
              options={ligatureScopes.map((value) => ({ value, label: ctx.t(`ligatures.${value}`) }))}
              value={prefs.value.ligatures}
              onChange={(value) => prefs.update((draft) => {
                if (value !== "off") previousLigatures = value
                draft.ligatures = value
              })}
            />
          </ui.SettingsRow>
          <ui.SettingsRow id="code-font" title={ctx.t("font.title")} description={ctx.t("font.description")}>
            <ui.TextInput
              label={ctx.t("font.title")}
              placeholder="Cascadia Code"
              value={prefs.value.codeFont}
              disabled={prefs.value.ligatures === "off"}
              onInput={(value) => prefs.update((draft) => { draft.codeFont = limitCodeFont(value) })}
            />
          </ui.SettingsRow>
        </ui.SettingsSection>
      </ui.SettingsLayout>
    )

    ctx.add(SettingsPage, {
      id: pageId,
      icon: "appearance",
      get title() { return ctx.t("page.title") },
      get entries() {
        return settings.map(({ id, key }) => ({ id, title: ctx.t(`${key}.title`), description: ctx.t(`${key}.description`) }))
      },
      render: () => <Page />,
    })
  },
})
