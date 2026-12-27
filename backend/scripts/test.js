const test = require('node:test')
const assert = require('node:assert/strict')
const { pool } = require('../src/db')
const service = require('../src/service')
test('Neon planner SQL', async (t) => {
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    // Exercise the production queries inside this same rollback-only transaction.
    t.mock.method(pool, 'query', c.query.bind(c))
    const { user_id: id } = (
      await c.query('select user_id from app_user order by user_id limit 1')
    ).rows[0]
    await t.test(
      'a status save returns the changed row ID and status',
      async () => {
        for (const kind of ['daily', 'monthly']) {
          const date = kind === 'daily' ? 'task_date' : 'month_start'
          const input = {
            title: 'Status test',
            notes: 'Test',
            status_code: 'pending',
            [date]: '2026-12-01',
          }
          const [{ id: task }] = await service.execute(
            kind,
            'create',
            id,
            null,
            input,
          )
          const save = (user) =>
            service.execute(kind, 'status', user, task, { status_code: 'half' })
          assert.deepEqual(await save(-1), [])
          assert.deepEqual(await save(id), [{ id: task, status_code: 'half' }])
          const rows = await service.execute(kind, 'list', id, null, {
            from: input[date],
            to: input[date],
          })
          const row = rows.find((r) => r.id === task)
          assert.equal(row.status_code, 'half')
          assert.equal(row.user_id, undefined)
          if (kind === 'daily') assert.equal(row.moved_to_tomorrow, false)
        }
      },
    )
    await t.test('overdue, 2 days, 5 days and resolved', async () => {
      const inserted = await c.query(
        "insert into reminder(user_id,category_id,title,due_date) select $1,1,'Window test',today_ist()+d from unnest(array[-1,2,5]) d returning reminder_id",
        [id],
      )
      const ids = inserted.rows.map((r) => r.reminder_id)
      const active = (await service.alerts(id)).filter((r) =>
        ids.includes(r.reminder_id),
      )
      assert.deepEqual(
        active.map((r) => r.days_left),
        [-1, 2],
      )
      const list = await service.execute('reminders', 'list', id, null, {
        from: active[0].due_date,
        to: active[1].due_date,
      })
      assert.equal(
        list.find((r) => r.id === active[0].reminder_id).icon,
        'flag',
      )
      const alerts = async () =>
        (
          await c.query(
            'select days_left from v_active_alerts where reminder_id=any($1) order by days_left',
            [ids],
          )
        ).rows.map((r) => r.days_left)
      assert.deepEqual(await alerts(), [-1, 2])
      await c.query(
        'update reminder set is_done=true where reminder_id=any($1)',
        [ids],
      )
      assert.deepEqual(await alerts(), [])
    })
    await t.test('Sunday to Monday only once', async () => {
      const task = (
        await c.query(
          "insert into daily_task(user_id,title,task_date) values($1,'Carry test','2026-12-27') returning daily_task_id",
          [id],
        )
      ).rows[0].daily_task_id
      for (let i = 0; i < 2; i++)
        await c.query('select set_for_tomorrow($1,$2)', [task, id])
      assert.deepEqual(
        (
          await c.query(
            'select task_date from daily_task where carried_from_id=$1',
            [task],
          )
        ).rows,
        [{ task_date: '2026-12-28' }],
      )
    })
  } finally {
    await c.query('ROLLBACK')
    c.release()
    await pool.end()
  }
})
