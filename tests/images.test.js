const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let imageUtils = {};
try {
  imageUtils = require('../src/images');
} catch (_error) {
  // The first TDD run intentionally reaches this branch before src/images.js exists.
}

const SAMPLE = `<!-- shotdeck-shot:start id="FIRST" -->

## 镜头 00:01:00

> [!shotdeck-image] Deck 原图
> 将 Deck 导出的原图拖到本框内；放入图片后可删除这句提示。
<!-- shotdeck-image-slot id="FIRST" -->

> [!shotdeck-tags]
> **TAGS** first

<!-- shotdeck-shot:end id="FIRST" -->

<!-- shotdeck-shot:start id="SECOND" -->

## 镜头 00:02:00

> [!shotdeck-image] Deck 原图
> 将 Deck 导出的原图拖到本框内；放入图片后可删除这句提示。
<!-- shotdeck-image-slot id="SECOND" -->

> [!shotdeck-tags]
> **TAGS** second

<!-- shotdeck-shot:end id="SECOND" -->`;

test('replaces only the image callout targeted by its source line', () => {
  assert.equal(typeof imageUtils.replaceShotImageAtLine, 'function');

  const secondImageLine = SAMPLE.split('\n').findIndex((line, index) => (
    index > 10 && line.includes('[!shotdeck-image]')
  ));
  const output = imageUtils.replaceShotImageAtLine(
    SAMPLE,
    secondImageLine,
    ['_attachments/ShotDeck/small_V2LCECO7.jpg'],
  );

  assert.match(output, /> \[!shotdeck-image\] Deck 原图\n> 将 Deck 导出的原图拖到本框内/);
  assert.match(output, /<!-- shotdeck-image-slot id="FIRST" -->/);
  assert.match(
    output,
    /> \[!shotdeck-image\|SECOND\] Deck 原图\n> !\[\[_attachments\/ShotDeck\/small_V2LCECO7\.jpg\]\]\n<!-- shotdeck-image-slot id="SECOND" -->/,
  );
  assert.equal(
    output.split('将 Deck 导出的原图拖到本框内').length - 1,
    1,
  );
});

test('replaces a previously inserted image instead of duplicating it', () => {
  assert.equal(typeof imageUtils.replaceShotImageAtLine, 'function');

  const firstImageLine = SAMPLE.split('\n').findIndex((line) => line.includes('[!shotdeck-image]'));
  const once = imageUtils.replaceShotImageAtLine(
    SAMPLE,
    firstImageLine,
    ['_attachments/ShotDeck/old.jpg'],
  );
  const twice = imageUtils.replaceShotImageAtLine(
    once,
    firstImageLine,
    ['_attachments/ShotDeck/new.jpg'],
  );

  assert.doesNotMatch(twice, /old\.jpg/);
  assert.equal(twice.split('new.jpg').length - 1, 1);
});

test('can fall back to the visible callout order when source lines are unavailable', () => {
  assert.equal(typeof imageUtils.replaceShotImageAtIndex, 'function');

  const output = imageUtils.replaceShotImageAtIndex(
    SAMPLE,
    1,
    ['_attachments/ShotDeck/second.jpg'],
  );

  assert.match(output, /second\.jpg/);
  assert.equal(output.split('将 Deck 导出的原图拖到本框内').length - 1, 1);
});

test('uses the current visible callout order when source line metadata is shared or stale', () => {
  assert.equal(typeof imageUtils.replaceShotImageAtIndex, 'function');

  const afterFirstDrop = imageUtils.replaceShotImageAtLine(
    SAMPLE,
    SAMPLE.split('\n').findIndex((line) => line.includes('[!shotdeck-image]')),
    ['_attachments/ShotDeck/first.jpg'],
  );

  const output = imageUtils.replaceShotImageAtIndex(
    afterFirstDrop,
    1,
    ['_attachments/ShotDeck/second.jpg'],
  );

  assert.match(output, /first\.jpg/);
  assert.match(output, /second\.jpg/);
  assert.equal(output.split('first.jpg').length - 1, 1);
  assert.equal(output.split('second.jpg').length - 1, 1);
});

test('targets a shot by its stable ShotDeck id even when visible callout order changes', () => {
  assert.equal(typeof imageUtils.replaceShotImageById, 'function');

  const output = imageUtils.replaceShotImageById(
    SAMPLE,
    'SECOND',
    ['_attachments/ShotDeck/second-stable.jpg'],
  );

  assert.match(output, /id="FIRST"[\s\S]*?将 Deck 导出的原图拖到本框内/);
  assert.match(output, /id="SECOND"[\s\S]*?second-stable\.jpg/);
  assert.equal(output.split('second-stable.jpg').length - 1, 1);
});

test('wires rendered image cards to copy dropped files into the vault', () => {
  const pluginSource = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'plugin.js'),
    'utf8',
  );

  assert.match(pluginSource, /registerMarkdownPostProcessor/);
  assert.match(pluginSource, /getAvailablePathForAttachment/);
  assert.match(pluginSource, /createBinary/);
  assert.match(pluginSource, /replaceShotImageById\(markdown, shotId/);
  assert.ok(
    pluginSource.indexOf('replaceShotImageById(markdown, shotId')
      < pluginSource.indexOf('replaceShotImageAtLine(markdown, lineStart'),
    'the stable ShotDeck id must be used before source-line and visible-order fallbacks',
  );
  assert.match(pluginSource, /dataset\.calloutMetadata/);
  assert.match(pluginSource, /registerDomEvent\(window, ['"]drop['"]/);
  assert.match(pluginSource, /stopImmediatePropagation\(\)/);
  assert.match(pluginSource, /['"]dragover['"]/);
  assert.match(pluginSource, /['"]drop['"]/);
});
