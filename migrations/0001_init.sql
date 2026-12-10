-- The published weeks, one JSON document each, as validated by the contract.
CREATE TABLE weeks (
	week_id TEXT PRIMARY KEY,
	generated_at TEXT NOT NULL,
	doc TEXT NOT NULL
) WITHOUT ROWID;

-- What the phone writes back. One row per thing a write is about; `at` decides which write
-- stays. Apart from `weeks` on purpose: publishing a week again never touches this table.
--   kind    scope     key
--   tick    week_id   shopping item
--   cooked  week_id   meal/recipe
--   rating  week_id   recipe
--   swap    week_id   meal
--   pantry  ''        food_id/unit
CREATE TABLE state (
	kind TEXT NOT NULL,
	scope TEXT NOT NULL,
	key TEXT NOT NULL,
	-- UTC, ISO 8601 with milliseconds, so text order is time order.
	at TEXT NOT NULL,
	body TEXT NOT NULL,
	PRIMARY KEY (kind, scope, key)
) WITHOUT ROWID;

-- The cook's own photo of a dish, resized on the phone. In D1 because R2 needs a payment method.
CREATE TABLE photos (
	recipe TEXT PRIMARY KEY,
	at TEXT NOT NULL,
	jpeg BLOB NOT NULL
);
