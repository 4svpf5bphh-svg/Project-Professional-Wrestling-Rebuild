# Asset sourcing and permissions

See [individual credits, source URLs and licence links](../preview/public/credits.txt). The original MakeHuman CC0 declaration is also in [the OBJ header](base.obj). The stored OBJ is the modelling source, not an additional spectator or gameplay character. All rendered figures are clothed. The source asset hashes are in [assets.sha256](assets.sha256).

| Asset group | Evidence and terms | What changed |
| --- | --- | --- |
| MakeHuman HM08 | [Source header](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj), CC0 | Body group extracted, decimated, posed, clothed, assigned material regions and instanced |
| Sheen Chair | [Wayfair and Eric Chadwick](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/SheenChair/README.md), CC0 | Reused the 1024 px weave normal with independently generated tension folds |
| Sheen Cloth | [Microsoft](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/SheenCloth/README.md), CC0 | Technical cloth normal and roughness sampled on the folded apron |
| TPS Demo | [Godot asset licence at the acquired revision](https://github.com/godotengine/tps-demo/blob/a82f15448e9b015440d3bbdf5e10801b260c4e9f/LICENSE.md), CC BY 3.0 | Steel and anti-slip textures supplied with attribution, mapped on new geometry with custom shading |
| Anton | [SIL OFL 1.1](OFL.txt) | Source TTF and a WOFF2 subset for the static player. No reserved font name in the distributed licence |
| Stage and signage | Original event graphics from [art.py](art.py) and [browser mark generator](../preview/public/studio.js) | Illustrative wordmarks for PPW and PPW calendar examples. No copied console game assets |

The environment denied requests to the Poly Haven API, ambientCG API and BlenderKit search. Their catalogues could not be assessed live and no material from those services was assumed cleared. The alternatives above were fetched from their source repositories. No purchased assets, premium render service or subscription were used. Blender, Open Image Denoise, FFmpeg and Python dependencies are build tools and are not distributed as application code. The lab makes no request to those suppliers at runtime.
