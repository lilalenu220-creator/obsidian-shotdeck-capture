const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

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
});

test('the image viewer supports wheel zoom, pointer drag, reset and escape-close modal behavior', () => {
  assert.match(pluginSource, /['"]wheel['"]/);
  assert.match(pluginSource, /['"]pointerdown['"]/);
  assert.match(pluginSource, /['"]pointermove['"]/);
  assert.match(pluginSource, /['"]dblclick['"]/);
  assert.match(pluginSource, /class ImageLightboxModal extends Modal/);
});

test('styles the full-screen image viewer independently of ShotDeck cards', () => {
  assert.match(styles, /\.shotdeck-lightbox-modal/);
  assert.match(styles, /\.shotdeck-lightbox-stage/);
  assert.match(styles, /\.shotdeck-lightbox-image/);
  assert.match(styles, /cursor:\s*zoom-in/);
});

test('the lightbox preserves the source image aspect ratio against theme rules', () => {
  assert.match(styles, /\.shotdeck-lightbox-image\s*\{[\s\S]*width:\s*auto\s*!important/);
  assert.match(styles, /\.shotdeck-lightbox-image\s*\{[\s\S]*height:\s*auto\s*!important/);
  assert.match(styles, /\.shotdeck-lightbox-image\s*\{[\s\S]*aspect-ratio:\s*auto\s*!important/);
  assert.match(styles, /\.shotdeck-lightbox-image\s*\{[\s\S]*rotate:\s*none\s*!important/);
});
