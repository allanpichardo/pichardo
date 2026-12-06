import {contentPath, type ContentCollection} from './urls';
import {validateURL} from './validation';

export interface NavigationItem {
  id: string;
  label: string;
  href: string;
  external: boolean;
  newTab: boolean;
}

export interface NavigationReferenceDocument {
  slug?: string | null;
  _status?: string | null;
}

export interface NavigationEntryInput {
  id?: string | null;
  label?: string | null;
  linkType?: 'path' | 'reference' | null;
  url?: string | null;
  reference?: {
    relationTo: ContentCollection;
    value: number | string | NavigationReferenceDocument;
  } | null;
  newTab?: boolean | null;
}

export interface NavigationInput {
  items?: NavigationEntryInput[] | null;
}

export const defaultNavigationItems: NavigationItem[] = [
  {id: 'home', label: 'Home', href: '/', external: false, newTab: false},
  {id: 'blog', label: 'Blog', href: '/blog', external: false, newTab: false},
];

const targetError =
  'Enter a site path starting with / or an HTTP/HTTPS URL without credentials.';

function hasUnsafeCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x20 || code === 0x7f) return true;
  }
  return false;
}

export function isRelativeNavigationPath(value: string): boolean {
  return (
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !hasUnsafeCharacters(value)
  );
}

export function validateNavigationTarget(value: unknown): true | string {
  if (!value) return true;
  if (typeof value !== 'string') return targetError;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) {
    return isRelativeNavigationPath(trimmed) ? true : targetError;
  }
  return validateURL(trimmed) === true ? true : targetError;
}

export function validateRequiredNavigationTarget(
  value: unknown,
): true | string {
  if (typeof value !== 'string' || !value.trim()) return targetError;
  return validateNavigationTarget(value);
}

function isExternalURL(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

export function resolveNavigationItems(
  navigation: NavigationInput | null | undefined,
): NavigationItem[] {
  const entries = navigation?.items;
  if (!entries?.length) return defaultNavigationItems;

  const resolved: NavigationItem[] = [];
  entries.forEach((entry, index) => {
    const label = entry.label?.trim();
    if (!label) return;

    const id = entry.id || `nav-${index}`;
    const newTab = Boolean(entry.newTab);

    if (entry.linkType === 'reference') {
      const reference = entry.reference;
      if (
        !reference ||
        typeof reference.value !== 'object' ||
        reference.value === null
      ) {
        return;
      }
      const {slug, _status: status} = reference.value;
      if (typeof slug !== 'string' || !slug) return;
      if (status && status !== 'published') return;
      resolved.push({
        id,
        label,
        href: contentPath(reference.relationTo, slug),
        external: false,
        newTab,
      });
      return;
    }

    const rawUrl = entry.url?.trim();
    if (!rawUrl || validateRequiredNavigationTarget(rawUrl) !== true) return;
    resolved.push({
      id,
      label,
      href: rawUrl,
      external: isExternalURL(rawUrl),
      newTab,
    });
  });

  return resolved;
}
