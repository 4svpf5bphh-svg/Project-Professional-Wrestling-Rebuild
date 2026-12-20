"""Compare the standalone static file trees. Run in the lab after a build."""
from pathlib import Path
from subprocess import check_output
from gzip import compress
import json
baseline='185a6b95af73d47b39ed917655a955c9c61452b7'
ref=baseline+':experiments/arena-pulse-visual-lab/preview/public'
old={line.split('\t')[1]:int(line.split('\t')[0].split()[-1]) for line in check_output(['git','ls-tree','--full-tree','-rl',ref],text=True).splitlines()}
assert old and 'index.html' in old
root=Path('preview/public')
new={str(p.relative_to(root)):p.stat().st_size for p in sorted(root.rglob('*')) if p.is_file()}
delta={k:v-old.get(k,0) for k,v in new.items() if v!=old.get(k)}
code={name:len(compress((root/name).read_bytes(),mtime=0)) for name in ['index.html','broadcast.css','broadcast.js','receipt.js']}
report={'baseline':baseline,'priorBytes':sum(old.values()),'newBytes':sum(new.values()),'addedBytes':sum(new.values())-sum(old.values()),'newMovieBytes':sum(v for k,v in delta.items() if k.endswith('.mp4')),'gzipCodeBytes':code,'deltaByPath':delta}
Path('evidence/v2/sizes.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
