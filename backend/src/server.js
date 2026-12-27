const { pool } = require('./db')
const express = require('express')
const helmet = require('helmet')
const cors = require('cors')
const { router, auth } = require('./api')
const dev = !process.argv.includes('--production')
process.env.NODE_ENV = dev ? 'development' : 'production'
const origin = process.env.CORS_ORIGIN
if (
  !pool ||
  (!origin.startsWith('https://') && origin !== 'http://localhost:3000')
)
  throw Error('Configure database and HTTPS origin')
const apiOnly = process.argv.includes('--api-only')
if (apiOnly && !origin.startsWith('https://') && process.env.RENDER)
  throw Error('Set CORS_ORIGIN to the frontend HTTPS origin')
const app = express()
app.set('trust proxy', apiOnly && process.env.RENDER ? 1 : 'loopback')
app.use((req, res, next) => {
  res.locals.nonce = require('node:crypto').randomBytes(24).toString('base64')
  next()
})
app.use(
  helmet({
    strictTransportSecurity: origin.startsWith('https:'),
    contentSecurityPolicy: {
      directives: {
        'script-src': [
          "'self'",
          (req, res) => "'nonce-" + res.locals.nonce + "'",
          ...(dev ? ["'unsafe-eval'"] : []),
        ],
        'upgrade-insecure-requests': null,
        'frame-ancestors': ["'none'"],
        'object-src': ["'none'"],
        'script-src-attr': ["'none'"],
      },
    },
  }),
)
app.use(require('cookie-parser')())
app.use(
  '/api',
  cors({ origin, credentials: true }),
  express.json({ limit: '32kb' }),
  router,
)
app.use((err, req, res, next) => {
  const bad =
    err.name === 'ZodError' || err.status === 400 || err.status === 413
  if (!bad) console.error(err.code || err.name)
  res.status(bad ? 400 : 500).json({
    error: bad
      ? 'Check the fields and try again.'
      : 'Unable to reach your planner. Please retry.',
  })
})
if (apiOnly) {
  app.get('/healthz', (req, res) => res.json({ ok: true }))
  app.listen(
    process.env.PORT || 4000,
    process.env.RENDER ? '0.0.0.0' : '127.0.0.1',
    () => console.log('Planner API ready'),
  )
} else {
  const next = require('next')({
    dev,
    dir: require('path').resolve('frontend'),
    webpack: true,
  })
  next.prepare().then(() => {
    const handle = next.getRequestHandler()
    app.use((req, res) => {
      req.headers['content-security-policy'] = res.getHeader(
        'Content-Security-Policy',
      )
      if (!req.path.startsWith('/_next/static/'))
        res.set('Cache-Control', 'private, no-store')
      if (
        !req.path.startsWith('/_next/') &&
        req.path !== '/login' &&
        req.path !== '/dusk.svg' &&
        req.path !== '/icon.svg' &&
        !auth(req)
      )
        return res.redirect('/login')
      return handle(req, res)
    })
    app.listen(process.env.PORT || 3000, '127.0.0.1', () =>
      console.log('Planner ready at ' + origin),
    )
  })
  if (!dev) require('../scripts/backup').schedule()
}
