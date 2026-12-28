import requests,sqlite3,json,re,unicodedata,concurrent.futures,time
def key(v):return re.sub(r'[\W_]+','',unicodedata.normalize('NFKC',v).casefold())
db=sqlite3.connect('data/feed.sqlite')
db.execute('create table if not exists gd_candidates(token text primary key,title text,raw text,state text)')
seen={key(r[0]) for r in db.execute('select title from gm_feed')}
seen.update(key(r[0]) for r in sqlite3.connect('file:PlayVolt-curated.sqlite?mode=ro',uri=True).execute('select title from builds'))
def fetch(page):
 for i in range(4):
  try:
   r=requests.get('https://catalog.api.gamedistribution.com/api/v2.0/rss/All/',params=dict(amount=100,format='json',page=page),timeout=25)
   r.raise_for_status()
   return r.json()
  except Exception:time.sleep(2**i)
 raise ValueError(page)
tokens=set()
with concurrent.futures.ThreadPoolExecutor(4) as pool:
 for first in range(1,501,8):
  stop=False
  for rows in pool.map(fetch,range(first,first+8)):
   before=len(tokens)
   with db:
    for x in rows or []:
     t=x['Md5']
     if t in tokens:continue
     tokens.add(t)
     name=key(x['Title'])
     state='duplicate' if name in seen else 'unrated'
     seen.add(name)
     db.execute('insert or replace into gd_candidates values(?,?,?,?)',(t,x['Title'],json.dumps(x),state))
   if before==len(tokens):stop=True;break
  print(first,len(tokens),flush=True)
  if stop:break
