#!/bin/bash
# Read public endpoints only, with default environment proxy and TLS settings.
set -u
for url in https://api.polyhaven.com/assets?t=textures https://dl.polyhaven.org/ https://ambientcg.com/api/v2/full_json?limit=1 https://download.ambientcg.com/ https://www.blenderkit.com/api/v1/search/?query=championship%20belt https://api.sketchfab.com/v3/search?type=models\&q=championship%20belt\&downloadable=true https://www.cgtrader.com/ https://www.meshy.ai/pricing https://www.tripo3d.ai/pricing https://huggingface.co/tencent/Hunyuan3D-2 https://raw.githubusercontent.com/Tencent-Hunyuan/Hunyuan3D-2/main/README.md https://colab.research.google.com/faq.html https://www.kaggle.com/docs/notebooks https://www.sheepit-renderfarm.com/; do
  printf '%s ' "$url"
  curl -sS --max-time 12 -o /dev/null -w 'CONNECT=%{http_connect} origin=%{http_code} bytes=%{size_download}\n' "$url"
done
