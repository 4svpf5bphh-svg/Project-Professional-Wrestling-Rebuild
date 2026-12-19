# Meridian production files

Open [Meridian.blend](Meridian.blend) for the arena and seven cameras. Open [Travelling.blend](Travelling.blend) for the crowd, camera and lighting keys used by the two moving shots. Both have twelve packed images. Scene units are metres. The top of the mat is about 1.145 m off the floor. Ropes are 38 mm in diameter with a 5.74 m span and 34 mm of sag. The deck extends beyond the ropes. The spectator meshes share 44 linked variants across the bowl and floor. Scene collections divide the working parts by department.

The Cycles view is the lighting negative. Beam scattering, depth haze, highlight response and film finishing are in the Python development pass. The Blender viewport alone will look different. The master plates are in [renders](../renders/). On a Blender installation without built-in denoising, the multilayer EXRs provide the depth, normal and albedo data needed by the separate denoiser.

## Reproduce the delivery

Use a disposable copy of the lab folder to rebuild. The generator saves over the packed files and output media. Keep an edited scene under its own name before rebuilding. From the folder containing this studio directory, use Blender 4.3.2, Python 3.12 with the [pinned dependencies](requirements.txt), FFmpeg with libx264, and [Intel Open Image Denoise 2.3.3](https://github.com/RenderKit/oidn/releases/tag/v2.3.3). Set OIDN to the absolute path of oidnDenoise if it is outside PATH. No external data is fetched by the build.

```sh
python -m pip install -r studio/requirements.txt
bash studio/rebuild.sh
```

For a quick still from the packed scene, run the following commands from that same directory. The default preview is 768 pixels wide and four samples per pixel.

```sh
SHOTS=House blender -b studio/Meridian.blend -t 4 --python-exit-code 1 -P studio/render.py
python studio/grade.py frames/House.exr
```

The development render is intentionally small. Delivery sizes and sample settings are in [rebuild.sh](rebuild.sh). The shot list accepts camera names and optional width and sample overrides. The two motion takes use five samples per frame and a different bounce budget. Use the saved timeline markers to review the cut between them at frame 33. The 192-frame edit combines those 64 Cycles frames with four focal-length moves made from the high-resolution plates. Depth masks control the animated beams in those moves. The traveling shots integrate neighboring frames using optical flow to soften shutter motion. The 24 fps master is silent H.264 with the index at the beginning of the file.

## Change the house look

Edit the artwork generator or replace the packed textures. For the browser, the unprinted Main camera is matched to a second visibility pass. In the lossless surfaces PNG, red and green hold the upper eight bits of U and V. The upper four blue bits select the surface, and the lower four complete the two ten-bit coordinates. IDs 1–6 address the video wall, vertical towers, ribbon, apron, canvas and corner transfers. The browser draws a mask per surface and composites through this map. Anything hidden by a rope, stair or post stays hidden. A different camera needs its own blank and registration pass. Changing promotion names or event titles does not.

The optional lens reconstructs a depth mesh from the center camera. It decodes inverse distance from depth.png, uses the same 30 mm focal length and offsets the virtual viewpoint by up to 30 cm laterally and 14.5 cm vertically. The mesh cannot reveal surfaces hidden in the original frame. A directional wash and a screen sweep run in the fragment shader. The baked shadows and indirect light remain fixed. The audience moves in the film, not in this mesh.

See [licences and original sources](../preview/public/credits.txt) and the [Anton font licence](OFL.txt).
