"""Bounded PPW artwork retrieval pilot; Wikimedia licensed candidates only."""
import json, pathlib, urllib.request, urllib.parse, hashlib, re, time
from PIL import Image
root=pathlib.Path("portrait-pilot")
root.mkdir(exist_ok=True)
ua="PPWPortraitResearch/1.0 (https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild; limited licensed-photo research)"
targets=[
 ("person-0314","Hijo del Vikingo","File:El Hijo del Vikingo, Jan 2023 (headshot).jpg"),
 ("person-0388","Tyler Breeze","File:Tyler Breeze WM31Axxess.jpg"),
 ("person-0231","HENARE","File:Henare AEW (cropped).jpg"),
]
def get(url,limit):
 req=urllib.request.Request(url,headers={"User-Agent":ua})
 with urllib.request.urlopen(req,timeout=15) as r:
  data=r.read(limit+1)
  if len(data)>limit: raise ValueError("response exceeds cap")
  return data
records=[]
for stable,name,title in targets:
 rec={"stable_id":stable,"name":name,"requested_title":title,"status":"UNRESOLVED"}
 try:
  query=urllib.parse.urlencode({"action":"query","format":"json","titles":title,"prop":"imageinfo","iiprop":"url|size|mime|extmetadata","iiurlwidth":"960"})
  result=json.loads(get("https://commons.wikimedia.org/w/api.php?"+query,500000))
  page=next(iter(result["query"]["pages"].values()))
  info=page["imageinfo"][0]
  meta=info["extmetadata"]
  licence=meta.get("LicenseShortName",{}).get("value","")
  licence_url=meta.get("LicenseUrl",{}).get("value","")
  rec.update({"source_page":info.get("descriptionurl"),"license":licence,"license_url":licence_url,"artist_html":meta.get("Artist",{}).get("value",""),"description_html":meta.get("ImageDescription",{}).get("value",""),"attribution_html":meta.get("Attribution",{}).get("value",""),"credit_html":meta.get("Credit",{}).get("value",""),"original_url":info.get("url")})
  if not (re.fullmatch(r"CC BY(?:-SA)? [1-4]\.0",licence) or licence=="CC0"): raise ValueError("licence not in pilot allowlist")
  if not rec["artist_html"] or not licence_url: raise ValueError("missing attribution or license URL")
  url=info.get("thumburl") or info["url"]
  if urllib.parse.urlsplit(url).hostname!="upload.wikimedia.org": raise ValueError("unexpected image host")
  data=get(url,12*1024*1024)
  import io
  im=Image.open(io.BytesIO(data)); im.load()
  if im.width<240 or im.height<240: raise ValueError("image too small")
  # Keep retrieved bytes unmodified and record original metadata. Candidate, not approved.
  ext={"JPEG":"jpg","PNG":"png","WEBP":"webp"}.get(im.format)
  if ext is None: raise ValueError("unsupported image format")
  path=root/(stable+"."+ext); path.write_bytes(data)
  rec.update({"status":"DOWNLOADED_PENDING_VISUAL_REVIEW","file":str(path),"sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data),"width":im.width,"height":im.height,"retrieved_url":url})
 except Exception as e: rec["error"]=str(e)
 records.append(rec)
 (root/"manifest.json").write_text(json.dumps(records,ensure_ascii=False,indent=2)+"\n")
 print(name,rec["status"],rec.get("error",""),flush=True)
 time.sleep(2)
