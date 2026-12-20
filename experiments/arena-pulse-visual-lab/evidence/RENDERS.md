# New shot log

On AMD EPYC 9V74, 5 visible vCPUs capped to 4, 16 GiB, no /dev/dri. Blender 4.3.2 CPU. Wall seconds through multilayer EXR save from studio/render.py exclude build, external denoise, grade and WebP. Jobs overlapped. The first Encore and Salute previews were 704 × 396 at 4 spp, 4.25 and 4.19 seconds. The 736 px 5 spp refinement took 5.28 s. Wider framing gave the steps more room. Narrower spark plumes and a lower first pair helped the sightline. Final camera height and aim frame the nearest spectators at the bottom. A separate library link keeps all original crowd, texture and equipment edits in Meridian.

| Shot | Resolution | Samples | Seconds |
|---|---|---:|---:|
| Encore | 2304 × 1296 | 32 | 255.38 |
| Salute | 1920 × 1080 | 24 | 196.53 |

Room previews at 512 × 288 and 3 spp in render order took 3.10, 3.88, 3.08, 4.30, 6.10, 2.90, 2.69, 2.64 s. See review/ for the initial framing. Refinement added display supports, moved the interview monitor toward the press wall and shifted the adviser office viewpoint. Interior development omits Meridian exterior shafts.

The Global EEVEE Next test at 512 × 288 and eight samples took 25.50 s including shader setup (23.22 s to sample one). Despite two EGL warnings and a read-only shader cache, Blender saved a usable image. It has crisp edges but flat cabinets, little bounce and weaker highlights. Cycles at three samples plus OIDN had smeared small type, stronger contact shading and convincing floor reflections. This is a first-frame comparison across different sample counts and finishing paths, not a steady-state benchmark.

| Interior | 1440 × 810, 20 spp, seconds |
|---|---:|
| Global | 94.81 |
| Lockers | 60.87 |
| Gorilla | 54.71 |
| Press | 69.54 |
| Interview | 60.11 |
| Office | 62.11 |
| National | 59.33 |
| Local | 58.50 |
