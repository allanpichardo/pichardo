export type VoidHeadTagName = 'base' | 'link' | 'meta';
export type RawHeadTagName = 'noscript' | 'script' | 'style';
export type HeadTagName = VoidHeadTagName | RawHeadTagName;

export type HeadTagAttributeValue = boolean | string;

export interface HeadTagElement {
  id: string;
  tag: HeadTagName;
  props: Record<string, HeadTagAttributeValue>;
  content?: string;
}

export interface TrackingTagInput {
  id?: string | null;
  name?: string | null;
  enabled?: boolean | null;
  code?: string | null;
}

export interface TrackingInput {
  tags?: TrackingTagInput[] | null;
}

export type ParseHeadHTMLResult =
  | {ok: true; elements: Omit<HeadTagElement, 'id'>[]}
  | {ok: false; error: string};

const VOID_HEAD_TAGS = new Set<VoidHeadTagName>(['base', 'link', 'meta']);
const RAW_HEAD_TAGS = new Set<RawHeadTagName>(['noscript', 'script', 'style']);

const BOOLEAN_ATTRIBUTES: Record<string, string> = {
  async: 'async',
  defer: 'defer',
  disabled: 'disabled',
  nomodule: 'noModule',
};

const ATTRIBUTE_NAME_MAP: Record<string, string> = {
  charset: 'charSet',
  class: 'className',
  crossorigin: 'crossOrigin',
  fetchpriority: 'fetchPriority',
  for: 'htmlFor',
  hreflang: 'hrefLang',
  'http-equiv': 'httpEquiv',
  imagesizes: 'imageSizes',
  imagesrcset: 'imageSrcSet',
  itemprop: 'itemProp',
  referrerpolicy: 'referrerPolicy',
  tabindex: 'tabIndex',
};

const DISALLOWED_REACT_PROPS = new Set([
  'children',
  'dangerouslysetinnerhtml',
  'key',
  'ref',
  'style',
]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: '\u00a0',
  quot: '"',
};

function isWhitespace(char: string): boolean {
  return (
    char === ' ' ||
    char === '\t' ||
    char === '\n' ||
    char === '\r' ||
    char === '\f'
  );
}

function isVoidHeadTag(tag: string): tag is VoidHeadTagName {
  return VOID_HEAD_TAGS.has(tag as VoidHeadTagName);
}

function isRawHeadTag(tag: string): tag is RawHeadTagName {
  return RAW_HEAD_TAGS.has(tag as RawHeadTagName);
}

function decodeHTMLAttributeEntities(value: string): string {
  return value.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g,
    (match, entity: string) => {
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        const codePoint = Number.parseInt(entity.slice(2), 16);
        return Number.isFinite(codePoint) &&
          codePoint >= 0 &&
          codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : match;
      }
      if (entity.startsWith('#')) {
        const codePoint = Number.parseInt(entity.slice(1), 10);
        return Number.isFinite(codePoint) &&
          codePoint >= 0 &&
          codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : match;
      }
      return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
    },
  );
}

function mapAttributeToReactProp(
  rawName: string,
  rawValue: string | null,
):
  | {ok: true; key: string; value: HeadTagAttributeValue}
  | {ok: false; error: string} {
  const lower = rawName.toLowerCase();

  if (/^on[a-z]/.test(lower)) {
    return {
      ok: false,
      error: `Inline event attribute "${rawName}" is not supported; use a <script> tag instead.`,
    };
  }

  if (DISALLOWED_REACT_PROPS.has(lower)) {
    return {
      ok: false,
      error: `Attribute "${rawName}" is not supported on <head> elements.`,
    };
  }

  const booleanProp = BOOLEAN_ATTRIBUTES[lower];
  if (booleanProp) {
    return {ok: true, key: booleanProp, value: true};
  }

  const mappedName = ATTRIBUTE_NAME_MAP[lower] ?? lower;
  return {
    ok: true,
    key: mappedName,
    value: rawValue === null ? '' : rawValue,
  };
}

