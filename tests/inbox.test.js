const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  captureBlock,
  extractCaptureBlocks,
  latestProcessedTargetPath,
  processInboxContent,
  remapSettingsAfterRename,
} = require('../src/inbox');

function fixture(name) {
  return fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');
}

test('extracts one or more complete ShotDeck capture blocks', () => {
  const content = `Inbox header\n\n${captureBlock(fixture('back-to-black-1.html'))}\n\n${captureBlock(fixture('back-to-black-2.html'))}`;
  const blocks = extractCaptureBlocks(content);

  assert.equal(blocks.length, 2);
  assert.match(blocks[0].html, /small_YV9XGDC7/);
  assert.match(blocks[1].html, /small_EOCDBMKH/);
});

test('removes only captures handled successfully', async () => {
  const first = captureBlock(fixture('back-to-black-1.html'));
  const second = captureBlock(fixture('back-to-black-2.html'));
  const content = `Keep this note\n\n${first}\n\n${second}\n`;
  const result = await processInboxContent(content, async (html) => {
    if (html.includes('EOCDBMKH')) throw new Error('temporary failure');
    return 'processed';
  });

  assert.equal(result.processed.length, 1);
  assert.equal(result.errors.length, 1);
  assert.match(result.remaining, /Keep this note/);
  assert.doesNotMatch(result.remaining, /YV9XGDC7/);
  assert.match(result.remaining, /EOCDBMKH/);
});

test('keeps malformed or incomplete data untouched', async () => {
  const incomplete = '<!-- shotdeck-capture:start -->\n<div>unfinished</div>';
  let calls = 0;
  const result = await processInboxContent(incomplete, async () => { calls += 1; });

  assert.equal(calls, 0);
  assert.equal(result.remaining, incomplete);
  assert.equal(result.processed.length, 0);
});

test('identifies the last updated film note after inbox processing', () => {
  const processed = [
    { value: { targetPath: 'ShotDeck/Film A.md' } },
    { value: { targetPath: 'ShotDeck/Film B.md' } },
  ];

  assert.equal(latestProcessedTargetPath(processed), 'ShotDeck/Film B.md');
  assert.equal(latestProcessedTargetPath([]), '');
});

test('opens the processed film note when Web Clipper leaves the inbox active', () => {
  const pluginSource = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'plugin.js'),
    'utf8',
  );

  assert.match(pluginSource, /latestProcessedTargetPath/);
  assert.match(pluginSource, /getActiveFile\(\)/);
  assert.match(pluginSource, /getLeaf\(false\)\.openFile/);
});

test('keeps Inbox and library settings aligned when an ancestor folder is renamed', () => {
  const settings = {
    inboxPath: 'Creative/References/ShotDeck/_Inbox/ShotDeck Inbox.md',
    libraryFolder: 'Creative/References/ShotDeck/Film Library',
  };

  const result = remapSettingsAfterRename(
    settings,
    'Creative/References',
    'Creative/Inspiration',
  );

  assert.equal(result.changed, true);
  assert.equal(
    result.settings.inboxPath,
    'Creative/Inspiration/ShotDeck/_Inbox/ShotDeck Inbox.md',
  );
  assert.equal(
    result.settings.libraryFolder,
    'Creative/Inspiration/ShotDeck/Film Library',
  );
});

test('registers a vault rename listener that persists remapped paths', () => {
  const pluginSource = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'plugin.js'),
    'utf8',
  );

  assert.match(pluginSource, /vault\.on\('rename'/);
  assert.match(pluginSource, /remapSettingsAfterRename/);
  assert.match(pluginSource, /handlePathRename/);
});
