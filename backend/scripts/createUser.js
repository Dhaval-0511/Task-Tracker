const fs = require('node:fs')
const { randomBytes } = require('node:crypto')
const { Client } = require('pg')
const { options } = require('../src/db')
const bcrypt = require('bcryptjs')
const random = () => randomBytes(32).toString('hex')
async function setup() {
  const username = process.env.PLANNER_USERNAME?.trim()
  if (!username || username.length > 50) throw Error('Set PLANNER_USERNAME')
  const url = new URL(
    require('dotenv').parse(fs.readFileSync('.local/.env')).OWNER,
  )
  url.hostname = url.hostname.replace('-pooler.', '.')
  const admin = new Client(options(url))
  await admin.connect()
  const exists = await admin.query(
    "select 1 from pg_database where datname='mylife'",
  )
  if (!exists.rowCount) await admin.query('CREATE DATABASE mylife')
  await admin.end()
  url.pathname = '/mylife'
  const db = new Client(options(url))
  await db.connect()
  if (
    (await db.query("select to_regclass('public.app_user') as users")).rows[0]
      .users
  )
    throw Error('Existing planner detected')
  const pass = random()
  const login = process.env.PLANNER_INITIAL_PASSWORD
  if (!login || login.length < 12 || Buffer.byteLength(login) > 72)
    throw Error(
      'Set PLANNER_INITIAL_PASSWORD (12 characters minimum, 72 bytes maximum)',
    )
  const app = new URL(url)
  app.username = 'mylife_runtime'
  app.password = pass
  app.hostname = app.hostname.replace('.c-', '-pooler.c-')
  fs.writeFileSync(
    'backend/.env',
    require('../src/secrets').seal(app.href, random()) +
      '\nCORS_ORIGIN=http://localhost:3000\n',
    { flag: 'wx' },
  )
  await db.query(
    fs.readFileSync('schema.sql', 'utf8').replace(/COMMIT;\s*$/, ''),
  )
  await db.query("CREATE ROLE mylife_runtime LOGIN PASSWORD '" + pass + "'")
  await db.query(`GRANT CONNECT ON DATABASE mylife TO mylife_runtime;
 GRANT USAGE ON SCHEMA public TO mylife_runtime;
 GRANT SELECT ON ALL TABLES IN SCHEMA public TO mylife_runtime;
 GRANT INSERT,UPDATE,DELETE ON reminder,daily_task,monthly_task TO mylife_runtime;
 GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO mylife_runtime`)
  await db.query('insert into app_user(username,password_hash) values($1,$2)', [
    username,
    await bcrypt.hash(login, 12),
  ])
  await db.query('COMMIT')
  await db.end()
  console.log('Planner created')
}
setup().catch((e) => {
  console.error(e.code, e.message.replace(/postgresql:\/\/\S+/g, '[private]'))
  process.exit(1)
})
