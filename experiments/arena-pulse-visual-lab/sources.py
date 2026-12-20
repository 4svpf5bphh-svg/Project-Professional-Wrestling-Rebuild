"""Rebuild the verbatim PPW asset subset from this checkout."""
from pathlib import Path
import json,re,hashlib,shutil,html
root=Path('../../apps/web/public')
out=Path('preview/public/media/lab')
def copy(path):
    shutil.copyfile(root/path,out/Path(path).name)
for skin in ['the-grand-stage','midnight-frequency','prizefight']:
    copy('assets/mpr2-tv/'+skin+'.jpg')
    copy('cinematics/broadcast-v1/intro-'+skin+'.mp4')
for skin in ['vegas-lights','inferno','laser-grid']: copy('assets/mpr2-ppv/'+skin+'.svg')
for company in ['crown-wrestling','atlas-wrestling','titan-combat']:copy('branding/'+company+'-emblem.svg')
for name in ['backstage','belts/world','crowd','home-arena','weekly-match','legacy/boardroom','legacy/news-press-room','legacy/contract-desk','legacy/news-interview' ]:
    if (root/('branding/arena-pulse/'+name+'.webp')).exists():copy('branding/arena-pulse/'+name+'.webp')
register=json.loads(Path('../../src/ui/approved-portrait-overlays.json').read_text())
credits=(root/'approved-portrait-credits.html').read_text()
pool=sorted(k for k,v in register.items() if k.startswith('person-') and v['licence'].startswith(('CC BY ','CC BY-SA','CC0')))
sample=[pool[round(i*(len(pool)-1)/23)] for i in range(24)]
people=[]
for k in sample:
    v=register[k]
    path=root/v['path'][1:]
    assert hashlib.sha256(path.read_bytes()).hexdigest()==v['sha256']
    copy(v['path'][1:])
    name=html.unescape(re.search('<li id="'+k+'"><strong>(.*?)</strong>',credits)[1])
    people.append([name,path.name,k])
(out/'roster.json').write_text(json.dumps(people,indent=2))
(out/'portraits.html').write_text(credits.split('<p>')[0]+'<ul>'+''.join(re.search('<li id="'+k+'">.*?</li>',credits)[0] for k in sample)+'</ul></html>')
print(len(pool),[p[0] for p in people])
