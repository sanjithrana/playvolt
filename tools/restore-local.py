from pathlib import Path
import zipfile,sqlite3,mimetypes,hashlib
db=sqlite3.connect('data/media.sqlite')
db.execute("attach database 'data/feed.sqlite' as feed")
def put(name,b):
 mime=mimetypes.guess_type(name)[0] or 'application/octet-stream'
 db.execute('insert or replace into site_assets values(?,?,?,?)',(name,mime,b,hashlib.sha256(b).hexdigest()))
for i,title,slug,genre,file in [
(165,'AquaColor','aquacolor','Puzzle','aquacolor/index.html'),
(167,'Huelift','huelift','Puzzle','Huelift/Huelift-html5.zip'),
(169,'Sky Stack City','skystack','Arcade','sky -stack/Sky Stack City.html'),
(170,'Space Explorers','explorers','Adventure','space-explorers/index.html'),
(171,'Moon Post','moonpost','Adventure','Moon-Post-All.zip'),
(172,'Favorite Puzzles','favorite','Puzzle','puzzle'),
(173,'Jigpic Solitaire','jigpic','Puzzle','puzzle 2/jigpic/dist')]:
 p=Path('D:/')/file
 base='/originals/'+slug+'/'
 if p.is_dir():
  files={f.relative_to(p).as_posix():f.read_bytes() for f in p.rglob('*') if f.is_file() and (slug=='jigpic' or f.relative_to(p).parts[0] in ['index.html','assets','css','js'])}
 elif p.suffix=='.zip':
  z=zipfile.ZipFile(p);prefix='Moon-Post-All/web/game/' if i==171 else ''
  files={n[len(prefix):]:z.read(n) for n in z.namelist() if n.startswith(prefix) and not n.endswith('/')}
 else:files={'index.html':p.read_bytes()}
 assert 'index.html' in files
 print(slug,len(files),sum(map(len,files.values())))
 for name,b in files.items():put(base+name,b)
 db.execute('insert or replace into feed.local_html values(?,?,?,?,?,?,?)',(-i,title,slug,genre,'Use the controls shown in the game.',base+'cover.webp','PlayVolt'))
db.commit()
