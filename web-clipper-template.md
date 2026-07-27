# Web Clipper template: ShotDeck Quick Capture

## 固定设置

- 行为：添加到现有笔记末尾
- 笔记名称：`ShotDeck Inbox`
- 笔记位置：`ShotDeck/_Inbox`
- 保管库：选择你自己的 Obsidian 保管库
- 模板触发器：`https://shotdeck.com/`
- 属性：全部留空
- 解释器上下文：留空

## 笔记内容

```text
<!-- shotdeck-capture:start -->
<div id="shot-details-body">
{{selectorHtml:#shotModalTitle}}
{{selectorHtml:#hero}}
{{selectorHtml:#shot_details}}
</div>
<!-- shotdeck-capture:end -->
```

此模板不包含 Interpreter 提示变量，因此不会调用 AI 模型，也不需要点击“解释”。
