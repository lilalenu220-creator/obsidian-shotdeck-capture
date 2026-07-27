const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const template = fs.readFileSync(
  path.join(__dirname, '..', 'web-clipper-template.md'),
  'utf8',
);

test('captures film identity only from the open ShotDeck modal title', () => {
  assert.match(template, /selectorHtml:#shotModalTitle/);
  assert.match(template, /selectorHtml:#hero/);
  assert.match(template, /selectorHtml:#shot_details/);
  assert.doesNotMatch(template, /selectorHtml:a\[href\*="#\/movie\/"\]/);
  assert.doesNotMatch(template, /selectorHtml:a\[href\*="#\/year\/"\]/);
});
