const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

let startupUtils = {};
try {
  startupUtils = require('../src/startup');
} catch (_error) {
  // The first TDD run intentionally reaches this branch before src/startup.js exists.
}

test('a maintenance failure is reported without rejecting plugin startup', async () => {
  assert.equal(typeof startupUtils.runStartupTask, 'function');
  const errors = [];
  const failure = new Error('broken note');

  const result = await startupUtils.runStartupTask(
    'normalize library',
    async () => { throw failure; },
    (...args) => errors.push(args),
  );

  assert.equal(result.ok, false);
  assert.equal(result.error, failure);
  assert.equal(errors.length, 1);
  assert.match(errors[0][0], /normalize library/);
});

test('the built plugin exports a loadable Obsidian plugin class', () => {
  const originalLoad = Module._load;
  const obsidianMock = {
    MarkdownRenderChild: class {},
    Modal: class {},
    Notice: class {},
    Plugin: class {},
    PluginSettingTab: class {},
    Setting: class {},
    TFile: class {},
    normalizePath: (value) => value,
  };

  try {
    Module._load = function load(request, parent, isMain) {
      if (request === 'obsidian') return obsidianMock;
      return originalLoad.call(this, request, parent, isMain);
    };
    delete require.cache[require.resolve('../main.js')];
    const PluginClass = require('../main.js');
    assert.equal(typeof PluginClass, 'function');
  } finally {
    Module._load = originalLoad;
  }
});
