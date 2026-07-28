const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { parseShotDeckHtml } = require('../src/parser');
const { renderFilmDocument, renderShotBlock } = require('../src/renderer');

function fixture(name) {
  return fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
}

function occurrences(text, needle) {
  return text.split(needle).length - 1;
}

test('renders film-level information once at the top', () => {
  const shot = parseShotDeckHtml(fixture('back-to-black-1.html'));
  shot.fields['Costume Designer'] = 'Example Costume Designer';
  const markdown = renderFilmDocument(shot);
  const filmInfo = markdown.slice(0, markdown.indexOf('<!-- shotdeck-film-info:end -->'));

  assert.match(markdown, /^<!-- shotdeck-film-info:start -->/);
  assert.doesNotMatch(markdown, /^# /);
  assert.equal(occurrences(markdown, 'Director / 导演'), 1);
  assert.equal(occurrences(markdown, 'Cinematographer / 摄影指导'), 1);
  assert.equal(occurrences(markdown, 'Production Designer / 美术指导'), 1);
  assert.equal(occurrences(markdown, 'Editor / 剪辑'), 1);
  assert.equal(occurrences(markdown, 'Colorist / 调色师'), 1);
  assert.equal(occurrences(markdown, 'Time Period / 故事年代'), 1);

  const order = [
    'Director / 导演',
    'Cinematographer / 摄影指导',
    'Production Designer / 美术指导',
    'Costume Designer / 服装设计',
    'Editor / 剪辑',
    'Colorist / 调色师',
    'Time Period / 故事年代',
    'Genre / 类型',
  ].map((label) => filmInfo.indexOf(label));
  assert.ok(order.every((position) => position >= 0));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('renders each shot in image, tags, core, full-parameters order', () => {
  const shot = parseShotDeckHtml(fixture('back-to-black-1.html'));
  const block = renderShotBlock(shot);

  const image = block.indexOf('[!shotdeck-image');
  const tags = block.indexOf('[!shotdeck-tags]');
  const core = block.indexOf('[!shotdeck-core]');
  const full = block.indexOf('[!shotdeck-full]-');

  assert.match(block, /^<!-- shotdeck-shot:start id="YV9XGDC7" -->\n\n## 镜头 00:09:19/);
  assert.ok(image > 0 && tags > image && core > tags && full > core);
});

test('uses the requested eight-item core order and keeps technical extras collapsed', () => {
  const shot = parseShotDeckHtml(fixture('back-to-black-1.html'));
  shot.fields.Format = 'Digital';
  shot.fields['Lens Size'] = 'Wide';
  const block = renderShotBlock(shot);
  const core = block.slice(
    block.indexOf('[!shotdeck-core]'),
    block.indexOf('[!shotdeck-full]-'),
  );
  const full = block.slice(block.indexOf('[!shotdeck-full]-'));

  assert.match(core, /Color \/ 色彩/);
  assert.match(core, /Frame Size \/ 景别/);
  assert.match(core, /Lighting \/ 光线/);
  assert.match(core, /Composition \/ 构图/);
  assert.match(core, /Shot Type \/ 镜头类型/);
  assert.match(core, /Lens Size \/ 焦段类型/);
  assert.match(core, /Format \/ 拍摄介质/);
  assert.match(core, /Aspect Ratio \/ 画幅比/);
  assert.doesNotMatch(core, /Time \/ Space|Lighting Type/);
  assert.match(full, /Time \/ Space \/ 时空/);
  assert.doesNotMatch(full, /Lens Size \/ 焦段类型/);
  assert.doesNotMatch(full, /Format \/ 拍摄介质/);
  assert.match(full, /Lighting Type \/ 光源类型/);

  const coreOrder = [
    'Color / 色彩',
    'Frame Size / 景别',
    'Lighting / 光线',
    'Composition / 构图',
    'Shot Type / 镜头类型',
    'Lens Size / 焦段类型',
    'Format / 拍摄介质',
    'Aspect Ratio / 画幅比',
  ].map((label) => core.indexOf(label));
  assert.deepEqual(coreOrder, [...coreOrder].sort((a, b) => a - b));
});

test('keeps full technical parameters in the requested order before optional fields', () => {
  const shot = parseShotDeckHtml(fixture('dynamic-fields.html'));
  Object.assign(shot.fields, {
    Actors: 'Example Actor',
    'Time of Day': 'Night',
    'Interior/Exterior': 'Interior',
    Format: 'Digital',
    'Lens Size': 'Wide',
    'Lighting Type': 'Practical light',
    'Location Type': 'Stage',
    Set: 'House > Bedroom',
    'Story Location': 'Earth > Europe',
    'Filming Location': 'Earth > Europe',
    Camera: 'ARRI ALEXA 35',
    Lens: 'Zeiss Super Speed',
    VFX: 'Heavy VFX',
    'Film Stock / Resolution': 'ARRIRAW (4.5K)',
  });
  const block = renderShotBlock(shot);
  const full = block.slice(block.indexOf('[!shotdeck-full]-'));
  const requiredOrder = [
    'Actors / 演员',
    'Time / Space / 时空',
    'Camera / 摄影机',
    'Lens / 镜头',
    'Lighting Type / 光源类型',
    'Location Type / 场地类型',
    'Set / 场景',
    'Story Location / 故事地点',
    'Filming Location / 拍摄地点',
    'VFX / 视觉特效',
    'Film Stock / Resolution / 胶片型号与分辨率',
  ].map((label) => full.indexOf(label));

  assert.ok(requiredOrder.every((position) => position >= 0));
  assert.deepEqual(requiredOrder, [...requiredOrder].sort((a, b) => a - b));
  assert.doesNotMatch(full, /Format \/ 拍摄介质/);
  assert.doesNotMatch(full, /Lens Size \/ 焦段类型/);
});

test('keeps the Deck image instruction inside the image callout', () => {
  const shot = parseShotDeckHtml(fixture('back-to-black-1.html'));
  const block = renderShotBlock(shot);

  assert.match(
    block,
    /> \[!shotdeck-image\|YV9XGDC7\] Deck 原图\n> 将 Deck 导出的原图拖到本框内/,
  );
});

test('writes the stable ShotDeck id into image callout metadata', () => {
  const shot = parseShotDeckHtml(fixture('back-to-black-1.html'));
  const output = renderShotBlock(shot);
  assert.match(output, /> \[!shotdeck-image\|YV9XGDC7\] Deck 原图/);
});

test('never repeats film-level fields inside a shot block', () => {
  const shot = parseShotDeckHtml(fixture('back-to-black-1.html'));
  const block = renderShotBlock(shot);

  for (const label of [
    'Genre', 'Director', 'Cinematographer', 'Production Designer',
    'Costume Designer', 'Editor', 'Colorist', 'Time Period',
  ]) {
    assert.doesNotMatch(block, new RegExp(`\\*\\*${label} \/`));
  }
});

test('keeps unknown fields in collapsed full technical parameters', () => {
  const shot = parseShotDeckHtml(fixture('dynamic-fields.html'));
  const block = renderShotBlock(shot);

  assert.match(block, /\[!shotdeck-full\]- 完整技术参数/);
  assert.match(block, /VFX \/ 视觉特效/);
  assert.match(block, /Custom Field \/ 自定义字段/);
  assert.match(block, /Keep me/);
  assert.doesNotMatch(block, /Director \/ 导演/);
  assert.doesNotMatch(block, /Costume Designer \/ 服装设计/);
});
