# Arena Pulse lab assessment

The lab runs as static files. It has no application credentials, save access, analytics, production imports or runtime calls to Neon, AI, authentication or any other service. Runtime processing and audio synthesis happen on the device. Static hosting is optional and would have ordinary storage and bandwidth costs under the selected provider.

## Integration candidates

| Demo | Observed presentation and immersion | Feasibility, mobile and effort | Media and transfer | Integration fit |
| --- | --- | --- | --- | --- |
| Broadcast Studio | Portrait framing, promotion colours and lower thirds make the match easy to read. The TV panel slide, PPV iris reveal and independent stepped wipe give each treatment a distinct rhythm. | High feasibility and low-to-medium effort. Four-person layouts stay readable on narrow phones at the cost of smaller portraits. | Existing WebP portraits, small vector marks and one shared belt. A title card asks for assets only when its selected fixture uses them. | First. Build a small component that consumes existing match introductions and preserves promotion skin choices. |
| Watch Show | Highlight beats give the show a beginning, middle and finish. The interference, submission and championship change retain their original context in the ledger. | Medium effort. The segment player can ship alongside results, provided navigation stays immediate and typed beat data is already available. | Reuses Studio portraits, venue/backstage plates and the belt. Text and timers add negligible bandwidth. | Second. Start with an optional replay of existing certified results. Preserve direct access to results. |
| Arena Builder | Turnbuckles, ring ropes, apron, truss and entrance are identifiable. Camera motion makes the larger venue feel different. Crowd geometry is stylized and the 2D plate has a flatter appearance. | 2D has a simpler runtime. 3D needs more art direction, testing and device-specific profiling. Venue controls are usable on narrow screens. | Geometry adds no model or texture downloads. 2D uses one approved arena plate. GPU buffers and initial 2D rasterization are client costs. | Use 2D for persistent venue identity. Keep 3D as an opt-in R&D path pending a physical-device comparison. |
| Living Portraits | Rim light and backdrop separation create a stronger introduction. Extra parallax is noticeable when moving the pointer. | Simple CSS treatment is low effort and works with static inputs. Depth layering needs curation per crop. Mobile users see the short entrance animation and static framing. | Uses one approved portrait per selection. CSS layers add no asset bytes. | Add the rim-light treatment to existing introductions and apply depth selectively to premium reveals. |
| Championship Moments | Belt, recipient and accomplishment carry the scene. The metal tilt works for belts. Awards use familiar graphic symbols. | Low-to-medium effort. Brief transitions fit phones. A textured belt mesh would require approved source art and more QA. | One shared WebP belt and recipient portrait. Particles and symbols are generated locally. | Integrate after Watch Show for title changes and major honours. Reserve the longest reveal for rare moments. |
| Media and Rivalries | Lower thirds and the ratings comparison are readable at a glance. Press conference and rivalry copy benefit from seeing the promoters. | Medium effort to map verified media events to layouts. Static headings and directly labelled bars suit mobile. | Reuses two promoter portraits, three emblems and the PPW Wire plate across the package. | Integrate headline and comparison layouts after the signature broadcast work. Use certified editorial and ratings inputs. |
| Living Interface | A call-time notification, backstage plate and adviser transitions make the interface feel responsive. Short entries let the user keep moving. | Low effort for one-shot feedback. Keep owner-approved visuals and touch targets. | Shared backstage and arena plates plus two adviser images. No new video or loop assets. | Integrate notification and panel transitions early, after the Studio pilot. |
| Sound and Atmosphere | Bell, sting and title celebration read most clearly. Synthesized crowd and referee mat strikes communicate timing and intensity. | Low payload and moderate sound-design effort. Device sound quality and unlocking still need a physical Safari test. | Zero audio files. Mono buffers are synthesized only for the selected short cue. | Offer optional bell and sting first after device review. Treat crowd synthesis as a mixer prototype. |

Recurring software, API, database and rendering cost is **zero additional recurring cost for each demo**. Traffic for an optional hosted preview depends on usage and cache policy.

## Technology choices

