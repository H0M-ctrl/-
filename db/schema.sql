-- H0M SPIN & TRUTH — PostgreSQL Production Schema
-- Use this schema when deploying with a managed PostgreSQL database.

CREATE TABLE IF NOT EXISTS rooms (
  code VARCHAR(8) PRIMARY KEY,
  phase VARCHAR(16) NOT NULL DEFAULT 'lobby',
  round_number INTEGER NOT NULL DEFAULT 0,
  game_mode VARCHAR(24) NOT NULL DEFAULT 'truth',
  voice_mode VARCHAR(24) NOT NULL DEFAULT 'open',
  settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS room_players (
  id UUID PRIMARY KEY,
  room_code VARCHAR(8) NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  display_name VARCHAR(32) NOT NULL,
  avatar VARCHAR(24) NOT NULL,
  is_owner BOOLEAN NOT NULL DEFAULT FALSE,
  seat_index INTEGER NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS custom_questions (
  id VARCHAR(48) PRIMARY KEY,
  room_code VARCHAR(8) NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  category VARCHAR(24) NOT NULL,
  question_type VARCHAR(16) NOT NULL DEFAULT 'truth',
  text_ar TEXT NOT NULL,
  text_en TEXT NOT NULL,
  added_by VARCHAR(32) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_room_players_room ON room_players(room_code);
CREATE INDEX IF NOT EXISTS idx_custom_questions_room ON custom_questions(room_code);
