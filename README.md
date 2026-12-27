<div align="center">
  <img src="frontend/app/icon.svg" width="60" alt="" />
  <h1>MyLife Planner</h1>
  <p><strong>A personal planner for today’s tasks, monthly goals and dates you can’t afford to miss.</strong></p>
  <p>
    <a href="#daily-planner">Daily planner</a> &nbsp; · &nbsp;
    <a href="#monthly-goals">Monthly goals</a> &nbsp; · &nbsp;
    <a href="#reminders">Reminders</a>
  </p>
</div>

![Daily planner showing a week in December, four tasks in different states and an insurance reminder](docs/daily.png)

## Daily planner

Open the planner to see today’s list and the rest of the week. Each day shows how many tasks are complete. Select a day, jump to a date with the calendar or return to **Today** with one click.

- Add a title and notes, edit an entry or change its status directly in the list.
- Choose **Set for tomorrow** to carry a task forward, even from Sunday into a new week.
- Keep the original entry in place. A label shows it was carried forward, and a second click can’t create another copy.

## Monthly goals

![Monthly goals with an overall progress ring and individual goal statuses](docs/monthly.png)

Give each month its own list and see partial progress count toward the total. If two of four goals are complete and another is halfway done, the progress ring shows **63%** after rounding.

| Status | What it means | Progress |
| --- | --- | ---: |
| 🟠 Pending | Still on the list | 0% |
| 🔴 Not Done | Left unfinished | 0% |
| 🔵 50% Done | Halfway there | 50% |
| 🟢 Complete | Finished and crossed off | 100% |

## Reminders

![Reminder calendar with dates marked for insurance renewal, a project submission and vehicle service](docs/reminders.png)

Pick a calendar date to schedule a deadline, submission, vehicle insurance renewal, service appointment or other reminder.

**Two days before the due date**, a red alert appears across the planner. It stays visible after the deadline until you mark the reminder done. Each reminder can have its own warning period.

For recurring dates, choose an interval in months. Finish an annual insurance renewal, for example, and the planner schedules the next one 12 months later.

---

### Personal by design

- **One account** with private sign-in and a 15-minute session.
- **One calendar** using India Standard Time, Monday-to-Sunday weeks and dates in `DD/MM/YY` format.
- **Desktop and mobile layouts** with a dark theme, a scrollable week and touch-friendly controls.

<div align="center">
  <sub>Next.js &nbsp; · &nbsp; React &nbsp; · &nbsp; Bootstrap &nbsp; · &nbsp; Express &nbsp; · &nbsp; Neon PostgreSQL</sub>
  <br />
  <sub>All screenshots use fictional planner entries.</sub>
</div>
