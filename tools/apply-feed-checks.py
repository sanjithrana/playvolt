"""Apply a complete feed scan. Retain source games so removals are reversible."""
import csv,sqlite3,collections
from pathlib import Path
def read(name):
 with Path('docs',name+'.csv').open(encoding='utf8') as f:
  return {int(x['id']):x for x in csv.DictReader(f)}
db=sqlite3.connect('data/feed.sqlite')
games=db.execute('select id,title,token from gm_feed order by id desc').fetchall()
checks=read('feed-checks')
frames=read('frame-checks')
review=read('frame-review') if Path('docs/frame-review.csv').exists() else {}
if Path('docs/frame-deep.csv').exists():review.update(read('frame-deep'))
videos=read('walkthrough-checks')
ids={x[0] for x in games}
if any(set(d)!=ids for d in (checks,frames,videos)):raise SystemExit('Incomplete scan or catalog has changed')
audit=[]
removed=[]
for i,title,t in games:
 x=checks[i]
 if x['title']!=title:raise SystemExit('Title changed during scan')
 state=frames[i]['result']
 second=review.get(i,{}).get('result','')
 reason=''
 if x['game'] in ('404','410','frame blocked','offsite redirect'):reason='Game URL returned '+x['game']
 elif state=='external' or second=='external':reason='Player attempted off-site navigation'
 elif state=='attempt' or second=='attempt':reason='Sandbox blocked a navigation or popup attempt'
 elif state in ('inspect','timeout','slow') and second in ('inspect','timeout'):reason='No game startup detected on repeat check'
 if reason:removed.append([i,title,reason])
 audit.append([i,t,x['game'],x['cover'],videos[i]['video'],reason,state,second])
with db:
 db.execute('create table if not exists gm_checks(id integer primary key,token text,game text,cover_status text,walkthrough text,reason text,frame text,review text)')
 db.executemany('insert or replace into gm_checks values (?,?,?,?,?,?,?,?)',audit)
print(db.execute('pragma integrity_check').fetchone(),len(removed),collections.Counter(x[4] for x in audit if not x[5]))
with open('docs/removed-feed-games.csv','w',newline='',encoding='utf-8-sig') as f:
 w=csv.writer(f);w.writerow(['id','title','reason']);w.writerows(removed)
with open('docs/catalog-audit.csv','w',newline='',encoding='utf-8-sig') as f:
 w=csv.writer(f);w.writerow(['id','title','game_url','cover','walkthrough','removal_reason','startup','recheck'])
 for a,g in zip(audit,games):w.writerow([a[0],g[1],*a[2:]])
