const router = require('express').Router()
const z = require('zod')
const { rateLimit } = require('express-rate-limit')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const service = require('./service')
const secret = process.env.JWT_SECRET
if (!secret || secret.length < 64) throw Error('Configure JWT_SECRET')
const cookie = {
  httpOnly: true,
  secure: process.env.CORS_ORIGIN.startsWith('https:'),
  sameSite: 'lax',
  path: '/',
}
const empty = z.strictObject({})
const date = z.iso.date().refine((d) => d >= '1000-01-01')
const range = z
  .strictObject({ from: date, to: date })
  .refine((v) => v.to >= v.from)
const status = {
  status_code: z.enum(['pending', 'not_done', 'half', 'complete']),
}
const common = {
  title: z.string().trim().min(1).max(150),
  notes: z.string().trim().max(5000).default(''),
}
const forms = {
  daily: z.strictObject({ ...common, ...status, task_date: date }),
  monthly: z.strictObject({
    ...common,
    ...status,
    month_start: date.refine((d) => d.endsWith('-01')),
  }),
  reminders: z.strictObject({
    ...common,
    due_date: date,
    category_id: z.int().min(1).max(5),
    alert_days_before: z.int().min(0).max(60).default(2),
    repeat_months: z.int().min(1).max(120).nullable().default(null),
    is_done: z.boolean().default(false),
  }),
}
const lifetime = 15 * 60
const session = (req) => {
  try {
    const token = jwt.verify(req.cookies.session, secret, {
      algorithms: ['HS256'],
      maxAge: lifetime,
    })
    if (!Number.isInteger(token.id) || token.exp - token.iat !== lifetime)
      return null
    return token
  } catch {
    return null
  }
}
const auth = (req) => session(req)?.id
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method !== 'GET' && req.headers.origin !== process.env.CORS_ORIGIN)
    return res.status(403).json({ error: 'Invalid origin' })
  if (
    req.method !== 'GET' ||
    !['/daily', '/monthly', '/reminders'].includes(req.path)
  )
    empty.parse(req.query)
  if (!['POST', 'PATCH', 'PUT'].includes(req.method))
    empty.parse(req.body ?? {})
  next()
})
router.post(
  '/auth/login',
  rateLimit({
    windowMs: 900000,
    limit: 5,
    skipSuccessfulRequests: true,
    message: { error: 'Try again in 15 minutes.' },
  }),
  async (req, res) => {
    const input = z
      .strictObject({
        username: z.string().trim().max(50),
        password: z.string().min(12).max(72),
      })
      .parse(req.body)
    const user = await service.user(input.username)
    const valid = await bcrypt.compare(
      input.password,
      user?.password_hash || '$2b$12$' + 'a'.repeat(53),
    )
    if (!user || !valid)
      return res.status(401).json({ error: 'Incorrect username or password.' })
    res
      .cookie(
        'session',
        jwt.sign({ id: user.user_id }, secret, { expiresIn: lifetime }),
        { ...cookie, maxAge: lifetime * 1000 },
      )
      .json({ data: true })
  },
)
router.use((req, res, next) => {
  req.login = session(req)
  req.user = req.login?.id
  if (!req.user) return res.status(401).json({ error: 'Please sign in.' })
  next()
})
router.post('/auth/logout', (req, res) => {
  empty.parse(req.body ?? {})
  res.clearCookie('session', cookie).json({ data: true })
})
router.get('/auth/me', (req, res) =>
  res.json({
    data: { id: req.user, expiresAt: req.login.exp * 1000, now: Date.now() },
  }),
)
router.get('/alerts', async (req, res) =>
  res.json({ data: await service.alerts(req.user) }),
)
for (const [kind, form] of Object.entries(forms)) {
  function route(method, path, action, schema = empty) {
    router[method]('/' + kind + path, async (req, res) => {
      const id = path
        ? z.coerce
            .number()
            .int()
            .positive()
            .max(2147483647)
            .parse(req.params.id)
        : null
      const input = schema.parse(
        method === 'get' ? req.query : (req.body ?? {}),
      )
      const rows = await service.execute(kind, action, req.user, id, input)
      if (action !== 'list' && !rows.length)
        return res.status(404).json({ error: 'Item no longer exists.' })
      res
        .status(action === 'create' ? 201 : 200)
        .json({ data: action === 'list' ? rows : rows[0] })
    })
  }
  route(
    'get',
    '',
    'list',
    kind === 'monthly'
      ? z.strictObject({
          month: z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[012])$/),
        })
      : range,
  )
  route('post', '', 'create', form)
  route('put', '/:id', 'edit', form)
  route('delete', '/:id', 'delete')
  if (kind === 'reminders') route('patch', '/:id/done', 'done')
  else route('patch', '/:id', 'status', z.strictObject(status))
  if (kind === 'daily') route('post', '/:id/tomorrow', 'tomorrow')
}
router.use((req, res) => res.status(404).json({ error: 'Unknown route' }))
module.exports = { router, auth }
