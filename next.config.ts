import type { NextConfig } from 'next';
const security = [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }];
export default {
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: security }, { source: '/img/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }] }],
  // A returning visitor lands on the language they last chose.
  redirects: async () => [...['ar', 'fa', 'tr'].map((l) => ({ source: '/', has: [{ type: 'cookie' as const, key: 'parisa_lang', value: l }], destination: `/${l}`, permanent: false })), { source: '/', destination: '/en', permanent: false }],
} satisfies NextConfig;
