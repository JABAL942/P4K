import sqlite3,json,re,os,sys,time,subprocess as sp
from pathlib import Path as P
from urllib.request import Request,urlopen
from urllib.error import HTTPError
TEXT='''<b>JABAL · إشعار نظام</b>

<b>الحالة:</b> يعمل 🟢
<b>التحديث:</b> مكتمل

• التنبيهات: تعمل للحسابات المفعّلة
• إدارة الحسابات: متاحة

البثوث المقيّدة من TikTok غير مدعومة.'''
os.chdir('/opt/jabal-bot')
API=os.environ.get('TG_API','https://api.telegram.org')
SENT=P(os.environ.get('SENT','/root/jabal-notice-sent.txt'))
TOK=r'\b\d{8,12}:[A-Za-z0-9_-]{35}\b'
person=lambda v:bool(re.fullmatch(r'\d{5,12}',str(v)))
pid=sp.run(['systemctl','show','-p','MainPID','--value','jabal-bot'],capture_output=True,text=True).stdout.strip()
conf=''
if pid.isdigit() and pid!='0': conf=P('/proc',pid,'environ').read_text(errors='ignore').replace('\0','\n')
files=[f for d in('.','data') if P(d).is_dir() for f in sorted(P(d).iterdir()) if f.is_file() and f.stat().st_size<5e7]
small=[f for f in files if f.stat().st_size<2e5 and f.suffix!='.log']
texts=[conf]+[f.read_text(errors='ignore') for f in small]
tokens=set(re.findall(TOK,conf)) or {t for x in texts for t in re.findall(TOK,x)}
owners={i for x in texts for i in re.findall(r'(?im)^\s*(?:export\s+)?\w*(?:OWNER|ADMIN)\w*\s*=\s*["\']?(\d{5,12})\b',x)}
lists=[]
def walk(o,name):
    if isinstance(o,dict):
        k=[x for x in o if person(x)]
        if k: lists.append((name+' (keys)',k,''))
        for a,b in o.items():
            if not person(a): walk(b,name+'.'+str(a))
    elif isinstance(o,list):
        k=[x for x in o if person(x)]
        if k: lists.append((name,k,''))
        for a in [x for x in o if isinstance(x,dict)][:1]:
            for key in a:
                if re.search(r'chat|user|uid|tg|^id$',key,re.I):
                    k=[x.get(key) for x in o if isinstance(x,dict) and person(x.get(key))]
                    if k: lists.append((name+'[].'+key,k,''))
for f in files:
    try:
        if f.open('rb').read(15)==b'SQLite format 3':
            c=sqlite3.connect(f'file:{f}?mode=ro',uri=True)
            for (t,) in c.execute("select name from sqlite_master where type='table'").fetchall():
                q='"'+t+'"'; cols=[r[1] for r in c.execute(f'pragma table_info({q})')]
                for col in cols:
                    if re.search(r'chat|user|uid|tg|member|^id$',col,re.I) and not re.search(r'time|date|_at$|message',col,re.I):
                        k=[r[0] for r in c.execute(f'select distinct "{col}" from {q}') if person(r[0])]
                        if k: lists.append((f'{f}: {t}.{col}',k,','.join(cols)))
        elif f.suffix=='.json': walk(json.loads(f.read_text()),str(f))
    except Exception as e: print('SKIP',f,type(e).__name__)
def call(method,**data):
    for _ in range(4):
        try: return json.load(urlopen(Request(f'{API}/bot{token}/{method}',json.dumps(data).encode(),{'Content-Type':'application/json'}),timeout=20))
        except HTTPError as e:
            r=json.loads(e.read() or b'{}')
            if e.code!=429: return r
            time.sleep(r.get('parameters',{}).get('retry_after',5)+1)
        except OSError as e: return {'ok':False,'description':type(e).__name__}  # may have arrived: no retry
    return {'ok':False,'description':'busy'}
send=lambda who:call('sendMessage',chat_id=int(who),text=TEXT,parse_mode='HTML')
if len(tokens)!=1: sys.exit(f'STOP: found {len(tokens)} tokens')
token=tokens.pop(); a=sys.argv[1:]
print('BOT @'+str(call('getMe').get('result',{}).get('username')))
if a[:1]==['test']:
    who=a[1:] or sorted(owners)
    if len(who)!=1: sys.exit('Write your id: python3 -I /root/notice.py test 123456')
    r=send(who[0]); print('TEST','SENT' if r.get('ok') else r.get('description'))
elif a[:1]==['all'] and len(a)==2 and a[1].isdigit() and 1<=int(a[1])<=len(lists):
    name,ids,_=lists[int(a[1])-1]; done=set(SENT.read_text().split()) if SENT.exists() else set()
    ids=[i for i in dict.fromkeys(map(str,ids)) if i not in done]
    if input(f'Send to {len(ids)} people from {name}? type YES: ').strip()!='YES': sys.exit('Cancelled')
    ok=bad=0
    with SENT.open('a') as log:
        for i in ids:
            r=send(i)
            if r.get('ok'): ok+=1; log.write(i+'\n'); log.flush()
            else: bad+=1; print('failed:',r.get('description'))
            time.sleep(.1)
    print(f'DONE sent {ok}, failed {bad}')
else:
    print('OWNER ID','found' if len(owners)==1 else 'not found')
    for n,(name,ids,cols) in enumerate(lists,1): print(f'{n}) {name} = {len(set(map(str,ids)))} people  {cols}')
    print('Nothing was sent.')
