import type {GlobalConfig} from 'payload';
import {authenticated} from '../access/content';
import {validateRequiredHeadHTML} from '../content/head-tags';

export const Tracking: GlobalConfig = {
  slug: 'tracking',
  label: 'Tracking',
  access: {read: () => true, update: authenticated},
  fields: [
    {
      name: 'tags',
      label: 'Head tags',
      type: 'array',
      labels: {
        singular: 'Tag',
        plural: 'Tags',
      },
      admin: {
        description:
          'HTML snippets (such as analytics scripts, pixels, or verification meta tags) injected into the document <head> on public pages.',
      },
      fields: [
        {
          name: 'name',
          label: 'Name',
          type: 'text',
          required: true,
          admin: {
            placeholder: 'Google Analytics',
          },
        },
        {
          name: 'enabled',
          label: 'Enabled',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'code',
          label: 'HTML snippet',
          type: 'code',
          required: true,
          admin: {
            language: 'html',
            description:
              'Paste HTML elements allowed in <head> (for example <script>, <meta>, <link>, <style>, or <noscript>).',
          },
          validate: validateRequiredHeadHTML,
        },
      ],
    },
  ],
};
