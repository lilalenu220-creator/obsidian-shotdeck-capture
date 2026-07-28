const {
  CORE_FIELDS,
  FILM_FIELDS,
  FULL_FIELDS,
  fieldLabel,
} = require('./schema');

const RESERVED_SHOT_FIELDS = new Set([
  ...FILM_FIELDS,
  ...CORE_FIELDS,
  ...FULL_FIELDS,
  'Tags',
  'Shot Time',
  'Time of Day',
  'Interior/Exterior',
]);

function markdownValue(value) {
  return String(value || '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function commentAttribute(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/--/g, '—');
}

function fieldItems(fields, names) {
  return names
    .filter((name) => fields[name])
    .map((name) => `> - **${fieldLabel(name)}**<br>${markdownValue(fields[name])}`);
}

function renderFilmInfo(fields) {
  const items = fieldItems(fields, FILM_FIELDS);
  return [
    '<!-- shotdeck-film-info:start -->',
    '> [!shotdeck-film]',
    ...items,
    '<!-- shotdeck-film-info:end -->',
  ].join('\n');
}

function renderTags(fields) {
  if (!fields.Tags) return '';
  return [
    '> [!shotdeck-tags]',
    `> **TAGS** ${markdownValue(fields.Tags)}`,
  ].join('\n');
}

function renderCore(fields) {
  const items = fieldItems(fields, CORE_FIELDS);
  if (items.length === 0) return '';
  return ['> [!shotdeck-core]', ...items].join('\n');
}

function renderFull(fields) {
  const renderedFields = { ...fields };
  const timeSpace = [fields['Time of Day'], fields['Interior/Exterior']]
    .filter(Boolean)
    .map(markdownValue)
    .join(' · ');
  if (timeSpace) renderedFields['Time / Space'] = timeSpace;
  const unknownFields = Object.keys(fields).filter((name) => !RESERVED_SHOT_FIELDS.has(name));
  const names = [...FULL_FIELDS, ...unknownFields];
  const items = fieldItems(renderedFields, names);
  if (items.length === 0) return '';
  return ['> [!shotdeck-full]- 完整技术参数', ...items].join('\n');
}

function fallbackShotId(shot) {
  const source = [
    shot.film,
    shot.year,
    shot.fields['Shot Time'],
    shot.fields.Tags,
    shot.fields['Frame Size'],
  ].join('|');
  let hash = 2166136261;
  for (const character of source) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return `AUTO-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

function shotIdentity(shot) {
  return shot.shotId || fallbackShotId(shot);
}

function renderShotBlock(shot) {
  const id = shotIdentity(shot);
  const time = markdownValue(shot.fields['Shot Time']) || '未标时间';
  const parts = [
    `<!-- shotdeck-shot:start id="${commentAttribute(id)}" -->`,
    `## 镜头 ${time}`,
    `<!-- shotdeck-source id="${commentAttribute(id)}" image-url="${commentAttribute(shot.imageUrl)}" -->`,
    [
      `> [!shotdeck-image|${commentAttribute(id)}] Deck 原图`,
      '> 将 Deck 导出的原图拖到本框内；放入图片后可删除这句提示。',
    ].join('\n'),
    `<!-- shotdeck-image-slot id="${commentAttribute(id)}" -->`,
    renderTags(shot.fields),
    renderCore(shot.fields),
    renderFull(shot.fields),
    `<!-- shotdeck-shot:end id="${commentAttribute(id)}" -->`,
  ];

  return parts.filter(Boolean).join('\n\n');
}

function renderFilmDocument(shot) {
  return [
    renderFilmInfo(shot.fields),
    '<!-- shotdeck-shots:start -->',
    renderShotBlock(shot),
    '<!-- shotdeck-shots:end -->',
    '',
  ].join('\n\n');
}

module.exports = {
  renderFilmDocument,
  renderFilmInfo,
  renderShotBlock,
  shotIdentity,
};
