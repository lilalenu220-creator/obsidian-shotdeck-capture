const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');

test('keeps core fields inset and vertically compact', () => {
  assert.match(css, /shotdeck-core[^}]+callout-content[^}]*\{[^}]*padding:\s*0\s+0\.8rem/s);
  assert.match(css, /shotdeck-core[^}]+callout-content li[^}]*\{[^}]*padding:\s*0\.32rem/s);
  assert.match(css, /shotdeck-image[^}]+callout-content p[^}]*\{[^}]*margin:\s*0\.15rem\s+0/s);
});

test('uses compact emphasized strips for tags and full parameters', () => {
  assert.match(css, /shotdeck-tags[^}]*\{[^}]*background:\s*var\(--shotdeck-strip-bg\)/s);
  assert.match(css, /shotdeck-tags[^}]+callout-content[^}]*\{[^}]*font-size:\s*0\.86em/s);
  assert.match(css, /shotdeck-full[^}]*\{[^}]*background:\s*var\(--shotdeck-strip-bg\)/s);
});

test('renders expanded full technical parameters in two columns', () => {
  assert.match(
    css,
    /shotdeck-full[^}]+callout-content ul[^}]*\{[^}]*display:\s*grid\s*!important;[^}]*grid-template-columns:\s*repeat\(2,/s,
  );
});

test('shows when a Deck image card is ready to receive a dropped file', () => {
  assert.match(css, /shotdeck-image[^}]+is-shotdeck-drop-ready[^}]*\{[^}]*cursor:\s*copy/s);
  assert.match(css, /shotdeck-image[^}]+is-shotdeck-drag-over[^}]*\{[^}]*border-color:\s*var\(--interactive-accent\)/s);
});
