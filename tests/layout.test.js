const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let layout = {};
try {
  layout = require('../src/layout');
} catch (_error) {
  // The first TDD run intentionally reaches this branch before src/layout.js exists.
}

const OLD_LAYOUT = `<!-- shotdeck-film-info:start -->
> [!shotdeck-film]
> - **Genre / 类型**<br>Drama
> - **Director / 导演**<br>Example Director
> - **Cinematographer / 摄影指导**<br>Example DP
> - **Production Designer / 美术指导**<br>Example PD
> - **Costume Designer / 服装设计**<br>Example CD
> - **Editor / 剪辑**<br>Example Editor
> - **Colorist / 调色师**<br>Example Colorist
> - **Time Period / 故事年代**<br>2020s
<!-- shotdeck-film-info:end -->

<!-- shotdeck-shot:start id="EXAMPLE1" -->
## 镜头 00:01:00
> [!shotdeck-image] Deck 原图
> ![[keep-this-image.jpg]]
<!-- shotdeck-image-slot id="EXAMPLE1" -->
> [!shotdeck-tags]
> **TAGS** keep, these, tags
> [!shotdeck-core]
> - **Color / 色彩**<br>Warm
> - **Frame Size / 景别**<br>Wide
> - **Shot Type / 镜头类型**<br>Group shot
> - **Composition / 构图**<br>Center
> - **Lighting / 光线**<br>Soft light
> - **Time / Space / 时空**<br>Day · Exterior
> [!shotdeck-full]- 完整技术参数
> - **Actors / 演员**<br>Example Actor
> - **Aspect Ratio / 画幅比**<br>2.00 - Spherical
> - **Format / 拍摄介质**<br>Digital
> - **Lens Size / 焦段类型**<br>Wide
> - **Lighting Type / 光源类型**<br>Daylight
> - **Location Type / 场地类型**<br>Location
> - **Set / 场景**<br>Train Station
> - **Story Location / 故事地点**<br>Japan
> - **Filming Location / 拍摄地点**<br>Japan
> - **Camera / 摄影机**<br>ARRI ALEXA Mini LF
> - **Lens / 镜头**<br>Leitz Hugo
> - **VFX / 视觉特效**<br>Minor VFX
> - **Film Stock / Resolution / 胶片型号与分辨率**<br>ARRIRAW (4.5K)
<!-- shotdeck-shot:end id="EXAMPLE1" -->`;

function positions(text, labels) {
  return labels.map((label) => text.indexOf(label));
}

test('migrates existing ShotDeck notes to the requested field order without losing content', () => {
  assert.equal(typeof layout.normalizeDocumentLayout, 'function');
  const output = layout.normalizeDocumentLayout(OLD_LAYOUT);

  assert.match(output, /!\[\[keep-this-image\.jpg\]\]/);
  assert.match(output, /\*\*TAGS\*\* keep, these, tags/);

  const filmOrder = positions(output, [
    'Director / 导演', 'Cinematographer / 摄影指导',
    'Production Designer / 美术指导', 'Costume Designer / 服装设计',
    'Editor / 剪辑', 'Colorist / 调色师',
    'Time Period / 故事年代', 'Genre / 类型',
  ]);
  assert.deepEqual(filmOrder, [...filmOrder].sort((a, b) => a - b));

  const coreStart = output.indexOf('[!shotdeck-core]');
  const fullStart = output.indexOf('[!shotdeck-full]-');
  const core = output.slice(coreStart, fullStart);
  const full = output.slice(fullStart);
  const coreOrder = positions(core, [
    'Color / 色彩', 'Frame Size / 景别', 'Lighting / 光线',
    'Composition / 构图', 'Shot Type / 镜头类型', 'Lens Size / 焦段类型',
    'Format / 拍摄介质', 'Aspect Ratio / 画幅比',
  ]);
  assert.deepEqual(coreOrder, [...coreOrder].sort((a, b) => a - b));
  assert.doesNotMatch(core, /Time \/ Space \/ 时空/);

  const fullOrder = positions(full, [
    'Actors / 演员', 'Time / Space / 时空',
    'Camera / 摄影机', 'Lens / 镜头', 'Lighting Type / 光源类型',
    'Location Type / 场地类型', 'Set / 场景',
    'Story Location / 故事地点', 'Filming Location / 拍摄地点',
    'VFX / 视觉特效',
    'Film Stock / Resolution / 胶片型号与分辨率',
  ]);
  assert.deepEqual(fullOrder, [...fullOrder].sort((a, b) => a - b));
  assert.doesNotMatch(full, /Format \/ 拍摄介质/);
  assert.doesNotMatch(full, /Lens Size \/ 焦段类型/);
});

test('wires automatic layout migration into plugin startup', () => {
  const pluginSource = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'plugin.js'),
    'utf8',
  );
  assert.match(pluginSource, /normalizeDocumentLayout/);
  assert.match(pluginSource, /normalizeLibraryDocuments/);
  assert.match(pluginSource, /runStartupTask\('normalize library'/);
  assert.match(pluginSource, /this\.normalizeLibraryDocuments\(\)/);
});

test('rechecks existing notes after the Obsidian workspace is ready', () => {
  const pluginSource = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'plugin.js'),
    'utf8',
  );

  assert.match(pluginSource, /workspace\.onLayoutReady/);
  assert.match(pluginSource, /normalizeLibraryDocuments\(\)/);
});