export function parseHeadHTML(html: string): ParseHeadHTMLResult {
  const elements: Omit<HeadTagElement, 'id'>[] = [];
  const length = html.length;
  let pos = 0;

  while (pos < length) {
    while (pos < length && isWhitespace(html.charAt(pos))) pos += 1;
    if (pos >= length) break;

    if (html.charAt(pos) !== '<') {
      return {
        ok: false,
        error:
          'Only HTML elements allowed in <head> (<script>, <meta>, <link>, <style>, <noscript>, <base>) are permitted. Wrap JavaScript in <script>...</script>.',
      };
    }

    // HTML comment
    if (html.startsWith('<!--', pos)) {
      if (html.startsWith('<!-->', pos)) {
        pos += 5;
        continue;
      }
      if (html.startsWith('<!--->', pos)) {
        pos += 6;
        continue;
      }
      const commentEnd = html.indexOf('-->', pos + 4);
      if (commentEnd === -1) {
        return {ok: false, error: 'Unclosed HTML comment.'};
      }
      pos = commentEnd + 3;
      continue;
    }

    // Unexpected closing tag at top level
    if (html.charAt(pos + 1) === '/') {
      const closeMatch = /^<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>/.exec(
        html.slice(pos),
      );
      const tagLabel = closeMatch ? `</${closeMatch[1]}>` : '</...>';
      return {ok: false, error: `Unexpected closing tag ${tagLabel}.`};
    }

    // Opening tag name
    const tagMatch = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(html.slice(pos));
    const rawTagName = tagMatch?.[1];
    if (!tagMatch || !rawTagName) {
      return {
        ok: false,
        error:
          'Malformed HTML tag. Expected an opening tag such as <script> or <meta>.',
      };
    }

    const tagName = rawTagName.toLowerCase();
    if (!isVoidHeadTag(tagName) && !isRawHeadTag(tagName)) {
      return {
        ok: false,
        error: `<${rawTagName}> is not allowed in <head>. Allowed tags: <script>, <meta>, <link>, <style>, <noscript>, <base>.`,
      };
    }

    pos += tagMatch[0].length;

    // Require whitespace, '/', or '>' immediately after tag name
    if (
      pos < length &&
      !isWhitespace(html.charAt(pos)) &&
      html.charAt(pos) !== '>' &&
      html.charAt(pos) !== '/'
    ) {
      return {
        ok: false,
        error: `Malformed opening tag <${rawTagName}>.`,
      };
    }

    // Parse attributes
    const props: Record<string, HeadTagAttributeValue> = {};
    const seenAttributes = new Set<string>();
    let selfClosing = false;
    let tagClosed = false;

    while (pos < length) {
      while (pos < length && isWhitespace(html.charAt(pos))) pos += 1;
      if (pos >= length) break;

      if (html.charAt(pos) === '>') {
        pos += 1;
        tagClosed = true;
        break;
      }

      if (html.charAt(pos) === '/' && html.charAt(pos + 1) === '>') {
        pos += 2;
        selfClosing = true;
        tagClosed = true;
        break;
      }

      const attrStart = pos;
      while (pos < length) {
        const ch = html.charAt(pos);
        if (
          isWhitespace(ch) ||
          ch === '=' ||
          ch === '>' ||
          ch === '/' ||
          ch === '"' ||
          ch === "'" ||
          ch === '<'
        ) {
          break;
        }
        pos += 1;
      }

      const attrName = html.slice(attrStart, pos);
      if (!attrName) {
        return {
          ok: false,
          error: `Unexpected character in <${rawTagName}> opening tag.`,
        };
      }

      while (pos < length && isWhitespace(html.charAt(pos))) pos += 1;

      let attrValue: string | null = null;
      if (pos < length && html.charAt(pos) === '=') {
        pos += 1;
        while (pos < length && isWhitespace(html.charAt(pos))) pos += 1;
        if (pos >= length) {
          return {
            ok: false,
            error: `Missing value for attribute "${attrName}" on <${rawTagName}>.`,
          };
        }

        const quote = html.charAt(pos);
        if (quote === '"' || quote === "'") {
          pos += 1;
          const valueEnd = html.indexOf(quote, pos);
          if (valueEnd === -1) {
            return {
              ok: false,
              error: `Unclosed quote for attribute "${attrName}" on <${rawTagName}>.`,
            };
          }
          attrValue = decodeHTMLAttributeEntities(html.slice(pos, valueEnd));
          pos = valueEnd + 1;
        } else {
          const valueStart = pos;
          while (pos < length) {
            const ch = html.charAt(pos);
            if (isWhitespace(ch) || ch === '>') break;
            if (
              ch === '"' ||
              ch === "'" ||
              ch === '=' ||
              ch === '<' ||
              ch === '`'
            ) {
              return {
                ok: false,
                error: `Invalid unquoted attribute value for "${attrName}" on <${rawTagName}>.`,
              };
            }
            pos += 1;
          }
          if (pos === valueStart) {
            return {
              ok: false,
              error: `Missing value for attribute "${attrName}" on <${rawTagName}>.`,
            };
          }
          attrValue = decodeHTMLAttributeEntities(html.slice(valueStart, pos));
        }
      }

      const mapped = mapAttributeToReactProp(attrName, attrValue);
      if (!mapped.ok) return mapped;

      if (!seenAttributes.has(mapped.key)) {
        seenAttributes.add(mapped.key);
        props[mapped.key] = mapped.value;
      }
    }

    if (!tagClosed) {
      return {
        ok: false,
        error: `Unclosed opening tag <${rawTagName}>.`,
      };
    }

    if (isVoidHeadTag(tagName)) {
      elements.push({tag: tagName, props});
      continue;
    }

    if (selfClosing) {
      return {
        ok: false,
        error: `<${tagName}> cannot be self-closing in HTML; add a closing </${tagName}> tag.`,
      };
    }

    // Raw text element: scan to matching closing tag
    const closePattern = new RegExp(`</${tagName}(?=[\\s/>])[^>]*>`, 'i');
    const closeMatch = closePattern.exec(html.slice(pos));
    if (!closeMatch) {
      return {
        ok: false,
        error: `Unclosed <${tagName}> tag.`,
      };
    }

    const rawContent = html.slice(pos, pos + closeMatch.index);
    pos += closeMatch.index + closeMatch[0].length;

    const hasInlineContent =
      rawContent.length > 0 &&
      !(tagName === 'script' && 'src' in props && !rawContent.trim());

    elements.push(
      hasInlineContent
        ? {tag: tagName, props, content: rawContent}
        : {tag: tagName, props},
    );
  }

  return {ok: true, elements};
}

export function validateHeadHTML(value: unknown): true | string {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return 'Enter an HTML snippet.';
  const result = parseHeadHTML(value);
  return result.ok ? true : result.error;
}

export function validateRequiredHeadHTML(value: unknown): true | string {
  if (typeof value !== 'string' || !value.trim()) {
    return 'Enter an HTML snippet.';
  }
  const result = parseHeadHTML(value);
  if (!result.ok) return result.error;
  if (result.elements.length === 0) {
    return 'Enter at least one HTML element allowed in <head>.';
  }
  return true;
}

export function resolveHeadTags(
  tracking: TrackingInput | null | undefined,
): HeadTagElement[] {
  const entries = tracking?.tags;
  if (!entries?.length) return [];

  const resolved: HeadTagElement[] = [];
  entries.forEach((entry, entryIndex) => {
    if (entry.enabled === false) return;
    const code = entry.code;
    if (typeof code !== 'string' || !code.trim()) return;
    const parsed = parseHeadHTML(code);
    if (!parsed.ok) return;

    const entryId = entry.id || `tag-${entryIndex}`;
    parsed.elements.forEach((element, elementIndex) => {
      resolved.push({
        ...element,
        id: `${entryId}-${elementIndex}`,
      });
    });
  });

  return resolved;
}
