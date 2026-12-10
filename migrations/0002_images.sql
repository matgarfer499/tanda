-- The picture of a dish, uploaded by the publisher (the coach). In D1 because R2 needs a payment
-- method. `preview` is a ~24 px JPEG as base64 (at most 2 KB) that the list answer carries, so
-- the phone can paint a blurred stand-in before the picture arrives. `jpeg` comes last: reading
-- the list never has to go past the row's first page.
CREATE TABLE images (
	recipe TEXT PRIMARY KEY,
	at TEXT NOT NULL,
	preview TEXT,
	jpeg BLOB NOT NULL
);
