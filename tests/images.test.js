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

function image(source, alt, options = {}) {
  return {
    leaf: options.leaf || null,
    src: source,
    currentSrc: options.currentSrc || '',
    alt,
    closest(selector) {
      if (selector === '.shotdeck-lightbox-modal, .image-toolkit-view-container') {
        return options.excluded ? {} : null;
      }
      if (selector === '.callout[data-callout="shotdeck-image"]') {
        return options.deckCallout || null;
      }
      if (selector === '.workspace-leaf-content') {
        return this.leaf;
      }
      return null;
    },
  };
}

function documentFixture(images) {
  return {
    querySelectorAll(selector) {
      assert.equal(selector, 'img');
      return images;
    },
  };
}

test('collects Deck images in document order and keeps the clicked image index', () => {
  assert.equal(typeof imageUtils.collectDocumentGallery, 'function');

  const callout = {};
  const first = image('deck-first-fallback.jpg', '第一镜', { currentSrc: 'deck-first.jpg', deckCallout: callout });
  const clicked = image('deck-second.jpg', '第二镜', { deckCallout: callout });
  const third = image('deck-third.jpg', '第三镜', { deckCallout: callout });
  const normal = image('normal.jpg', '普通图');
  const leaf = documentFixture([normal, first, clicked, third]);
  [normal, first, clicked, third].forEach((item) => { item.leaf = leaf; });
  const active = Object.assign(clicked, { ownerDocument: leaf });

  assert.deepEqual(imageUtils.collectDocumentGallery(active), {
    items: [
      { source: 'deck-first.jpg', altText: '第一镜' },
      { source: 'deck-second.jpg', altText: '第二镜' },
      { source: 'deck-third.jpg', altText: '第三镜' },
    ],
    index: 1,
  });
});

test('collects only normal document images outside Deck callouts and excludes viewer tooling', () => {
  assert.equal(typeof imageUtils.collectDocumentGallery, 'function');

  const callout = {};
  const first = image('normal-first.jpg', '普通一');
  const deck = image('deck.jpg', 'Deck', { deckCallout: callout });
  const clicked = image('normal-second.jpg', '普通二');
  const lightbox = image('viewer.jpg', '查看器', { excluded: true });
  const toolkit = image('toolkit.jpg', '工具', { excluded: true });
  const leaf = documentFixture([first, deck, clicked, lightbox, toolkit]);
  [first, deck, clicked, lightbox, toolkit].forEach((item) => { item.leaf = leaf; });
  const active = Object.assign(clicked, { ownerDocument: leaf });

  assert.deepEqual(imageUtils.collectDocumentGallery(active), {
    items: [
      { source: 'normal-first.jpg', altText: '普通一' },
      { source: 'normal-second.jpg', altText: '普通二' },
    ],
    index: 1,
  });
});

test('collects images only from the clicked rendered document leaf', () => {
  assert.equal(typeof imageUtils.collectDocumentGallery, 'function');

  const leftLeaf = documentFixture([]);
  const rightLeaf = documentFixture([]);
  const leftFirst = image('left-first.jpg', '左一', { leaf: leftLeaf });
  const clicked = image('left-second.jpg', '左二', { leaf: leftLeaf });
  const rightImage = image('right-only.jpg', '右一', { leaf: rightLeaf });
  leftLeaf.querySelectorAll = () => [leftFirst, clicked];
  rightLeaf.querySelectorAll = () => [rightImage];
  clicked.ownerDocument = documentFixture([leftFirst, clicked, rightImage]);

  assert.deepEqual(imageUtils.collectDocumentGallery(clicked), {
    items: [
      { source: 'left-first.jpg', altText: '左一' },
      { source: 'left-second.jpg', altText: '左二' },
    ],
    index: 1,
  });
});

test('falls back to the clicked image when it has no rendered document container', () => {
  const active = image('outside.jpg', '单图');
  const other = image('other-leaf.jpg', '另一分栏');
  active.ownerDocument = documentFixture([active, other]);

  assert.deepEqual(imageUtils.collectDocumentGallery(active), {
    items: [{ source: 'outside.jpg', altText: '单图' }],
    index: 0,
  });
});

test('falls back to a one-image gallery and wraps gallery indexes safely', () => {
  assert.equal(typeof imageUtils.collectDocumentGallery, 'function');
  assert.equal(typeof imageUtils.moveGalleryIndex, 'function');

  const active = image('only.jpg', '唯一图');
  active.leaf = documentFixture([]);
  assert.deepEqual(imageUtils.collectDocumentGallery(active), {
    items: [{ source: 'only.jpg', altText: '唯一图' }],
    index: 0,
  });
  assert.equal(imageUtils.moveGalleryIndex(0, -1, 3), 2);
  assert.equal(imageUtils.moveGalleryIndex(2, 1, 3), 0);
  assert.equal(imageUtils.moveGalleryIndex(1, 7, 3), 2);
  assert.equal(imageUtils.moveGalleryIndex(1, 1, 0), 0);
  assert.equal(imageUtils.moveGalleryIndex(1, 1, Number.NaN), 0);
});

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
