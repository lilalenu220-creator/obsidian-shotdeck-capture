const { FILM_FIELDS, fieldLabel } = require('./schema');
const {
  renderFilmDocument,
  renderFilmInfo,
  renderShotBlock,
  shotIdentity,
} = require('./renderer');

const FILM_INFO_PATTERN = /<!-- shotdeck-film-info:start -->[\s\S]*?<!-- shotdeck-film-info:end -->/;
const SHOTS_END = '<!-- shotdeck-shots:end -->';

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseExistingFilmFields(markdown) {
  const block = String(markdown || '').match(FILM_INFO_PATTERN)?.[0] || '';
  const fields = {};

  for (const field of FILM_FIELDS) {
    const label = escapeRegExp(fieldLabel(field));
    const match = block.match(new RegExp(`> - \\*\\*${label}\\*\\*<br>([^\\n]*)`));
    if (match && match[1].trim()) fields[field] = match[1].trim();
  }

  return fields;
}

function mergeFilmInfo(markdown, incomingFields) {
  const existingFields = parseExistingFilmFields(markdown);
  const mergedFields = { ...incomingFields, ...existingFields };
  const filmInfo = renderFilmInfo(mergedFields);

  if (FILM_INFO_PATTERN.test(markdown)) {
    return markdown.replace(FILM_INFO_PATTERN, filmInfo);
  }

  const firstHeadingEnd = markdown.indexOf('\n');
  if (firstHeadingEnd >= 0) {
    return `${markdown.slice(0, firstHeadingEnd)}\n\n${filmInfo}${markdown.slice(firstHeadingEnd)}`;
  }
  return `${markdown}\n\n${filmInfo}`;
}

function hasShot(markdown, id) {
  const marker = `<!-- shotdeck-shot:start id="${id}" -->`;
  return String(markdown || '').includes(marker);
}

function mergeShotIntoDocument(existingMarkdown, shot) {
  if (!String(existingMarkdown || '').trim()) {
    return {
      markdown: renderFilmDocument(shot),
      created: true,
      duplicate: false,
    };
  }

  const id = shotIdentity(shot);
  if (hasShot(existingMarkdown, id)) {
    return {
      markdown: existingMarkdown,
      created: false,
      duplicate: true,
    };
  }

  let markdown = mergeFilmInfo(existingMarkdown, shot.fields);
  const shotBlock = renderShotBlock(shot);

  if (markdown.includes(SHOTS_END)) {
    markdown = markdown.replace(SHOTS_END, `${shotBlock}\n\n${SHOTS_END}`);
  } else {
    markdown = `${markdown.trimEnd()}\n\n<!-- shotdeck-shots:start -->\n\n${shotBlock}\n\n${SHOTS_END}\n`;
  }

  return {
    markdown,
    created: false,
    duplicate: false,
  };
}

function filmFileName(film, year) {
  const normalizedFilm = String(film || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*:\s*/g, ' - ')
    .replace(/[<>"/\\|?*]+/g, '-')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/[. ]+$/g, '') || '未命名影片';
  const normalizedYear = String(year || '').match(/\d{4}/)?.[0] || '年份未知';
  return `${normalizedFilm} (${normalizedYear}).md`;
}

module.exports = {
  filmFileName,
  mergeShotIntoDocument,
  parseExistingFilmFields,
};
