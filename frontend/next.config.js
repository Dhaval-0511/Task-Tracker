const api = process.env.RENDER_API_ORIGIN
if (process.env.VERCEL && (!api || !api.startsWith('https://'))) {
  throw Error(
    'Set RENDER_API_ORIGIN to the HTTPS URL of the Render web service',
  )
}
if (api && new URL(api).origin !== api)
  throw Error('Use an origin without a path or trailing slash')
module.exports = {
  ...(api ? { outputFileTracingRoot: __dirname } : {}),
  async rewrites() {
    return api
      ? [{ source: '/api/:path*', destination: api + '/api/:path*' }]
      : []
  },
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 2 },
}
