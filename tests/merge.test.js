const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { parseShotDeckHtml } = require('../src/parser');
const { mergeShotIntoDocument, filmFileName } = require('../src/merge');

function fixture(name) {
  return fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
}

function shot(name) {
  return parseShotDeckHtml(fixture(name));
}

function occurrences(text, needle) {
  return text.split(needle).length - 1;
}

test('creates the first film document', () => {
  const result = mergeShotIntoDocument('', shot('back-to-black-1.html'));

  assert.equal(result.created, true);
  assert.equal(result.duplicate, false);
  assert.match(result.markdown, /^<!-- shotdeck-film-info:start -->/);
  assert.equal(occurrences(result.markdown, 'shotdeck-shot:start'), 1);
});

test('appends a second shot below the first full-parameters block', () => {
  const first = mergeShotIntoDocument('', shot('back-to-black-1.html')).markdown;
  const result = mergeShotIntoDocument(first, shot('back-to-black-2.html'));

  assert.equal(result.created, false);
  assert.equal(result.duplicate, false);
  assert.equal(occurrences(result.markdown, 'shotdeck-shot:start'), 2);
  assert.equal(occurrences(result.markdown, 'Director / 导演'), 1);
  assert.equal(occurrences(result.markdown, 'shotdeck-film-info:start'), 1);
  assert.ok(result.markdown.indexOf('id="EOCDBMKH"') > result.markdown.indexOf('id="YV9XGDC7"'));
});

test('does not append the same ShotDeck image twice', () => {
  const first = mergeShotIntoDocument('', shot('back-to-black-1.html')).markdown;
  const result = mergeShotIntoDocument(first, shot('back-to-black-1.html'));

  assert.equal(result.duplicate, true);
  assert.equal(result.markdown, first);
  assert.equal(occurrences(result.markdown, 'shotdeck-shot:start'), 1);
});

test('fills missing film fields without overwriting existing values or user notes', () => {
  const firstShot = shot('back-to-black-1.html');
  let existing = mergeShotIntoDocument('', firstShot).markdown;
  existing = existing.replace('<!-- shotdeck-shots:end -->', '我的镜头批注\n\n<!-- shotdeck-shots:end -->');

  const secondShot = shot('back-to-black-2.html');
  secondShot.fields['Costume Designer'] = 'New Costume Designer';
  secondShot.fields.Director = 'Wrong Replacement';
  const result = mergeShotIntoDocument(existing, secondShot);

  assert.match(result.markdown, /Costume Designer \/ 服装设计\*\*<br>New Costume Designer/);
  assert.match(result.markdown, /Director \/ 导演\*\*<br>Sam Taylor-Johnson/);
  assert.doesNotMatch(result.markdown, /Wrong Replacement/);
  assert.match(result.markdown, /我的镜头批注/);
});

test('normalizes unsafe film names to one stable Windows filename', () => {
  assert.equal(filmFileName('  Back\u00a0 to   Black: Director Cut  ', '2024'), 'Back to Black - Director Cut (2024).md');
});
