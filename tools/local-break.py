import sqlite3,hashlib
db=sqlite3.connect('data/media.sqlite')
for slug in ['bobbin','meltdown']:
 path='/originals/'+slug+'/index.html'
 s=db.execute('select body from site_assets where path=?',(path,)).fetchone()[0].decode()
 if '/local-break.js' in s:continue
 s=s.replace('</head>','<script src="/playvolt.js"></script><script src="/local-break.js"></script></head>',1)
 if slug=='bobbin':
  s=s.replace('requestAnimationFrame(frame);const dt','requestAnimationFrame(frame);if(window.pvFrozen){last=t;return}const dt').replace('AC=new(window.AudioContext','AC=window.pvAudio=new(window.AudioContext').replace('if(document.hidden)pause()', 'if(document.hidden&&!window.pvFrozen)pause()')
 else:
  s=s.replace('requestAnimationFrame(loop); const ms','requestAnimationFrame(loop); if(window.pvFrozen){last=t;return} const ms').replace('ac = new (window.AudioContext','ac = window.pvAudio = new (window.AudioContext').replace("if(G.state==='play'&&player.hp>0) setState('pause')","if(!window.pvFrozen&&G.state==='play'&&player.hp>0) setState('pause')")
 assert '/local-break.js' in s and 'last=t;return' in s and 'window.pvAudio' in s
 b=s.encode()
 db.execute('update site_assets set body=?,digest=? where path=?',(b,hashlib.sha256(b).hexdigest(),path))
db.commit()
