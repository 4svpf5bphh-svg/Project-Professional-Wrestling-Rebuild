# PPW · Broadcast & Motion V2

[Show Director](https://ppw-arena-pulse-lab.vercel.app/#show) · [Motion Desk](https://ppw-arena-pulse-lab.vercel.app/#motion) · [Championship Showcase](https://ppw-arena-pulse-lab.vercel.app/#title) · [Research](https://ppw-arena-pulse-lab.vercel.app/#research)

[Current brief](BROADCAST-V2.md) · [Handover](../../GRAPHICS-LAB-STATUS.md) · [Findings and measurements](V2-REPORT.md) · [Access and assets](ENVIRONMENT.md) · [Build](BUILD.md)

Start with Arena Pulse. The identity selector offers three purchased TV examples plus standard, series and custom PPV treatments. All show the same seven booked slots. The separate Crown Wrestling inbox lets you replay individual effects without affecting a player account. The World title uses the original approved still with touch inspection.

## Previous laboratory · archived

[Open the retained selector](https://ppw-arena-pulse-lab.vercel.app/archive.html). The material below documents the earlier studies.

# PPW advanced graphics lab

[Open archive](https://ppw-arena-pulse-lab.vercel.app/archive.html) · [Resume checklist](../../GRAPHICS-LAB-STATUS.md) · [Commission](ASSIGNMENT.md) · [Findings](ASSESSMENT.md) · [Build and verify](BUILD.md)

Start with [the interactive championship](https://ppw-arena-pulse-lab.vercel.app/archive.html#C). Drag across a plate, move the key light, then compare the three dies. In [Show director](https://ppw-arena-pulse-lab.vercel.app/archive.html#D), select the house lights or a match and change channels while keeping the cue. [Inside the arena](https://ppw-arena-pulse-lab.vercel.app/archive.html#B) is the real-time test. Choose **Use still** for the comparison. In A, slide the split across the matched cameras. The other six studies are independent and use fixtures. Open Studio notes for limitations and measurements.

All review builds use preview/public. The app has no access to the game, accounts or database. The original Meridian is still available separately. Its historical measurements and instructions below concern that earlier build.

# Arena Pulse · The Meridian

[Open the original gallery](https://ppw-arena-pulse-lab.vercel.app/meridian.html) · [Watch the eight-second intro](preview/public/media/intro.mp4) · [Full-size stills](renders/) · [Editable scene](studio/Meridian.blend) · [Animated scene](studio/Travelling.blend)

![The Meridian from the house camera](preview/public/media/House.webp)

## Try it

Select a thumbnail, use the arrow keys or swipe. The frame icon hides the controls and fits the entire image. Portrait opens on the symmetrical stage shot so the whole event title stays in view. Landscape opens on the wide shot. **Play intro** requests the silent film only on demand. Closing it returns to the selected camera.

**Brand studio** changes the video wall, towers, ring apron, canvas and smaller placements on the center-stage view. Try Crown Pro's Coronation, Atlas Wrestling's World Collision or PPW's Ignition. **My promotion** builds a monogram from a typed name. The title and lighting controls are independent. Edits stay in the browser and do not change the film. The artwork masks preserve the original occlusions. Gold, blue and violet light treatments are color remaps. They do not recompute indirect lighting.

**Live lens** turns that same shot into a shallow WebGL 2 scene. Drag to move. Animated light and screen effects stop below 12 fps and start paused for reduced motion. The rendered gallery, video and still branding do not require WebGL. Performance and credits are behind the information icon.

## Production assessment

Use a small set of shared, pre-rendered plates for PPW. A blank finish and registration map per customisable camera let different promotions reuse the same scene. Restrict the movie to explicit playback and cache media. This approach adds storage and bandwidth but no runtime rendering worker, API key, database query or third-party script. The lab is static. The released game and all live PPW state are outside its scope.

The costliest parts to improve are the people and temporal detail. The stage, illuminated mat, rigging and multi-level seating hold up best at broadcast distances. The front rows still show repeated poses, simple hair, joints and clothing. Some fans and accessories intersect. The arena has no in-ring performers or broadcast crew. Fine fabric, thin rails and distant faces can soften or shimmer at the motion sample budget. The intro mixes two fully rendered camera moves with four animated optical reframings. Most light beams and air scatter use depth-aware compositing. This is a visual experiment below the finish of a current big-budget console production.

The main production risk of the lens experiment is view-dependent distortion. It starts from a single observed surface per pixel. Foreground ropes, phone lights and truss edges can stretch. Device speed also varies substantially. Keep the gallery as the primary experience pending real iPhone testing. See [measurements](evidence/REPORT.md).

## Visual review

The previous laboratory used layered sets and photographic crowd cards. The replacement has a single continuous 3D set, including the views behind the ramp and above the ring. The creative reference points were the separation of mat and spectators in this [WWE 2K24 gameplay still](https://en.wikipedia.org/wiki/File:WWE_2K24_(gameplay_screenshot).jpg) and the luminous screens, atmospheric falloff and fixture highlights in this [arena photograph](https://commons.wikimedia.org/wiki/File:Randy_Orton_Entrance_Raw_08-19-24.jpg). Neither image is bundled. The hard camera is wider than the gameplay still to show the whole unoccupied ring. Stylised shafts are more prominent than in the live photograph, and the crowd has less facial and wardrobe detail.

The first tests put the hard camera platform in the center sightline. Moving it to the side cleared both stage and mat views. The ramp was intersecting its supports and looked stepped. The supports now sit entirely below the tread. The second pass also reduced hot phone screens, softened the nearest walkout spectators, moved the wide camera below the hanging array and pulled back the detail camera to keep the branded pad intact. A final diffraction pass limits the flare to clipped lights.

[Build and editing instructions](studio/README.md) · [Asset credits](preview/public/credits.txt) · [Full permissions record](studio/SOURCES.md)

## Local and hosted use

From this directory run the following commands. The second starts its own temporary local server for browser checks.

```sh
python -m http.server 4173 --bind 127.0.0.1 --directory preview/public
python verify.py ui film perf
```

Use Python Playwright with Chromium. Set CHROMIUM to override /usr/bin/chromium. The performance run uses a shaped loopback connection. Only preview/public is served. Blender sources, master PNGs and test captures stay outside the web payload. Vercel targets the existing isolated lab project with root experiments/arena-pulse-visual-lab/preview. Automatic Git deployment remains disabled. The old implementation is preserved in [the recovery commit](https://github.com/4svpf5bphh-svg/Project-Professional-Wrestling-Rebuild/commit/714e40896081c983f63efa2783f89f1d3bfe523c), tagged arena-pulse/pre-meridian-714e4089.
