const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const dotenv = require('dotenv')
const file = path.resolve(__dirname, '../.env')

// Keep secret values off the command line and out of PowerShell history.
function dpapi(action, input) {
  const script = `
    $ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.Security
    $bytes=[Convert]::FromBase64String([Console]::In.ReadToEnd())
    $result=[Security.Cryptography.ProtectedData]::${action}($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
    [Console]::Write([Convert]::ToBase64String($result))
  `
  const output = execFileSync(
    path.join(
      process.env.SystemRoot,
      'System32/WindowsPowerShell/v1.0/powershell.exe',
    ),
    ['-NoProfile', '-NonInteractive', '-Command', script],
    { windowsHide: true, input: input.toString('base64'), encoding: 'utf8' },
  )
  return Buffer.from(output, 'base64')
}
function seal(databaseUrl, secret) {
  const data = Buffer.from(
    JSON.stringify({ DATABASE_URL: databaseUrl, JWT_SECRET: secret }),
  )
  const encrypted = dpapi('Protect', data)
  if (!dpapi('Unprotect', encrypted).equals(data))
    throw Error('Could not verify encrypted configuration')
  return 'PLANNER_DPAPI=' + encrypted.toString('base64')
}
function load() {
  dotenv.config({ path: file, quiet: true })
  if (process.env.PLANNER_DPAPI) {
    const data = JSON.parse(
      dpapi(
        'Unprotect',
        Buffer.from(process.env.PLANNER_DPAPI, 'base64'),
      ).toString(),
    )
    process.env.DATABASE_URL = data.DATABASE_URL
    process.env.JWT_SECRET = data.JWT_SECRET
  }
}
if (require.main === module) {
  const raw = fs.readFileSync(file, 'utf8')
  const config = dotenv.parse(raw)
  if (config.PLANNER_DPAPI) throw Error('Already encrypted')
  if (!config.DATABASE_URL || !config.JWT_SECRET)
    throw Error('Missing configuration')
  const result =
    seal(config.DATABASE_URL, config.JWT_SECRET) +
    '\n' +
    raw.replace(/^(DATABASE_URL|JWT_SECRET)=.*\r?\n?/gm, '')
  const temp = file + '.protected'
  fs.writeFileSync(temp, result, { flag: 'wx' })
  fs.renameSync(temp, file)
  console.log('Encrypted and verified Windows user configuration')
}
module.exports = { load, seal }
