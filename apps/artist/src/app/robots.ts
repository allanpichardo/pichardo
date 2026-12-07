import type {MetadataRoute} from 'next';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const origin = process.env.ARTIST_URL || 'http://localhost:3000';
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/media/file/'],
      disallow: ['/admin/', '/api/'],
      other: {
        'Content-Signal': 'search=yes, ai-input=yes, ai-train=no',
      },
    },
    sitemap: new URL('/sitemap.xml', origin).href,
  };
}
