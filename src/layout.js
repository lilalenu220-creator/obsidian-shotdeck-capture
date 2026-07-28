const { CORE_FIELDS, FILM_FIELDS, FULL_FIELDS } = require('./schema');

const KNOWN_FIELDS = [...new Set([...FILM_FIELDS, ...CORE_FIELDS, ...FULL_FIELDS])]
  .sort((a, b) => b.length - a.length);

const CALLOUT_PATTERN = (kind) => new RegExp(
  `^> \\[!shotdeck-${kind}\\][^\\r\\n]*(?:\\r?\\n|$)(?:^> - \\*\\*[^\\r\\n]*(?:\\r?\\n|$))*`,
  'm',
);

function fieldNameFromItem(item) {
  const match = item.match(/^> - \*\*(.+?)\*\*<br>/);
  if (!match) return '';
  const label = match[1].trim();
  return KNOWN_FIELDS.find((name) => label.startsWith(`${name} /`))
    || label.split(' / ')[0].trim();
}

function readItems(callout) {
  const items = new Map();
  for (const line of String(callout || '').split(/\r?\n/)) {
    if (!line.startsWith('> - **')) continue;
    const name = fieldNameFromItem(line);
    if (name && !items.has(name)) items.set(name, line);
  }
  return items;
}

function renderCallout(header, items, order, includeUnknown = false) {
  const known = new Set(order);
  const lines = order.filter((name) => items.has(name)).map((name) => items.get(name));
  if (includeUnknown) {
    for (const [name, line] of items) {
      if (!known.has(name)) lines.push(line);
    }
  }
  return [header, ...lines].join('\n');
}

function keepTrailingNewline(original, replacement) {
  return /\r?\n$/.test(original) ? `${replacement}\n` : replacement;
}

function normalizeFilmBlock(block) {
  const pattern = CALLOUT_PATTERN('film');
  const match = block.match(pattern);
  if (!match) return block;
  const items = readItems(match[0]);
  const replacement = renderCallout('> [!shotdeck-film]', items, FILM_FIELDS, true);
  return block.replace(pattern, (original) => keepTrailingNewline(original, replacement));
}

function normalizeShotBlock(block) {
  const corePattern = CALLOUT_PATTERN('core');
  const fullPattern = CALLOUT_PATTERN('full');
  const coreMatch = block.match(corePattern);
  const fullMatch = block.match(fullPattern);
  if (!coreMatch && !fullMatch) return block;

  const allItems = new Map([
    ...readItems(coreMatch?.[0]),
    ...readItems(fullMatch?.[0]),
  ]);
  const ordered = new Set([...CORE_FIELDS, ...FULL_FIELDS]);
  const fullNames = [
    ...FULL_FIELDS,
    ...Array.from(allItems.keys()).filter((name) => !ordered.has(name)),
  ];

  let output = block;
  const shotId = block.match(/<!-- shotdeck-shot:start\b[^>]*\bid="([^"]+)"/)?.[1];
  if (shotId) {
    output = output.replace(
      /^> \[!shotdeck-image(?:\|[^\]]+)?\](.*)$/m,
      `> [!shotdeck-image|${shotId}]$1`,
    );
  }
  if (coreMatch) {
    output = output.replace(corePattern, (original) => keepTrailingNewline(
      original,
      renderCallout('> [!shotdeck-core]', allItems, CORE_FIELDS),
    ));
  }
  if (fullMatch) {
    output = output.replace(fullPattern, (original) => keepTrailingNewline(
      original,
      renderCallout('> [!shotdeck-full]- 完整技术参数', allItems, fullNames),
    ));
  }
  return output;
}

function normalizeDocumentLayout(markdown) {
  let output = String(markdown || '');
  if (!output.includes('<!-- shotdeck-film-info:start -->')) return output;

  output = output.replace(
    /<!-- shotdeck-film-info:start -->[\s\S]*?<!-- shotdeck-film-info:end -->/,
    normalizeFilmBlock,
  );
  output = output.replace(
    /<!-- shotdeck-shot:start\b[\s\S]*?<!-- shotdeck-shot:end\b[^>]*-->/g,
    normalizeShotBlock,
  );
  return output;
}

module.exports = { normalizeDocumentLayout };
