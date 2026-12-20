"""Copy only existing release media into the isolated preview. No network."""
from pathlib import Path
from subprocess import check_output
from hashlib import sha256
import json
root=Path('preview/public/media/lab')
rev='6530b8d6e9bb235aa12f4e8efc79cd4fb4fd6fec'
out={}
for src in (['cinematics/broadcast-v1/intro-'+s+'.mp4' for s in ('arena-pulse','premium-live','vegas-lights','the-grand-stage','midnight-frequency','prizefight')]+
            ['branding/arena-pulse/'+s+'.webp' for s in ('belts/world','wire','legacy/tournaments','legacy/news-ratings-war','legacy/news-signing')]):
    data=check_output(['git','show',rev+':apps/web/public/'+src])
    dest=root/Path(src).name
    if dest.exists(): assert dest.read_bytes()==data,src
    else: dest.write_bytes(data)
    out[src]={'bytes':len(data),'sha256':sha256(data).hexdigest()}
Path('evidence/v2/release-media.json').write_text(json.dumps(out,indent=2)+'\n')
