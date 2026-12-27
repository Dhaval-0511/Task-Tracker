require('../src/db')
const { execFile } = require('node:child_process')
const run = require('node:util').promisify(execFile)
const fs = require('node:fs/promises')
const path = require('node:path')
const dir = path.resolve(process.env.BACKUP_DIR || 'backups')
const pg = (cmd) =>
  process.platform === 'win32'
    ? path.resolve('.local/pgsql/bin/' + cmd + '.exe')
    : cmd
async function backup() {
  const url = new URL(process.env.DATABASE_URL)
  const env = {
    ...process.env,
    PGHOST: url.hostname.replace('-pooler.', '.'),
    PGDATABASE: url.pathname.slice(1),
    PGUSER: url.username,
    PGPASSWORD: url.password,
    PGSSLMODE: 'verify-full',
    PGSSLROOTCERT: path.join(dir, 'trusted-roots.pem'),
    PGCHANNELBINDING: 'require',
    PGCONNECT_TIMEOUT: '20',
  }
  const day = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
  }).format(new Date())
  await fs.mkdir(dir, { recursive: true, mode: 0o700 })
  const target = path.join(dir, 'mylife-' + day + '.dump')
  if ((await fs.readdir(dir)).includes(path.basename(target))) return
  await fs.writeFile(
    env.PGSSLROOTCERT,
    require('node:tls').rootCertificates.join('\n'),
  )
  const temp = target + '.partial'
  await run(pg('pg_dump'), ['-Fc', '--no-acl', '--no-owner', '-f', temp], {
    env,
    windowsHide: true,
  })
  await run(pg('pg_restore'), ['--list', temp], { windowsHide: true })
  await fs.rename(temp, target)
  const files = (await fs.readdir(dir))
    .filter((f) => /^mylife-\d{4}-\d\d-\d\d\.dump$/.test(f))
    .sort()
  for (const file of files.slice(0, -14)) await fs.unlink(path.join(dir, file))
  console.log('Verified archive directory for ' + day)
}
function schedule() {
  let running = false
  async function check() {
    if (running) return
    running = true
    try {
      await backup()
    } catch (e) {
      console.error('Backup failed', e.code, e.stderr)
    } finally {
      running = false
    }
  }
  check()
  setInterval(check, 3600000).unref()
}
module.exports = { schedule }
if (require.main === module)
  backup().catch((e) => {
    console.error(e.code, e.stderr)
    process.exitCode = 1
  })
