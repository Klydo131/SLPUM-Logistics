export default {
  poweredByHeader: false,
  agentRules: false,
  serverExternalPackages: ['pg', '@electric-sql/pglite'],
  // Files that the program reads while it runs. Without this a host would leave them behind.
  outputFileTracingIncludes: { '/**': ['supabase/migrations/*.sql', 'certs/*.crt', ...(process.env.DEMO === '1' ? ['node_modules/@electric-sql/pglite/dist/**'] : [])] },
  experimental: { serverActions: { bodySizeLimit: '1mb' } },
  headers: async () => [{ source: '/:path*', headers: [
    ['X-Content-Type-Options', 'nosniff'], ['X-Frame-Options', 'DENY'], ['Referrer-Policy', 'same-origin'], ['Cross-Origin-Opener-Policy', 'same-origin'], ['Cross-Origin-Resource-Policy', 'same-origin'],
    ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'], ['Strict-Transport-Security', 'max-age=31536000'],
  ].map(([key, value]) => ({ key, value })) }],
};
