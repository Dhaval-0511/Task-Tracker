const pg = require('pg')
require('./secrets').load()
pg.types.setTypeParser(1082, (s) => s)
function options(url) {
  const u = new URL(url)
  u.search = ''
  return {
    connectionString: u.href,
    ssl: { rejectUnauthorized: true },
    enableChannelBinding: true,
    connectionTimeoutMillis: 12000,
    idleTimeoutMillis: 60000,
    keepAlive: true,
    max: 5,
  }
}
module.exports = {
  options,
  pool:
    process.env.DATABASE_URL && new pg.Pool(options(process.env.DATABASE_URL)),
}
module.exports.pool?.on('error', (e) =>
  console.error('Idle connection closed', e.code),
)
