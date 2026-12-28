CREATE TABLE IF NOT EXISTS directory(
 id INTEGER PRIMARY KEY,kind TEXT NOT NULL,title TEXT NOT NULL COLLATE NOCASE,author TEXT,provider TEXT NOT NULL,url TEXT NOT NULL CHECK(url LIKE 'https://%'),state TEXT NOT NULL CHECK(state IN ('Listed','Review','Hidden')),license TEXT,commercial INTEGER,redistribution INTEGER,modification INTEGER,advertising INTEGER,attribution INTEGER,territories TEXT,evidence TEXT,answers TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(kind,title), UNIQUE(url));
CREATE INDEX IF NOT EXISTS directoryBrowse ON directory(state,kind,title);
CREATE TABLE IF NOT EXISTS directoryAudit(item INTEGER,owner INTEGER,decision TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS retired(code TEXT PRIMARY KEY,game INTEGER,build INTEGER,reason TEXT);
CREATE TABLE IF NOT EXISTS portraits(digest TEXT PRIMARY KEY,image BLOB);
CREATE TABLE IF NOT EXISTS hosted(id INTEGER PRIMARY KEY REFERENCES directory(id),format TEXT NOT NULL,parts INTEGER NOT NULL CHECK(parts>0),credit TEXT NOT NULL,checked TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS hostedParts(item INTEGER,seq INTEGER,label TEXT,body BLOB NOT NULL,digest TEXT NOT NULL,PRIMARY KEY(item,seq));
CREATE TEMP VIEW playableCatalog AS
SELECT d.id,d.kind,d.title,d.author,d.provider,d.answers,d.state,h.format,h.parts,h.credit,d.license,
CASE WHEN h.format='comic' THEN d.url END source
FROM directory d LEFT JOIN hosted h USING(id)
WHERE d.state!='Listed' OR d.answers IS NOT NULL OR (h.parts>0 AND d.redistribution=1)
UNION ALL
SELECT -g.id,'Browser game',b.title,b.genre,'PlayVolt',NULL,'Listed','game',NULL,NULL,NULL,NULL
FROM games g JOIN builds b ON b.id=g.live WHERE g.id>0 AND (b.code LIKE 'native%' OR EXISTS(SELECT 1 FROM files WHERE code=b.code AND path='index.html'));
