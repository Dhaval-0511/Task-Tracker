-- MyLife Planner : normalized PostgreSQL schema (3NF / BCNF)
-- Run: psql -U postgres -d mylife -f schema.sql

BEGIN;

-- ========== HELPERS ==========
CREATE OR REPLACE FUNCTION today_ist() RETURNS DATE
LANGUAGE sql STABLE AS $$ SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date $$;

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- ========== LOOKUP TABLES ==========
CREATE TABLE task_status (
  status_code      VARCHAR(10) PRIMARY KEY,
  label            VARCHAR(20) NOT NULL UNIQUE,
  progress_percent SMALLINT    NOT NULL CHECK (progress_percent BETWEEN 0 AND 100),
  sort_order       SMALLINT    NOT NULL UNIQUE
);
INSERT INTO task_status VALUES
 ('pending',  'Pending',   0,   1),
 ('not_done', 'Not Done',  0,   2),
 ('half',     '50% Done',  50,  3),
 ('complete', 'Complete',  100, 4);

CREATE TABLE reminder_category (
  category_id SMALLSERIAL PRIMARY KEY,
  name        VARCHAR(40) NOT NULL UNIQUE,
  icon        VARCHAR(40) NOT NULL DEFAULT 'bell'
);
INSERT INTO reminder_category (name, icon) VALUES
 ('Deadline','flag'), ('Submission','file-earmark-text'),
 ('Vehicle Insurance','shield-check'), ('Vehicle Service','wrench'), ('Other','bell');

-- ========== CORE TABLES ==========
CREATE TABLE app_user (
  user_id       SERIAL PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE reminder (
  reminder_id       SERIAL PRIMARY KEY,
  user_id           INT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
  category_id       SMALLINT NOT NULL REFERENCES reminder_category(category_id),
  title             VARCHAR(150) NOT NULL CHECK (length(trim(title)) > 0),
  notes             TEXT,
  due_date          DATE NOT NULL,
  alert_days_before SMALLINT NOT NULL DEFAULT 2 CHECK (alert_days_before BETWEEN 0 AND 60),
  repeat_months     SMALLINT CHECK (repeat_months IS NULL OR repeat_months BETWEEN 1 AND 120),
  is_done           BOOLEAN NOT NULL DEFAULT FALSE,
  done_at           TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_done_consistency CHECK ((is_done AND done_at IS NOT NULL) OR (NOT is_done AND done_at IS NULL))
);

CREATE TABLE monthly_task (
  monthly_task_id SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
  month_start DATE NOT NULL CHECK (month_start = date_trunc('month', month_start)::date),
  title       VARCHAR(150) NOT NULL CHECK (length(trim(title)) > 0),
  notes       TEXT,
  status_code VARCHAR(10) NOT NULL DEFAULT 'pending' REFERENCES task_status(status_code),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE daily_task (
  daily_task_id   SERIAL PRIMARY KEY,
  user_id         INT NOT NULL REFERENCES app_user(user_id) ON DELETE CASCADE,
  task_date       DATE NOT NULL,
  title           VARCHAR(150) NOT NULL CHECK (length(trim(title)) > 0),
  notes           TEXT,
  status_code     VARCHAR(10) NOT NULL DEFAULT 'pending' REFERENCES task_status(status_code),
  carried_from_id INT UNIQUE REFERENCES daily_task(daily_task_id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_not_self_carry CHECK (carried_from_id IS NULL OR carried_from_id <> daily_task_id)
);

-- ========== INDEXES ==========
CREATE INDEX idx_reminder_active ON reminder (user_id, due_date) WHERE is_done = FALSE;
CREATE INDEX idx_monthly_user_month ON monthly_task (user_id, month_start);
CREATE INDEX idx_daily_user_date ON daily_task (user_id, task_date);

-- ========== TRIGGERS ==========
CREATE TRIGGER trg_reminder_upd BEFORE UPDATE ON reminder     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_monthly_upd  BEFORE UPDATE ON monthly_task FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_daily_upd    BEFORE UPDATE ON daily_task   FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- keep done_at in sync with is_done
CREATE OR REPLACE FUNCTION reminder_done_sync() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.is_done AND NEW.done_at IS NULL THEN NEW.done_at := now(); END IF;
  IF NOT NEW.is_done THEN NEW.done_at := NULL; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_reminder_done_sync BEFORE INSERT OR UPDATE ON reminder
FOR EACH ROW EXECUTE FUNCTION reminder_done_sync();

-- repeating reminder: when marked done, auto-create the next one
CREATE OR REPLACE FUNCTION reminder_repeat_next() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.is_done AND NOT OLD.is_done AND NEW.repeat_months IS NOT NULL THEN
    INSERT INTO reminder (user_id, category_id, title, notes, due_date, alert_days_before, repeat_months)
    VALUES (NEW.user_id, NEW.category_id, NEW.title, NEW.notes,
            (NEW.due_date + make_interval(months => NEW.repeat_months))::date,
            NEW.alert_days_before, NEW.repeat_months);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_reminder_repeat AFTER UPDATE ON reminder
FOR EACH ROW EXECUTE FUNCTION reminder_repeat_next();

-- ========== STORED FUNCTION: SET FOR TOMORROW ==========
CREATE OR REPLACE FUNCTION set_for_tomorrow(p_task_id INT, p_user_id INT)
RETURNS INT LANGUAGE plpgsql AS $$
DECLARE new_id INT;
BEGIN
  INSERT INTO daily_task (user_id, task_date, title, notes, status_code, carried_from_id)
  SELECT user_id, task_date + 1, title, notes, 'pending', daily_task_id
  FROM daily_task WHERE daily_task_id = p_task_id AND user_id = p_user_id
  ON CONFLICT (carried_from_id) DO NOTHING
  RETURNING daily_task_id INTO new_id;
  RETURN new_id;   -- NULL means already carried or task not found
END $$;

-- ========== VIEWS ==========
-- red alert banner: not done AND inside alert window (overdue included)
CREATE VIEW v_active_alerts AS
SELECT r.reminder_id, r.user_id, r.title, c.name AS category, c.icon,
       r.due_date, (r.due_date - today_ist()) AS days_left,
       CASE WHEN r.due_date < today_ist() THEN 'OVERDUE' ELSE 'UPCOMING' END AS alert_state
FROM reminder r JOIN reminder_category c USING (category_id)
WHERE NOT r.is_done AND (r.due_date - today_ist()) <= r.alert_days_before
ORDER BY r.due_date;

-- monthly progress bar
CREATE VIEW v_monthly_progress AS
SELECT m.user_id, m.month_start, COUNT(*) AS total_tasks,
       ROUND(AVG(s.progress_percent), 0) AS progress_percent
FROM monthly_task m JOIN task_status s USING (status_code)
GROUP BY m.user_id, m.month_start;

-- daily tasks with status label and "moved" flag (derived, not stored)
CREATE VIEW v_daily_task AS
SELECT d.*, s.label AS status_label, s.progress_percent,
       EXISTS (SELECT 1 FROM daily_task n WHERE n.carried_from_id = d.daily_task_id) AS moved_to_tomorrow
FROM daily_task d JOIN task_status s USING (status_code);

-- per-day summary for week strip tiles
CREATE VIEW v_daily_summary AS
SELECT user_id, task_date, COUNT(*) AS total,
       COUNT(*) FILTER (WHERE status_code = 'complete') AS completed
FROM daily_task GROUP BY user_id, task_date;

COMMIT;
