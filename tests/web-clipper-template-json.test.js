const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const templatePath = path.join(
  __dirname,
  '..',
  'templates',
  'ShotDeck-Quick-Capture.json',
);

test('provides an importable ShotDeck Quick Capture template', () => {
  const template = JSON.parse(readFileSync(templatePath, 'utf8'));

  assert.equal(template.schemaVersion, '0.1.0');
  assert.equal(template.name, 'ShotDeck — Quick Capture');
  assert.equal(template.behavior, 'append-specific');
  assert.equal(template.noteNameFormat, 'ShotDeck Inbox');
  assert.equal(template.path, 'ShotDeck/_Inbox');
  assert.deepEqual(template.properties, []);
  assert.deepEqual(template.triggers, ['https://shotdeck.com/']);
  assert.equal(Object.hasOwn(template, 'vault'), false);

  assert.match(template.noteContentFormat, /<!-- shotdeck-capture:start -->/);
  assert.match(template.noteContentFormat, /<!-- shotdeck-capture:end -->/);
  assert.match(template.noteContentFormat, /\{\{selectorHtml:#shotModalTitle\}\}/);
  assert.match(template.noteContentFormat, /\{\{selectorHtml:#hero\}\}/);
  assert.match(template.noteContentFormat, /\{\{selectorHtml:#shot_details\}\}/);

  const variables = template.noteContentFormat.match(/\{\{[^}]+\}\}/g) || [];
  assert.deepEqual(variables, [
    '{{selectorHtml:#shotModalTitle}}',
    '{{selectorHtml:#hero}}',
    '{{selectorHtml:#shot_details}}',
  ]);
});
