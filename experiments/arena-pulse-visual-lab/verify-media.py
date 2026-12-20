import json,hashlib
from pathlib import Path
folder=Path('preview/public/media/lab')
assert len(list(folder.glob('intro-*.mp4')))==3
assert len(list(folder.glob('person-*.webp')))==24
for p in folder.glob('intro-*.mp4'):
 m=json.load(open('../../broadcast-intros-volume-1.json'))['assets'][p.stem[6:]]
 assert hashlib.sha256(p.read_bytes()).hexdigest()==m['sha256']
 print(p.name,m['durationSeconds'])
for p in folder.glob('person-*.webp'):
 assert hashlib.sha256(p.read_bytes()).hexdigest().startswith(p.stem[-12:])
print('Portrait and video hashes matched')
