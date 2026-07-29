const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  createGalleryViewState,
  galleryButtonDelta,
  galleryKeyboardDelta,
  galleryThumbnailIndex,
  galleryWheelAction,
  moveGalleryViewState,
} = require('../src/images');

const pluginSource = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'plugin.js'),
  'utf8',
);
const styles = fs.readFileSync(
  path.join(__dirname, '..', 'styles.css'),
  'utf8',
);

test('registers one global image click viewer for note embeds and image file views', () => {
  assert.match(pluginSource, /Modal/);
  assert.match(pluginSource, /enableImageLightbox:\s*true/);
  assert.match(pluginSource, /registerDomEvent\(document, ['"]click['"]/);
  assert.match(pluginSource, /workspace-leaf-content/);
  assert.match(pluginSource, /new ImageLightboxModal/);
  assert.match(pluginSource, /collectDocumentGallery\(image\)/);
  assert.match(pluginSource, /new ImageLightboxModal\(this\.app, gallery\)/);
});

test('the image viewer supports wheel zoom, pointer drag, reset and escape-close modal behavior', () => {
  assert.match(pluginSource, /['"]wheel['"]/);
  assert.match(pluginSource, /['"]pointerdown['"]/);
  assert.match(pluginSource, /['"]pointermove['"]/);
  assert.match(pluginSource, /['"]dblclick['"]/);
  assert.match(pluginSource, /class ImageLightboxModal extends Modal/);
});

test('the gallery lightbox creates navigation and filmstrip controls', () => {
  assert.match(pluginSource, /shotdeck-lightbox-nav/);
  assert.match(pluginSource, /shotdeck-lightbox-counter/);
  assert.match(pluginSource, /shotdeck-lightbox-filmstrip/);
  assert.match(pluginSource, /shotdeck-lightbox-thumbnail/);
  assert.match(pluginSource, /toggleClass\('is-active'/);
});

test('gallery event actions map every control to the intended navigation or zoom behavior', () => {
  assert.equal(galleryKeyboardDelta('ArrowLeft'), -1);
  assert.equal(galleryKeyboardDelta('ArrowRight'), 1);
  assert.equal(galleryButtonDelta('previous'), -1);
  assert.equal(galleryButtonDelta('next'), 1);
  assert.deepEqual(galleryWheelAction({ deltaY: 20 }), { type: 'navigate', delta: 1 });
  assert.deepEqual(galleryWheelAction({ deltaX: 20, deltaY: 0 }), { type: 'navigate', delta: 1 });
  assert.deepEqual(galleryWheelAction({ deltaY: -20 }), { type: 'navigate', delta: -1 });
  assert.deepEqual(galleryWheelAction({ deltaX: -20, deltaY: 0 }), { type: 'navigate', delta: -1 });
  assert.deepEqual(galleryWheelAction({ deltaY: 20, ctrlKey: true }), { type: 'zoom', delta: 1 });
  assert.deepEqual(galleryWheelAction({ deltaY: -20, metaKey: true }), { type: 'zoom', delta: -1 });
  assert.equal(galleryThumbnailIndex(2, 3), 2);
});

test('gallery view state wraps navigation and resets pan and zoom on image changes', () => {
  const items = [
    { source: 'first.jpg', altText: '第一张' },
    { source: 'second.jpg', altText: '第二张' },
    { source: 'third.jpg', altText: '第三张' },
  ];
  const initial = createGalleryViewState(items, 1);
  const previous = moveGalleryViewState({ ...initial, scale: 2, offsetX: 40, offsetY: -20 }, -1);
  const wrapped = moveGalleryViewState(previous, -1);

  assert.deepEqual(previous, {
    items,
    index: 0,
    source: 'first.jpg',
    altText: '第一张',
    counter: '1 / 3',
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });
  assert.equal(wrapped.index, 2);
  assert.equal(wrapped.source, 'third.jpg');
  assert.equal(wrapped.counter, '3 / 3');
});

test('styles the full-screen image viewer independently of ShotDeck cards', () => {
  assert.match(styles, /\.shotdeck-lightbox-modal/);
  assert.match(styles, /\.shotdeck-lightbox-stage/);
  assert.match(styles, /\.shotdeck-lightbox-image/);
  assert.match(styles, /cursor:\s*zoom-in/);
  assert.match(styles, /\.shotdeck-lightbox-nav/);
  assert.match(styles, /\.shotdeck-lightbox-filmstrip/);
  assert.match(styles, /\.shotdeck-lightbox-thumbnail/);
  assert.match(styles, /\.shotdeck-lightbox-content\s*\{[\s\S]*display:\s*flex/);
  assert.match(styles, /\.shotdeck-lightbox-stage\s*\{[\s\S]*flex:\s*1/);
  assert.match(styles, /\.shotdeck-lightbox-stage\s*\{[\s\S]*min-height:\s*0/);
});

test('the lightbox preserves the source image aspect ratio against theme rules', () => {
  assert.match(styles, /\.shotdeck-lightbox-image\s*\{[\s\S]*width:\s*auto\s*!important/);
  assert.match(styles, /\.shotdeck-lightbox-image\s*\{[\s\S]*height:\s*auto\s*!important/);
  assert.match(styles, /\.shotdeck-lightbox-image\s*\{[\s\S]*aspect-ratio:\s*auto\s*!important/);
  assert.match(styles, /\.shotdeck-lightbox-image\s*\{[\s\S]*rotate:\s*none\s*!important/);
});
