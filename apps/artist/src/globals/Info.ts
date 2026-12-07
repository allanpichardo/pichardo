import type {GlobalConfig} from 'payload';
import {authenticated} from '../access/content';
import {imageField} from '../content/fields';
import {validateRequiredURL, validateURL} from '../content/validation';

export const Info: GlobalConfig = {
  slug: 'info',
  label: 'Info',
  access: {read: () => true, update: authenticated},
  fields: [
    {name: 'displayName', type: 'text'},
    {name: 'siteTitle', type: 'text'},
    {name: 'description', type: 'textarea'},
    {name: 'biography', type: 'richText'},
    imageField('socialImage', 'Default social image'),
    imageField('favicon'),
    {
      name: 'alternateNames',
      label: 'Alternate names / aliases',
      type: 'array',
      fields: [{name: 'name', type: 'text', required: true}],
    },
    {
      name: 'jobTitles',
      label: 'Roles / job titles',
      type: 'array',
      fields: [{name: 'title', type: 'text', required: true}],
    },
    {
      name: 'homeLocation',
      label: 'Home location',
      type: 'group',
      fields: [
        {name: 'city', type: 'text'},
        {name: 'region', type: 'text'},
        {name: 'country', type: 'text'},
      ],
    },
    {
      name: 'alumniOf',
      label: 'Education / alumni of',
      type: 'array',
      fields: [
        {name: 'name', type: 'text', required: true},
        {name: 'url', label: 'URL', type: 'text', validate: validateURL},
      ],
    },
    {
      name: 'memberOf',
      label: 'Organizations / memberships',
      type: 'array',
      fields: [
        {name: 'name', type: 'text', required: true},
        {name: 'url', label: 'URL', type: 'text', validate: validateURL},
      ],
    },
    {
      name: 'knowsAbout',
      label: 'Topics / areas of practice',
      type: 'array',
      fields: [{name: 'topic', type: 'text', required: true}],
    },
    {
      name: 'socialProfiles',
      type: 'array',
      fields: [
        {name: 'label', type: 'text', required: true},
        {
          name: 'url',
          type: 'text',
          required: true,
          validate: validateRequiredURL,
        },
      ],
    },
  ],
};
