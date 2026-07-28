# Obsidian ShotDeck Capture

An Obsidian plugin for quickly collecting ShotDeck shot metadata without an AI interpreter, grouping shots from the same film into one note, attaching Deck exports, and viewing images in a built-in lightbox.

中文说明见下方。

## Features

- Captures the currently open ShotDeck detail panel through Obsidian Web Clipper.
- Uses no LLM or Interpreter, so capture is fast and deterministic.
- Keeps film-level metadata once at the top of the note.
- Appends every shot from the same film to the same Markdown file.
- Renders tags, core visual parameters, and collapsed technical parameters in a compact two-column layout.
- Preserves optional and previously unknown ShotDeck fields.
- Accepts Deck-exported JPG/PNG files by dragging them onto the matching `Deck original` card.
- Opens normal note images and standalone PNG/JPG files in a built-in lightbox with wheel zoom, drag, double-click reset, and Esc-to-close.

## Requirements

- Obsidian 1.8.0 or newer.
- The official Obsidian Web Clipper browser extension.
- A ShotDeck account with access to the pages you capture.

## Install manually

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release.
2. Create this folder inside your vault:

   ```text
   <your-vault>/.obsidian/plugins/shotdeck-capture/
   ```

3. Put the three downloaded files in that folder.
4. Restart Obsidian.
5. Open **Settings → Community plugins** and enable **ShotDeck Capture**.

## Configure Web Clipper

Create a Web Clipper template with these settings:

- Behavior: append to an existing note
- Note name: `ShotDeck Inbox`
- Note location: `ShotDeck/_Inbox`
- Template trigger: `https://shotdeck.com/`
- Interpreter: disabled

Use this as the note content:

```html
<!-- shotdeck-capture:start -->
<div id="shot-details-body">
{{selectorHtml:#shotModalTitle}}
{{selectorHtml:#hero}}
{{selectorHtml:#shot_details}}
</div>
<!-- shotdeck-capture:end -->
```

The complete copy-ready template is in [`web-clipper-template.md`](web-clipper-template.md).

## Workflow

1. Open one shot in ShotDeck and keep its detail modal visible.
2. Open Web Clipper and use the ShotDeck template.
3. Click **Add to Obsidian**. Do not run Interpreter.
4. The temporary Inbox is processed automatically.
5. The resulting note is created under `ShotDeck/Film Library`.
6. Export full-resolution images from your own ShotDeck Deck and drag each file onto the corresponding image card.

The Inbox and library paths can be changed in the plugin settings. Folder renames performed inside Obsidian are tracked automatically.

## Image viewer

Click any normal-size image in the Obsidian workspace:

- Mouse wheel: zoom
- Drag: pan
- Double click: reset
- Esc or the close button: close

The viewer can be disabled from the ShotDeck Capture settings.

## Release notes

### 0.1.6

- Targets every Deck image card by its stable ShotDeck shot ID, so long-note
  virtualization cannot redirect a later drop to an earlier shot.
- Captures file drops before Obsidian's native attachment handler to prevent
  duplicate attachments and competing note edits.
- Preserves the source image aspect ratio in the built-in lightbox, including
  when a theme applies its own image sizing rules.
- Isolates startup maintenance tasks so a single unreadable note cannot prevent
  the plugin from loading.

## Development

No runtime dependencies are required for the current build script.

```bash
npm test
npm run build
npm run check
```

`npm run check` builds `main.js`, performs a syntax check, and runs the complete Node test suite.

## Privacy and rights

This plugin processes HTML already available in your browser and stores parsed text in your local Obsidian vault. It does not bypass ShotDeck authentication, download protected full-resolution images, or redistribute ShotDeck content. Users are responsible for complying with ShotDeck's terms and for having the rights to any images they export or store.

This project is not affiliated with or endorsed by ShotDeck. ShotDeck is a trademark of its respective owner.

## 中文说明

Obsidian ShotDeck Capture 用于把当前打开的 ShotDeck 镜头详情快速整理进 Obsidian：

- 不调用 AI 解释器，采集速度快。
- 同一影片的镜头自动合并到同一篇笔记。
- 导演、摄影指导、美术指导等影片级信息只保留一次。
- 每个镜头保留 Tags、常用视觉参数和折叠的完整技术参数。
- 从 Deck 导出的原图可以拖进对应镜头的图片框。
- 笔记内嵌图和直接打开的 PNG/JPG 都可以单击放大查看。

默认目录为：

```text
ShotDeck/_Inbox/ShotDeck Inbox.md
ShotDeck/Film Library/
```

这些路径都可以在插件设置中修改。

## License

[MIT](LICENSE)
