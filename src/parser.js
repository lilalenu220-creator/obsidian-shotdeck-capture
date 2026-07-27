const {
  findAll,
  findFirst,
  hasClass,
  normalizeText,
  parseHtml,
  textContent,
} = require('./html');

function isElement(node, tag) {
  return node.type === 'element' && (!tag || node.tag === tag);
}

function attrIncludes(node, name, text) {
  return isElement(node) && String(node.attrs[name] || '').includes(text);
}

function textContentWithout(node, excludedId) {
  if (!node) return '';
  if (isElement(node) && node.attrs.id === excludedId) return '';
  if (node.type === 'text') return node.value;
  return (node.children || [])
    .map((child) => textContentWithout(child, excludedId))
    .join('');
}

function normalizeModalTitle(value) {
  return normalizeText(value)
    .replace(/\s*\(\s*\d{4}\s*\)\s*$/, '')
    .replace(/\s+([,，])/g, '$1')
    .replace(/([“‘])\s+/g, '$1')
    .replace(/\s+([”’])/g, '$1')
    .trim();
}

function findFilm(root) {
  const wrapper = findFirst(root, (node) => isElement(node) && node.attrs['data-film']);
  if (wrapper) return normalizeText(wrapper.attrs['data-film']);

  const movieLink = findFirst(root, (node) =>
    isElement(node, 'a') && attrIncludes(node, 'href', '#/movie/'));
  if (movieLink) return normalizeText(textContent(movieLink));

  // Commercials and branded projects do not expose a #/movie/ link. Their
  // complete identity is the visible modal title, with the year in a child
  // span. Keeping this fallback scoped to the active detail panel avoids the
  // stale-title issue that ShotDeck pages can otherwise introduce.
  const modalTitle = findFirst(root, (node) => (
    isElement(node) && node.attrs.id === 'shotModalTitle'
  ));
  if (modalTitle) {
    return normalizeModalTitle(textContentWithout(modalTitle, 'shotModalTitleYear'));
  }

  const commercialLink = findFirst(root, (node) =>
    isElement(node, 'a') && attrIncludes(node, 'href', '#/commercial/'));
  return normalizeText(textContent(commercialLink));
}

function findYear(root) {
  const wrapper = findFirst(root, (node) => isElement(node) && node.attrs['data-year']);
  if (wrapper) return normalizeText(wrapper.attrs['data-year']);

  const yearLink = findFirst(root, (node) =>
    isElement(node, 'a') && attrIncludes(node, 'href', '#/year/'));
  return normalizeText(textContent(yearLink));
}

function detailValue(group) {
  const details = findFirst(group, (node) => hasClass(node, 'details'));
  if (!details) return '';

  const fullLocation = findFirst(details, (node) =>
    hasClass(node, 'full_location') || hasClass(node, 'full_filming_location'));
  return normalizeText(textContent(fullLocation || details));
}

function parseFields(root) {
  const fields = {};
  const groups = findAll(root, (node) => hasClass(node, 'detail-group'));

  for (const group of groups) {
    const type = findFirst(group, (node) => hasClass(node, 'detail-type'));
    const label = normalizeText(textContent(type)).replace(/:\s*$/, '');
    const value = detailValue(group);
    if (label && value) fields[label] = value;
  }

  return fields;
}

function parseShotDeckHtml(html) {
  const root = parseHtml(html);
  const detailsRoots = findAll(root, (node) => (
    isElement(node) && node.attrs.id === 'shot-details-body'
  ));
  const detailsRoot = detailsRoots.at(-1) || root;
  const film = findFilm(detailsRoot);
  const year = findYear(detailsRoot);
  const image = findFirst(detailsRoot, (node) => isElement(node, 'img') && node.attrs.id === 'shot_details_hero');
  const imageUrl = image ? normalizeText(image.attrs.src) : '';
  const heroLink = image && image.parent && image.parent.tag === 'a' ? image.parent.attrs.href || '' : '';
  const shotIdMatch = `${imageUrl} ${heroLink}`.match(/(?:small_|\/image\/)([a-z0-9]{8})(?:\.|\/)/i);
  const fields = parseFields(detailsRoot);

  if (!film || !year || Object.keys(fields).length === 0) {
    throw new Error('无法识别有效的 ShotDeck 影片与镜头参数');
  }

  return {
    film,
    year,
    shotId: shotIdMatch ? shotIdMatch[1].toUpperCase() : '',
    imageUrl,
    fields,
  };
}

module.exports = { parseShotDeckHtml };