- CSS handles finite entrances, picture masking, compositing, spectral lighting and championship tilt. It also supplies a practical reduced-motion path. Existing SVG vector logos stay sharp at different display sizes. SVG filters and Lottie offer creative options, but no scene required a filter pipeline or external animation player.
- The Web Animations API drives short, cancellable headline changes. GSAP and Motion were evaluated for timeline authoring, which would be useful once a production library has interdependent tracks. These prototypes have only a few independent cues and did not need either dependency.
- Canvas 2D stores a rasterized scene plate for each active configuration, composites light cues, and reuses the plate on repeated motion frames. WebGL uses a perspective camera, depth testing and one packed position/colour buffer. Three.js would become worthwhile with authored models, textures or a broader scene graph. PixiJS would help an extensive 2D sprite pipeline. The lab ships neither library.
- Procedural crowd figures, light banks and pyrotechnics remove texture downloads. Approved WebP backgrounds and portraits provide layered 2D depth. The lab's geometry and CSS belt tilt cover the lightweight 3D experiments. External models and exported particle textures were unnecessary for the comparison.
- Web Audio synthesizes the cues and unlocks from an explicit gesture. Crowd intensity maps the fixture's attendance, crowd connection, match quality and event type to the cue gain and timbre. The referee cue is three mat strikes. Crowd waves are stylized, and no voice or entrance music is used.

## Measurements

Measured with desktop Linux Chromium and a software WebGL renderer. The figures apply to this environment and content. CPU frame time is JavaScript, canvas compositing and WebGL submission time. It excludes asynchronous GPU completion, compositor work and device power draw. FPS is the achieved count in the configured camera-test window, capped by the quality setting.

| Check | Result |
| --- | --- |
| Cold desktop overview | 10 same-origin resources, 427,797 response body bytes and 430,797 transferred bytes on the local uncompressed HTTP server |
| Repeat desktop visit with warm one-hour HTTP cache | 0 transferred bytes for the same 10 resources |
| Entry document | 152,556 bytes raw, 76,409 bytes with gzip in a separate compression check |
| Portable offline HTML | 1,215,463 bytes including all 24 images, the typeface, scripts and styles |
| WebGL 3D camera run | 75 frames, 30 fps rounded, 0.28 ms/frame CPU submission and compositing |
| Layered 2D camera run | 76 frames, 30 fps rounded, 0.19 ms/frame CPU compositing with the plate already cached |
| 2D plate creation | 47.2 ms for the measured setup before the timed run |
| Matched scene | The Meridian, hard camera, 85% attendance, PPV lights, medium visual quality, 1,238 × 520 drawing surfaces and 10,998 procedural triangles |
| Context recovery and fallback | Chromium recovered a deliberately lost WebGL context. A separate no-WebGL run automatically drew the 2D scene. |

The replay's biggest bandwidth win is reuse of the portraits already used by the match card. The 2D test's slightly cheaper steady-state frames come with a one-off plate cost. In this software-rendered environment both modes reached the medium preset's frame-rate target. That result cannot establish the GPU or energy advantage of either renderer on an iPhone.

## Verification

Chromium 156.0.8078.79 passed the lab suite at desktop and at touch-emulated widths of 320, 390 and 430 px. Checks covered all eight routes, show navigation and authoritative outcomes, pause, replay, speed changes, background timer suspension via a synthetic visibility transition, full-screen, sound opt-in and synthesized source starts, reduced motion, quality controls, missing portrait fallback, and WebGL recovery. The offline HTML executed the broadcast card with networking disabled. The browser's managed policy blocked direct local-file navigation, so verification loaded the exact offline HTML bytes into an offline browser context. Playwright WebKit could not be downloaded under the environment's network policy. Safari, physical iPhone layout and speaker output remain unverified. [Browser captures](evidence/README.md)

**Memory and battery.** A 1,238 × 520 RGBA surface uses about 2.46 MiB before browser/GPU overhead. 3D allocates a colour/depth context plus a typed geometry buffer. 2D allocates the cached plate plus its display canvas. The 3D geometry buffer uses 72 bytes per triangle and has a matching JavaScript copy. Textures are avoided in WebGL. Browser backing stores, image decode buffers and actual GPU memory were not measured. Animation only runs for short user-triggered sequences or show playback. Backgrounding stops the arena test, pauses the show timer and mutes already-started audio. The arena resumes from a still when the tab returns. Reduced motion preserves the final state and data. Quality drives render resolution, crowd density, effects and maximum frame rate. Physical-device thermals, GPU timing and battery drain remain unverified.

## Scope and decisions

The branch covers all eight demonstrations. The primitive 3D crowd, pseudo-metal belt tilt, synthetic crowd timbres and distant character framing are prototype-grade. Lower portrait depth uses the original photo and its background crop. It has no facial deformation, subject cutout generation or lip sync. This build is an integration study. The owner still needs to approve any production-adapter work, any additional artwork, and a hosted physical-iPhone preview. The integration order above is based on visual review and the measured comparison, with 3D deferred until its device cost and visual value are clearer.
