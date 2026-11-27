# opencode-markdown-elegance

简体中文 | [English](README.en.md)

让 OpenCode 的对话排版更接近 Pi-Web：标题更克制，段落和列表更紧凑，行内代码、引用和表格更清晰。Shell 和代码连字可以单独设置。适配 OpenCode v2.4.1 的 Desktop 和 Web，沿用当前主题，不改界面字体、推理文字或原始工具输出的排版。

## 构建

```sh
bun install --frozen-lockfile
bun run build
```

## OpenCode Desktop

在 **Desktop 自带服务**使用的全局 `opencode.jsonc` 的 `plugins` 数组中追加仓库目录。使用运行 Desktop 的系统能访问的绝对路径；在 Windows 上可写成 `G:/dev/opencode-markdown-elegance`。

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/absolute/path/to/opencode-markdown-elegance"],
}
```

打开 **设置 → 扩展 → 插件**，确认 `o3p.gui.markdown-elegance` 已启用，再到 **设置 → Markdown 雅排**调整选项。用带标题、列表、代码块和 Shell 输出的会话检查效果；也可在命令面板搜索「切换 Markdown 克制排版」或「切换 Shell 连字」，立即对比。关闭插件的 GUI 开关即可恢复原样。

## OpenCode Web · Chrome / Edge

Web 不加载第三方 GUI 插件，不需要改服务端配置。

1. 打开 `chrome://extensions` 或 `edge://extensions`，启用**开发人员模式**，选择**加载已解压的扩展程序**，选中 `extension/dist/`。
2. 打开你的 OpenCode Web 页面。`localhost`、`127.0.0.1` 和 `192.168.x.x` 上会自动识别，支持任意端口。已打开的页首次安装后刷新一次；之后改设置无需刷新。
3. 在其他域名或 IP 上，点击扩展图标 → **Apply to this tab**。只对当前页面生效；导航或刷新后需要重新应用。

扩展不会给非 OpenCode 页面注入样式。它只保存下面四项偏好，优先用浏览器同步存储，不可用时改用本机存储。Web 和 Desktop 的偏好各自保存。

## 选项

| 选项 | 默认值 | 行为 |
| --- | --- | --- |
| Pi-Web 克制排版 | 开 | 作用于对话回复和压缩摘要；不影响独立的连字选项 |
| 标题比例 | Pi-Web 扁平 | 「均衡」让大标题略大、间距稍宽 |
| 代码连字范围 | Shell 与代码 | 支持「仅 Shell」；「关闭」恢复 OpenCode 的连字和代码字体设置 |
| 代码 / Shell 字体 | 留空 | 沿用 OpenCode 字体，或填一个已安装、支持连字的字体族名，如 `Cascadia Code` 或 `Maple Mono NF CN` |

仅 Shell 覆盖会话内的 Shell 卡片，不会改变终端标签页字体。「Shell 与代码」还覆盖对话的行内代码、围栏代码和差异视图。Web 弹窗的字体输入在确认或离开输入框时保存。

不装扩展也可以把 `dist/opencode-markdown-elegance.user.css` 粘贴给 Stylus（只在自己的 OpenCode 地址启用）或 DevTools，获得默认样式。

## 验证

```sh
bun run typecheck
bun test
bun run build
OPENCODE_SOURCE=/path/to/opencode bun run test:browser
```

`bun test` 验证 CSS、设置和构建产物；有同级开发目录中的 v2.4.1 OpenCode 源码或指定 `OPENCODE_SOURCE` 时，还会用真实 GUI 加载器验证 bundle 与 ID。`test:browser` 需要已安装依赖的 OpenCode 源码和本机 Chrome（可通过 `CHROME_BINARY` 指定），使用隔离的浏览器和测试页面。

[MIT](LICENSE) · WhiteGiverMa
