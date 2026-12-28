import sqlite3,csv,requests,collections,re
db=sqlite3.connect('data/feed.sqlite')
rows=list(csv.reader(open('docs/gd-redirects.csv',encoding='utf8')))[1:]
assert set(r[0] for r in rows)=={x[0] for x in db.execute("select token from gd_candidates")}
for r in rows:
 if r[2]=='retry':
  try:
   with requests.get('https://html5.gamedistribution.com/'+r[0]+'/',allow_redirects=False,stream=True,timeout=8) as resp:
    r[2]='review' if re.search(rb'(?:top|parent)\.location(?:\.href)?\s*=|http-equiv=.refresh',next(resp.iter_content(64000),b''),re.I) else str(resp.status_code)
  except Exception:pass
print(collections.Counter(r[2] for r in rows))
db.execute('create table if not exists gd_scan(token text primary key,startup text)')
db.executemany('insert or replace into gd_scan values(?,?)',[(r[0],r[2]) for r in rows]);db.commit()
with open('docs/gd-audit.csv','w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow(['token','title','state','startup']);w.writerows(db.execute('select token,title,state,startup from gd_candidates join gd_scan using(token)'))
