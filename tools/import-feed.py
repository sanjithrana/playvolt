import csv,json,re,sqlite3,sys
from pathlib import Path
from unicodedata import normalize
def key(name):return re.sub(r'[^\w]+','',normalize('NFKC',name).casefold())
rows=json.loads(Path(sys.argv[1]).read_text('utf-8-sig'))
seed=sqlite3.connect('file:PlayVolt-curated.sqlite?mode=ro',uri=True)
seen={key(x[0]) for x in seed.execute('select title from builds')}
seen.update(key(x['Title']) for x in csv.DictReader(open('docs/removed-games.csv',encoding='utf-8-sig')))
db=sqlite3.connect('data/feed.sqlite')
db.execute('create table if not exists gm_feed(id integer primary key, token text unique,title text,genre text,description text,instructions text,tags text,cover text,width integer,height integer)')
with db:
 for x in rows:
  token=re.fullmatch(r'https://html5\.gamemonetize\.co/([a-zA-Z0-9_-]{6,100})/',x['url'])
  if not token or x['thumb']!='https://img.gamemonetize.com/'+token[1]+'/512x384.jpg':raise ValueError(x['id'])
  name=' '.join(x['title'].split())
  if key(name) in seen or 'godot' in str(x).lower():
   print('Excluded',x['id'],name.encode('ascii','replace'));continue
  seen.add(key(name))
  db.execute('insert or replace into gm_feed values(?,?,?,?,?,?,?,?,?,?)',(int(x['id']),token[1],name,x['category'],x['description'],x['instructions'],x['tags'],x['thumb'],int(x['width'] or 800),int(x['height'] or 600)))
print(db.execute('select count(*) from gm_feed').fetchone())
