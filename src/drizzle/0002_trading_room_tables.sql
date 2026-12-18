DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE profile (
  id INTEGER PRIMARY KEY,
  nickname TEXT NOT NULL DEFAULT '',
  character_name TEXT NOT NULL DEFAULT '',
  discipline TEXT NOT NULL DEFAULT '',
  focus TEXT NOT NULL DEFAULT '',
  onboarded INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE econ_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  time_text TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  importance INTEGER NOT NULL DEFAULT 2,
  previous TEXT NOT NULL DEFAULT '',
  forecast TEXT NOT NULL DEFAULT '',
  actual TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  is_example INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE watchlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  market TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  is_example INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE price_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  watch_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  price REAL NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  is_example INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  symbol TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT '观望',
  entry_price REAL,
  exit_price REAL,
  pnl REAL,
  emotion TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT '',
  review TEXT NOT NULL DEFAULT '',
  lesson TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 3,
  is_example INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE checkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  mood TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  is_example INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
