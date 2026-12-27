const { pool } = require('./db')
const specs = {
  daily: ['daily_task', 'task_date', 'status_code'],
  monthly: ['monthly_task', 'month_start', 'status_code'],
  reminders: [
    'reminder',
    'due_date',
    'category_id',
    'alert_days_before',
    'repeat_months',
    'is_done',
  ],
}
async function execute(kind, action, user, id, data) {
  const [table, date, ...extra] = specs[kind]
  const key = table + '_id'
  const where = ' WHERE user_id=$1 AND ' + key + '=$2'
  const fields = ['title', 'notes', date, ...extra]
  const values = fields.map((k) => data[k])
  const run = async (sql, params = [user, id]) =>
    (await pool.query(sql, params)).rows
  switch (action) {
    case 'list': {
      const source =
        kind === 'daily'
          ? 'v_daily_task'
          : kind === 'monthly'
            ? 'monthly_task'
            : 'reminder JOIN reminder_category USING(category_id)'
      const from = data.month ? data.month + '-01' : data.from
      const columns = [...fields]
      if (kind === 'daily') columns.push('moved_to_tomorrow')
      if (kind === 'reminders') columns.push('name', 'icon')
      return run(
        `SELECT ${key} AS id, ${columns} FROM ${source} WHERE user_id=$1 AND ${date} BETWEEN $2 AND $3 ORDER BY ${date},${key}`,
        [user, from, data.to || from],
      )
    }
    case 'create':
      return run(
        `INSERT INTO ${table}(user_id,${fields}) VALUES ($1,${fields.map((_, i) => '$' + (i + 2))}) RETURNING ${key} AS id`,
        [user, ...values],
      )
    case 'edit':
      return run(
        `UPDATE ${table} SET ${fields.map((f, i) => f + '=$' + (i + 3))}${where} RETURNING ${key} AS id`,
        [user, id, ...values],
      )
    case 'status':
      return run(
        `UPDATE ${table} SET status_code=$3${where} RETURNING ${key} AS id, status_code`,
        [user, id, data.status_code],
      )
    case 'delete':
      return run(`DELETE FROM ${table}${where} RETURNING ${key} AS id`)
    // Each statement and its triggers/function run in one PostgreSQL transaction.
    case 'done':
      return run(
        'UPDATE reminder SET is_done=true' +
          where +
          ' RETURNING reminder_id AS id',
      )
    case 'tomorrow':
      return run(
        'SELECT set_for_tomorrow(daily_task_id,user_id) AS id FROM daily_task' +
          where,
      )
  }
}
module.exports = {
  execute,
  user: async (name) =>
    (await pool.query('SELECT * FROM app_user WHERE username=$1', [name]))
      .rows[0],
  alerts: async (id) =>
    (
      await pool.query(
        'SELECT reminder_id, title, due_date, days_left FROM v_active_alerts WHERE user_id=$1 ORDER BY due_date',
        [id],
      )
    ).rows,
}
