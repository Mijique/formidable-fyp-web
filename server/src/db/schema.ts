/**
 * Normalised PostgreSQL schema (3NF). Runs on Supabase in production and on PGlite locally.
 * Knowledge base tables (exercises, steps, mistakes, rules, mistake types) are data, not code:
 * adding an exercise means inserting rows, not changing the app.
 */
export const SCHEMA_SQL = /* sql */ `
CREATE TABLE IF NOT EXISTS users (
  user_id       TEXT PRIMARY KEY,
  display_name  TEXT,
  photo_url     TEXT,
  level         TEXT NOT NULL DEFAULT 'INTERMEDIATE' CHECK (level IN ('BEGINNER', 'INTERMEDIATE')),
  unit          TEXT NOT NULL DEFAULT 'KG' CHECK (unit IN ('KG', 'LB')),
  voice_on      BOOLEAN NOT NULL DEFAULT TRUE,
  rest_sec      INTEGER NOT NULL DEFAULT 90 CHECK (rest_sec BETWEEN 30 AND 300),
  height_cm     REAL,
  weight_kg     REAL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mistake_types (
  mistake_code  TEXT PRIMARY KEY,
  label         TEXT NOT NULL,
  tip           TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exercises (
  exercise_id      TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  split_day        TEXT NOT NULL CHECK (split_day IN ('PUSH', 'PULL', 'LEG')),
  muscles          TEXT NOT NULL,
  bench_angle_min  REAL,
  bench_angle_max  REAL,
  live_coach       BOOLEAN NOT NULL DEFAULT FALSE,
  phone_placement  TEXT
);

CREATE TABLE IF NOT EXISTS exercise_steps (
  exercise_id  TEXT NOT NULL REFERENCES exercises (exercise_id) ON DELETE CASCADE,
  step_no      INTEGER NOT NULL,
  instruction  TEXT NOT NULL,
  PRIMARY KEY (exercise_id, step_no)
);

CREATE TABLE IF NOT EXISTS exercise_common_mistakes (
  exercise_id  TEXT NOT NULL REFERENCES exercises (exercise_id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  description  TEXT NOT NULL,
  PRIMARY KEY (exercise_id, position)
);

CREATE TABLE IF NOT EXISTS exercise_rules (
  rule_id             TEXT PRIMARY KEY,
  exercise_id         TEXT NOT NULL REFERENCES exercises (exercise_id) ON DELETE CASCADE,
  camera_position     TEXT NOT NULL CHECK (camera_position IN ('A_SIDE', 'B_FOOT_END', 'BOTH')),
  mistake_code        TEXT NOT NULL REFERENCES mistake_types (mistake_code),
  metric              TEXT NOT NULL,
  operator            TEXT NOT NULL CHECK (operator IN ('>', '<', 'range')),
  threshold           REAL NOT NULL,
  beginner_tolerance  REAL NOT NULL DEFAULT 0,
  priority            INTEGER NOT NULL,
  message             TEXT NOT NULL,
  source              TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS schedule_days (
  day_of_week  INTEGER PRIMARY KEY CHECK (day_of_week BETWEEN 1 AND 7),
  split_day    TEXT NOT NULL CHECK (split_day IN ('PUSH', 'PULL', 'LEG', 'REST'))
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  session_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  split_day   TEXT NOT NULL,
  source      TEXT NOT NULL DEFAULT 'LIVE' CHECK (source IN ('LIVE', 'VIDEO')),
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS set_records (
  set_id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id       INTEGER NOT NULL REFERENCES workout_sessions (session_id) ON DELETE CASCADE,
  exercise_id      TEXT NOT NULL REFERENCES exercises (exercise_id),
  set_no           INTEGER NOT NULL,
  camera_position  TEXT NOT NULL CHECK (camera_position IN ('A_SIDE', 'B_FOOT_END')),
  weight           REAL NOT NULL CHECK (weight >= 0),
  reps_count       INTEGER NOT NULL CHECK (reps_count >= 0),
  set_score        REAL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rep_records (
  rep_id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  set_id           INTEGER NOT NULL REFERENCES set_records (set_id) ON DELETE CASCADE,
  rep_no           INTEGER NOT NULL,
  score            REAL NOT NULL,
  min_elbow_angle  REAL NOT NULL,
  max_elbow_angle  REAL NOT NULL,
  eccentric_sec    REAL NOT NULL,
  max_flare_angle  REAL
);

CREATE TABLE IF NOT EXISTS mistake_events (
  event_id      INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rep_id        INTEGER NOT NULL REFERENCES rep_records (rep_id) ON DELETE CASCADE,
  mistake_code  TEXT NOT NULL REFERENCES mistake_types (mistake_code)
);

-- Days that keep a streak without a workout: a punch in on a rest day, or a missed day that was restored.
CREATE TABLE IF NOT EXISTS streak_days (
  user_id  TEXT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  day      DATE NOT NULL,
  kind     TEXT NOT NULL CHECK (kind IN ('PUNCH', 'RESTORE')),
  PRIMARY KEY (user_id, day)
);

-- Short facts Dobby keeps about a user, such as their goal. The chat itself is never saved.
CREATE TABLE IF NOT EXISTS dobby_memories (
  memory_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  fact       TEXT NOT NULL,
  UNIQUE (user_id, fact)
);

-- Added later, so databases that already have the users table get them too.
ALTER TABLE users ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age BETWEEN 13 AND 100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IN ('MALE', 'FEMALE'));
-- The user's own week, Monday first. NULL follows schedule_days.
ALTER TABLE users ADD COLUMN IF NOT EXISTS week_plan TEXT[] CHECK (cardinality(week_plan) = 7);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON workout_sessions (user_id, started_at);
CREATE INDEX IF NOT EXISTS idx_sets_session ON set_records (session_id);
CREATE INDEX IF NOT EXISTS idx_reps_set ON rep_records (set_id);
CREATE INDEX IF NOT EXISTS idx_mistakes_rep ON mistake_events (rep_id);
`;
