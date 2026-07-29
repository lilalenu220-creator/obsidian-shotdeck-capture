const IMAGE_CALLOUT = /^> \[!shotdeck-image(?:\|([^\]]+))?\](?:\s.*)?$/;
const IMAGE_SLOT = /^<!-- shotdeck-image-slot\b/;
const SHOT_START = /^<!-- shotdeck-shot:start\b/;
const SHOT_END = /^<!-- shotdeck-shot:end\b/;
const ID_ATTRIBUTE = /\bid="([^"]+)"/;

function normalizeAttachmentPath(filePath) {
  return String(filePath || '')
    .replace(/\\/g, '/')
    .replace(/\]/g, '\\]')
    .trim();
}

function imageSections(lines) {
  const sections = [];

  for (let header = 0; header < lines.length; header += 1) {
    if (!IMAGE_CALLOUT.test(lines[header])) continue;

    let start = header;
    while (start > 0 && !SHOT_START.test(lines[start])) start -= 1;
    if (!SHOT_START.test(lines[start])) start = header;

    let slot = header + 1;
    while (
      slot < lines.length
      && !IMAGE_SLOT.test(lines[slot])
      && !SHOT_END.test(lines[slot])
      && !SHOT_START.test(lines[slot])
    ) slot += 1;

    if (slot < lines.length && IMAGE_SLOT.test(lines[slot])) {
      const metadataId = lines[header].match(IMAGE_CALLOUT)?.[1]?.trim();
      const slotId = lines[slot].match(ID_ATTRIBUTE)?.[1]?.trim();
      const startId = lines[start].match(ID_ATTRIBUTE)?.[1]?.trim();
      sections.push({
        start,
        header,
        slot,
        id: metadataId || slotId || startId || '',
      });
    }
  }

  return sections;
}

function replaceSection(markdown, section, attachmentPaths) {
  const newline = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const embeds = attachmentPaths
    .map(normalizeAttachmentPath)
    .filter(Boolean)
    .map((filePath) => `> ![[${filePath}]]`);

  if (embeds.length === 0) return markdown;

  lines.splice(
    section.header,
    section.slot - section.header,
    section.id
      ? `> [!shotdeck-image|${section.id}] Deck 原图`
      : '> [!shotdeck-image] Deck 原图',
    ...embeds,
  );
  return lines.join(newline);
}

function replaceShotImageById(markdown, shotId, attachmentPaths) {
  const id = String(shotId || '').trim();
  if (!id) throw new Error('当前镜头缺少稳定的 ShotDeck ID');

  const lines = String(markdown || '').split(/\r?\n/);
  const section = imageSections(lines).find((candidate) => candidate.id === id);
  if (!section) throw new Error(`无法定位 ShotDeck 镜头：${id}`);
  return replaceSection(String(markdown || ''), section, attachmentPaths);
}

function replaceShotImageAtLine(markdown, lineNumber, attachmentPaths) {
  const lines = String(markdown || '').split(/\r?\n/);
  const sections = imageSections(lines);
  if (sections.length === 0) throw new Error('当前笔记中没有可用的 Deck 原图位置');

  const targetLine = Number.isFinite(lineNumber) ? lineNumber : 0;
  const containing = sections.find((section) => (
    targetLine >= section.start && targetLine <= section.slot
  ));
  const section = containing || sections.reduce((nearest, candidate) => (
    Math.abs(candidate.header - targetLine) < Math.abs(nearest.header - targetLine)
      ? candidate
      : nearest
  ));

  return replaceSection(String(markdown || ''), section, attachmentPaths);
}

function replaceShotImageAtIndex(markdown, index, attachmentPaths) {
  const lines = String(markdown || '').split(/\r?\n/);
  const sections = imageSections(lines);
  const section = sections[index];
  if (!section) throw new Error('无法定位你拖入图片的镜头');
  return replaceSection(String(markdown || ''), section, attachmentPaths);
}

function galleryItem(image) {
  const source = image?.currentSrc || image?.src || '';
  return { source, altText: image?.alt || '' };
}

function collectDocumentGallery(activeImage) {
  const activeItem = galleryItem(activeImage);
  const activeCallout = activeImage?.closest?.('.callout[data-callout="shotdeck-image"]');
  const galleryScope = activeImage?.closest?.('.workspace-leaf-content');
  const images = Array.from(galleryScope?.querySelectorAll?.('img') || []);
  const items = images
    .filter((image) => !image.closest?.('.shotdeck-lightbox-modal, .image-toolkit-view-container'))
    .filter((image) => {
      const imageCallout = image.closest?.('.callout[data-callout="shotdeck-image"]');
      return activeCallout ? Boolean(imageCallout) : !imageCallout;
    })
    .map((image) => ({ image, item: galleryItem(image) }))
    .filter(({ item }) => Boolean(item.source));

  const index = items.findIndex(({ image }) => image === activeImage);
  if (index < 0) return { items: [activeItem], index: 0 };
  return { items: items.map(({ item }) => item), index };
}

function moveGalleryIndex(currentIndex, delta, length) {
  if (!Number.isInteger(length) || length <= 0) return 0;
  const current = Number.isFinite(currentIndex) ? Math.trunc(currentIndex) : 0;
  const movement = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return ((current + movement) % length + length) % length;
}

function createGalleryViewState(items, index) {
  const galleryItems = Array.isArray(items) ? items : [];
  const currentIndex = moveGalleryIndex(index, 0, galleryItems.length);
  const item = galleryItems[currentIndex] || { source: '', altText: '' };
  return {
    items: galleryItems,
    index: currentIndex,
    source: item.source || '',
    altText: item.altText || '',
    counter: `${galleryItems.length ? currentIndex + 1 : 0} / ${galleryItems.length}`,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  };
}

function moveGalleryViewState(state, delta) {
  const items = Array.isArray(state?.items) ? state.items : [];
  return createGalleryViewState(items, moveGalleryIndex(state?.index, delta, items.length));
}

function galleryKeyboardDelta(key) {
  if (key === 'ArrowLeft') return -1;
  if (key === 'ArrowRight') return 1;
  return 0;
}

function galleryButtonDelta(action) {
  if (action === 'previous') return -1;
  if (action === 'next') return 1;
  return 0;
}

function galleryWheelAction({ deltaX = 0, deltaY = 0, ctrlKey = false, metaKey = false } = {}) {
  const primaryDelta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
  const delta = primaryDelta < 0 ? -1 : primaryDelta > 0 ? 1 : 0;
  if (ctrlKey || metaKey) return { type: 'zoom', delta };
  return delta ? { type: 'navigate', delta } : { type: 'none', delta: 0 };
}

function galleryThumbnailIndex(index, length) {
  return Number.isInteger(index) && index >= 0 && index < length ? index : null;
}

module.exports = {
  collectDocumentGallery,
  createGalleryViewState,
  galleryButtonDelta,
  galleryKeyboardDelta,
  galleryThumbnailIndex,
  galleryWheelAction,
  moveGalleryIndex,
  moveGalleryViewState,
  replaceShotImageById,
  replaceShotImageAtIndex,
  replaceShotImageAtLine,
};
