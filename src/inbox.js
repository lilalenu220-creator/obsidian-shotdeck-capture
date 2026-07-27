const CAPTURE_START = '<!-- shotdeck-capture:start -->';
const CAPTURE_END = '<!-- shotdeck-capture:end -->';

function captureBlock(html) {
  return `${CAPTURE_START}\n${String(html || '').trim()}\n${CAPTURE_END}`;
}

function extractCaptureBlocks(content) {
  const source = String(content || '');
  const blocks = [];
  let cursor = 0;

  while (cursor < source.length) {
    const start = source.indexOf(CAPTURE_START, cursor);
    if (start < 0) break;
    const htmlStart = start + CAPTURE_START.length;
    const endMarker = source.indexOf(CAPTURE_END, htmlStart);
    if (endMarker < 0) break;
    const end = endMarker + CAPTURE_END.length;

    blocks.push({
      start,
      end,
      raw: source.slice(start, end),
      html: source.slice(htmlStart, endMarker).trim(),
    });
    cursor = end;
  }

  return blocks;
}

async function processInboxContent(content, handler) {
  const source = String(content || '');
  const blocks = extractCaptureBlocks(source);
  const processed = [];
  const errors = [];
  const remainingParts = [];
  let cursor = 0;

  for (const block of blocks) {
    remainingParts.push(source.slice(cursor, block.start));
    try {
      const value = await handler(block.html);
      processed.push({ block, value });
    } catch (error) {
      errors.push({ block, error });
      remainingParts.push(block.raw);
    }
    cursor = block.end;
  }

  remainingParts.push(source.slice(cursor));
  return {
    remaining: remainingParts.join(''),
    processed,
    errors,
  };
}

function latestProcessedTargetPath(processed) {
  for (let index = (processed || []).length - 1; index >= 0; index -= 1) {
    const targetPath = processed[index]?.value?.targetPath;
    if (targetPath) return targetPath;
  }
  return '';
}

function remapDescendantPath(currentPath, oldPath, newPath) {
  const current = String(currentPath || '').replace(/\\/g, '/').replace(/\/$/, '');
  const oldPrefix = String(oldPath || '').replace(/\\/g, '/').replace(/\/$/, '');
  const newPrefix = String(newPath || '').replace(/\\/g, '/').replace(/\/$/, '');
  if (!current || !oldPrefix || !newPrefix) return current;
  if (current === oldPrefix) return newPrefix;
  if (current.startsWith(`${oldPrefix}/`)) {
    return `${newPrefix}${current.slice(oldPrefix.length)}`;
  }
  return current;
}

function remapSettingsAfterRename(settings, oldPath, newPath) {
  const next = { ...settings };
  next.inboxPath = remapDescendantPath(settings.inboxPath, oldPath, newPath);
  next.libraryFolder = remapDescendantPath(settings.libraryFolder, oldPath, newPath);
  return {
    changed: next.inboxPath !== settings.inboxPath
      || next.libraryFolder !== settings.libraryFolder,
    settings: next,
  };
}

module.exports = {
  CAPTURE_END,
  CAPTURE_START,
  captureBlock,
  extractCaptureBlocks,
  latestProcessedTargetPath,
  processInboxContent,
  remapSettingsAfterRename,
};
