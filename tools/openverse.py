import requests,sqlite3,sys,json
db=sqlite3.connect('data/feed.sqlite')
db.execute('create table if not exists openverse_candidates(id text primary key,kind text,metadata text,state text)')
for kind in ['images','audio']:
 r=requests.get('https://api.openverse.org/v1/'+kind+'/',params={'q':' '.join(sys.argv[1:]) or 'fantasy','license':'cc0','page_size':20,'mature':'false'},timeout=25)
 r.raise_for_status()
 with db:
  for x in r.json()['results']:
   if x['license']=='cc0' and not x.get('mature'):
    db.execute("insert or ignore into openverse_candidates values(?,?,?,'unrated')",(x['id'],kind,json.dumps(x)))
print(db.execute('select kind,count(*) from openverse_candidates group by kind').fetchall())
