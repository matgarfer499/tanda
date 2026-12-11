-- The phones and browsers that asked for timer notifications: what the browser's push service
-- gave it. `endpoint` is only ever one of the push services worker/push.ts allows.
CREATE TABLE push_subscriptions (
	endpoint TEXT PRIMARY KEY,
	p256dh TEXT NOT NULL,
	auth TEXT NOT NULL,
	at TEXT NOT NULL
) WITHOUT ROWID;
