import {validateURL} from '../content/validation';

interface LexicalNode {
  type?: string;
  text?: string;
  format?: number | string;
  tag?: string;
  listType?: string;
  checked?: boolean;
  language?: string;
  fields?: {
    url?: unknown;
  };
  children?: LexicalNode[];
}

export interface LexicalDocument {
  root?: LexicalNode;
}

export interface LexicalMarkdownOptions {
  headingOffset?: number;
  origin?: string;
}

const FORMAT_BOLD = 1;
const FORMAT_ITALIC = 2;
const FORMAT_STRIKETHROUGH = 4;
const FORMAT_CODE = 16;

function resolveSafeHref(raw: unknown, origin?: string): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const href = raw.trim();
  if (!href) return undefined;
  if (validateURL(href) === true) return href;
  if (/^\/(?!\/)/.test(href)) {
    return origin ? new URL(href, origin).href : href;
  }
  if (/^#|^mailto:|^tel:/.test(href)) return href;
  return undefined;
}

function formatTextNode(text: string, format: number): string {
  if (!text) return '';
  if ((format & FORMAT_CODE) !== 0) {
    const trimmed = text.trim();
    if (!trimmed) return text;
    const fence = trimmed.includes('`') ? '``' : '`';
    return text.replace(trimmed, `${fence}${trimmed}${fence}`);
  }
  const leading = /^\s*/.exec(text)?.[0] ?? '';
  const trailing = /\s*$/.exec(text)?.[0] ?? '';
  let core = text.slice(leading.length, text.length - trailing.length);
  if (!core) return text;
  if ((format & FORMAT_STRIKETHROUGH) !== 0) core = `~~${core}~~`;
  if ((format & FORMAT_ITALIC) !== 0) core = `*${core}*`;
  if ((format & FORMAT_BOLD) !== 0) core = `**${core}**`;
  return `${leading}${core}${trailing}`;
}

function normalizeInlineLine(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]*\t+[ \t]*/g, ' — ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function renderInline(
  nodes: readonly LexicalNode[] | undefined,
  options: LexicalMarkdownOptions,
): string {
  if (!nodes?.length) return '';
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text': {
          const text = typeof node.text === 'string' ? node.text : '';
          const format = typeof node.format === 'number' ? node.format : 0;
          return formatTextNode(text, format);
        }
        case 'linebreak':
          return '\n';
        case 'tab':
          return '\t';
        case 'link':
        case 'autolink': {
          const inner = renderInline(node.children, options).trim();
          const href = resolveSafeHref(node.fields?.url, options.origin);
          if (!href) return inner;
          if (!inner || inner === href) return `<${href}>`;
          return `[${inner}](${href})`;
        }
        default:
          return node.children ? renderInline(node.children, options) : '';
      }
    })
    .join('');
}

function renderList(
  node: LexicalNode,
  options: LexicalMarkdownOptions,
  depth = 0,
): string {
  const items = node.children ?? [];
  const indent = '  '.repeat(depth);
  const lines: string[] = [];
  let index = 1;
  for (const item of items) {
    if (item.type !== 'listitem') continue;
    const inlineParts: LexicalNode[] = [];
    const nestedLists: LexicalNode[] = [];
    for (const child of item.children ?? []) {
      if (child.type === 'list') {
        nestedLists.push(child);
      } else {
        inlineParts.push(child);
      }
    }
    const text = normalizeInlineLine(renderInline(inlineParts, options));
    if (text) {
      const marker =
        node.listType === 'number'
          ? `${index}.`
          : node.listType === 'check'
            ? item.checked
              ? '- [x]'
              : '- [ ]'
            : '-';
      lines.push(`${indent}${marker} ${text}`);
      index += 1;
    }
    for (const nested of nestedLists) {
      const rendered = renderList(nested, options, depth + 1);
      if (rendered) lines.push(rendered);
    }
  }
  return lines.join('\n');
}

function renderBlock(
  node: LexicalNode,
  options: LexicalMarkdownOptions,
): string {
  switch (node.type) {
    case 'paragraph': {
      const raw = renderInline(node.children, options);
      const lines = raw
        .split('\n')
        .map((line) => normalizeInlineLine(line))
        .filter(Boolean);
      return lines.join('\n');
    }
    case 'heading': {
      const levelMatch = /^h([1-6])$/.exec(node.tag ?? '');
      const baseLevel = levelMatch ? Number(levelMatch[1]) : 2;
      const level = Math.min(
        6,
        Math.max(1, baseLevel + (options.headingOffset ?? 0)),
      );
      const text = normalizeInlineLine(renderInline(node.children, options));
      return text ? `${'#'.repeat(level)} ${text}` : '';
    }
    case 'list':
      return renderList(node, options);
    case 'quote': {
      const raw = renderInline(node.children, options);
      const lines = raw
        .split('\n')
        .map((line) => normalizeInlineLine(line))
        .filter(Boolean);
      return lines.map((line) => `> ${line}`).join('\n');
    }
    case 'code': {
      const lang =
        typeof node.language === 'string' ? node.language.trim() : '';
      const raw = (node.children ?? [])
        .map((child) => {
          if (child.type === 'linebreak') return '\n';
          if (child.type === 'tab') return '\t';
          return typeof child.text === 'string' ? child.text : '';
        })
        .join('')
        .trimEnd();
      return raw ? `\`\`\`${lang}\n${raw}\n\`\`\`` : '';
    }
    case 'horizontalrule':
      return '---';
    default: {
      if (!node.children?.length) return '';
      return node.children
        .map((child) => renderBlock(child, options))
        .filter(Boolean)
        .join('\n\n');
    }
  }
}

export function lexicalToMarkdown(
  data: LexicalDocument | null | undefined,
  options: LexicalMarkdownOptions = {},
): string {
  const children = data?.root?.children;
  if (!children?.length) return '';
  return children
    .map((node) => renderBlock(node, options))
    .filter(Boolean)
    .join('\n\n');
}
