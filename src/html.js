const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

function decodeEntities(value) {
  const named = {
    amp: '&', apos: "'", gt: '>', lt: '<', nbsp: ' ', quot: '"',
  };

  return String(value || '').replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, entity) => {
      if (entity[0] === '#') {
        const hex = entity[1].toLowerCase() === 'x';
        const number = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
        return Number.isFinite(number) ? String.fromCodePoint(number) : match;
      }
      return named[entity.toLowerCase()] ?? match;
    },
  );
}

function parseAttributes(source) {
  const attributes = {};
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;

  while ((match = pattern.exec(source))) {
    const name = match[1].toLowerCase();
    attributes[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }

  return attributes;
}

function parseHtml(html) {
  const safeHtml = String(html || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const root = { type: 'root', children: [], parent: null };
  const stack = [root];
  const tokenPattern = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-z][^>]*>|[^<]+/gi;
  let match;

  while ((match = tokenPattern.exec(safeHtml))) {
    const token = match[0];
    const parent = stack[stack.length - 1];

    if (token.startsWith('<!--') || token.startsWith('<!')) continue;

    if (!token.startsWith('<')) {
      parent.children.push({ type: 'text', value: decodeEntities(token), parent });
      continue;
    }

    if (token.startsWith('</')) {
      const closingTag = token.slice(2, -1).trim().toLowerCase();
      for (let index = stack.length - 1; index > 0; index -= 1) {
        if (stack[index].tag === closingTag) {
          stack.length = index;
          break;
        }
      }
      continue;
    }

    const open = token.match(/^<\s*([^\s/>]+)/);
    if (!open) continue;
    const tag = open[1].toLowerCase();
    const attributeSource = token
      .slice(open[0].length, token.length - (token.endsWith('/>') ? 2 : 1));
    const node = {
      type: 'element',
      tag,
      attrs: parseAttributes(attributeSource),
      children: [],
      parent,
    };
    parent.children.push(node);

    if (!VOID_TAGS.has(tag) && !token.endsWith('/>')) stack.push(node);
  }

  return root;
}

function walk(node, visitor) {
  if (visitor(node) === false) return;
  for (const child of node.children || []) walk(child, visitor);
}

function findAll(node, predicate) {
  const matches = [];
  walk(node, (candidate) => {
    if (predicate(candidate)) matches.push(candidate);
  });
  return matches;
}

function findFirst(node, predicate) {
  let match = null;
  walk(node, (candidate) => {
    if (match) return false;
    if (predicate(candidate)) {
      match = candidate;
      return false;
    }
    return true;
  });
  return match;
}

function hasClass(node, className) {
  if (node.type !== 'element') return false;
  return String(node.attrs.class || '').split(/\s+/).includes(className);
}

function textContent(node) {
  if (!node) return '';
  if (node.type === 'text') return node.value;
  return (node.children || []).map(textContent).join('');
}

function normalizeText(value) {
  return decodeEntities(value)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*>\s*/g, ' > ')
    .trim();
}

module.exports = {
  findAll,
  findFirst,
  hasClass,
  normalizeText,
  parseHtml,
  textContent,
};
