// Allow-list HTML cleaner for blog posts written in the admin editor.
// Blog HTML is shown to every visitor, so only simple formatting tags survive,
// with a few safe attributes; scripts, styles, event handlers and javascript:
// links are dropped. Pure function: used by the admin API and the tests.

const ALLOWED = {
  p: [], br: [], h2: ['id'], h3: ['id'], h4: [], strong: [], b: [], em: [], i: [], u: [], s: [],
  ul: [], ol: [], li: [], blockquote: [], hr: [], figure: [], figcaption: [],
  a: ['href', 'title', 'target', 'rel'],
  img: ['src', 'alt', 'width', 'height', 'loading'],
  table: [], thead: [], tbody: [], tr: [], th: [], td: [],
};
const VOID = new Set(['br', 'hr', 'img']);
// Tags whose whole content is removed, not just the tag.
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'textarea', 'select']);

const escapeText = (s) => s.replace(/&(?![a-z]+;|#\d+;|#x[0-9a-f]+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const decode = (s) => s.replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&(quot|apos|amp|lt|gt|colon|tab|newline|nbsp);/gi, (_, n) => ({ quot: '"', apos: "'", amp: '&', lt: '<', gt: '>', colon: ':', tab: '\t', newline: '\n', nbsp: '\u00a0' })[n.toLowerCase()]);

/** Safe link or image address: http(s), mailto, tel, a site path or #anchor. */
export function safeUrl(value, { image = false } = {}) {
  // eslint-disable-next-line no-control-regex -- strip control and space characters browsers ignore in URLs
  const v = decode(String(value || '')).replace(/[\u0000- \u007f-\u009f]/g, '');
  if (!v) return '';
  if (image) return /^(https:\/\/|\/(?!\/))/i.test(v) ? v : '';
  return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(v) ? v : '';
}

function cleanAttrs(tag, raw) {
  const out = [];
  const allowed = ALLOWED[tag];
  const re = /([a-zA-Z][\w:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw))) {
    const name = m[1].toLowerCase();
    if (!allowed.includes(name)) continue;
    let value = m[2] ?? m[3] ?? m[4] ?? '';
    if (name === 'href') value = safeUrl(value);
    if (name === 'src') value = safeUrl(value, { image: true });
    if ((name === 'href' || name === 'src') && !value) continue;
    if ((name === 'width' || name === 'height') && !/^\d{1,4}$/.test(value)) continue;
    if (name === 'target' && value !== '_blank') continue;
    if (name === 'loading' && value !== 'lazy') continue;
    if (name === 'id' && !/^[a-z0-9-]{1,80}$/i.test(value)) continue;
    if (name === 'rel') continue; // set below
    out.push(`${name}="${escapeAttr(decode(value))}"`);
  }
  if (tag === 'a' && out.some((a) => a.startsWith('href="http'))) out.push('rel="noopener"');
  if (tag === 'img') {
    if (!out.some((a) => a.startsWith('src='))) return null; // an image without a safe source is dropped
    if (!out.some((a) => a.startsWith('alt='))) out.push('alt=""');
    if (!out.some((a) => a.startsWith('loading='))) out.push('loading="lazy"');
  }
  return out.length ? ` ${out.join(' ')}` : '';
}

/** Returns HTML that contains only allowed tags and attributes, with every tag closed. */
export function sanitizeHtml(input, { maxLength = 200_000 } = {}) {
  const html = String(input || '').slice(0, maxLength).replace(/<!--[\s\S]*?-->/g, '');
  const tokens = html.split(/(<[^>]*>)/g);
  const out = [];
  const open = [];
  let dropping = null;
  for (const token of tokens) {
    if (!token) continue;
    const tag = /^<\s*(\/)?\s*([a-zA-Z][a-zA-Z0-9]*)([\s\S]*?)\/?\s*>$/.exec(token);
    if (dropping) {
      if (tag && tag[1] && tag[2].toLowerCase() === dropping) dropping = null;
      continue;
    }
    if (!tag) {
      out.push(escapeText(token));
      continue;
    }
    const closing = Boolean(tag[1]);
    const name = tag[2].toLowerCase();
    if (DROP_WITH_CONTENT.has(name)) {
      if (!closing && !/\/\s*>$/.test(token)) dropping = name;
      continue;
    }
    if (!ALLOWED[name]) continue; // unknown tag: keep its text, drop the tag
    if (closing) {
      const at = open.lastIndexOf(name);
      if (at === -1) continue;
      while (open.length > at) out.push(`</${open.pop()}>`);
      continue;
    }
    const attrs = cleanAttrs(name, tag[3] || '');
    if (attrs === null) continue;
    out.push(`<${name}${attrs}>`);
    if (!VOID.has(name)) open.push(name);
  }
  while (open.length) out.push(`</${open.pop()}>`);
  return out.join('').trim();
}

/** Plain text from HTML, for summaries, search and reading time. */
export function htmlToText(html) {
  return decode(String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
