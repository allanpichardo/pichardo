import type {GlobalConfig} from 'payload';
import {authenticated} from '../access/content';
import {validateRequiredNavigationTarget} from '../content/navigation';

function getLinkType(siblingData: unknown): unknown {
  return siblingData &&
    typeof siblingData === 'object' &&
    'linkType' in siblingData
    ? siblingData.linkType
    : undefined;
}

export const Navigation: GlobalConfig = {
  slug: 'navigation',
  label: 'Navigation',
  access: {read: () => true, update: authenticated},
  fields: [
    {
      name: 'items',
      label: 'Menu links',
      type: 'array',
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
        },
        {
          name: 'linkType',
          label: 'Link type',
          type: 'radio',
          defaultValue: 'path',
          required: true,
          options: [
            {label: 'Path or URL', value: 'path'},
            {label: 'CMS content', value: 'reference'},
          ],
          admin: {layout: 'horizontal'},
        },
        {
          name: 'url',
          label: 'Path or URL',
          type: 'text',
          admin: {
            condition: (_, siblingData) =>
              getLinkType(siblingData) !== 'reference',
            description:
              'Site path starting with / (for example /blog) or a full http(s) URL.',
          },
          validate: (
            value: unknown,
            {siblingData}: {siblingData?: unknown},
          ) => {
            if (getLinkType(siblingData) === 'reference') return true;
            return validateRequiredNavigationTarget(value);
          },
        },
        {
          name: 'reference',
          label: 'Content',
          type: 'relationship',
          relationTo: ['pages', 'works', 'events', 'posts'],
          admin: {
            condition: (_, siblingData) =>
              getLinkType(siblingData) === 'reference',
          },
          validate: (
            value: unknown,
            {siblingData}: {siblingData?: unknown},
          ) => {
            if (getLinkType(siblingData) !== 'reference') return true;
            return value ? true : 'Select content to link to.';
          },
        },
        {
          name: 'newTab',
          label: 'Open in new tab',
          type: 'checkbox',
          defaultValue: false,
        },
      ],
    },
  ],
};
