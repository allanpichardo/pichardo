import {withPayload} from '@payloadcms/next/withPayload';
import {withSentryConfig} from '@sentry/nextjs/config';
import type {NextConfig} from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.resolve(import.meta.dirname, '../..'),
  poweredByHeader: false,
  headers() {
    return Promise.resolve([
      {
        source: '/admin/:path*',
        headers: [{key: 'Cache-Control', value: 'private, no-store'}],
      },
      {
        source: '/api/:path((?!media/file/).*)',
        headers: [{key: 'Cache-Control', value: 'private, no-store'}],
      },
    ]);
  },
  redirects() {
    return Promise.resolve([
      {source: '/blog', destination: '/?filter=writing', permanent: true},
      {source: '/work', destination: '/?filter=work', permanent: true},
      {source: '/events', destination: '/?filter=events', permanent: true},
    ]);
  },
};

export default withSentryConfig(withPayload(nextConfig), {
  org: 'allan-pichardo',
  project: 'allanpichardocom',
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  reactComponentAnnotation: {
    enabled: true,
  },
  webpack: {
    excludeServerRoutes: ['/health'],
    treeshake: {
      removeDebugLogging: true,
    },
  },
});
