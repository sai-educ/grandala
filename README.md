# Grandala

This interactive study reconstructs a flock of Grandalas (*Grandala coelicolor*) from a photograph of a printed calendar. The opening view in Three.js follows the printed composition. You can then move closer to individual birds and observe them from different angles.

**[Explore the flock](https://grandala.vercel.app/)** · [View the plumage in detail](reference/feathers.jpg)

<p align="center">
  <picture><source media="(prefers-reduced-motion: reduce)" srcset="reference/preview.jpg"><img src="reference/flock-flight.gif" width="448" alt="Blue and brown Grandalas leave the branches in successive groups and return to their perches."></picture>
  <picture><source media="(prefers-reduced-motion: reduce)" srcset="reference/close-up.jpg"><img src="reference/perch-in-snow.gif" width="448" alt="A blue male turns its head and opens its bill as snow drifts past a brown bird on a neighbouring branch."></picture>
</p>

**[Figure 1. Flight and return](reference/preview.jpg)** — The first birds return while others are still taking off.

**[Figure 2. A perch in snowfall](reference/close-up.jpg)** — A male turns its head while its feet follow the swaying twig.

Both animations were recorded in the simulation. The figure titles link to still images.

## Observing the flock

The Grandala occurs in the Himalayas and on the Tibetan Plateau. The male’s cobalt plumage contrasts with its dark wings and tail. The female has grey-brown plumage with pale streaks and two white markings on the folded wing. [Craig Brelsford’s field photographs and species account](https://www.shanghaibirding.com/tag/grandala/) informed the silhouettes and plumage used here.

For a first visit, please select the **magnifier** or press **Z**. Pause with **Space**, then drag slowly around the bird. Notice how the blue changes across the crown and shoulder even while the bird remains still. Resume the animation and zoom in on the neck and chest, where separate feathers lift and settle in the wind.

On a phone, landscape orientation gives the flock more room. You can also choose **Continue in portrait**. The scene retains its 16:9 composition, viewing angle and playback state when you rotate the device. Tap the screen or move the pointer to reveal the controls.

| Observation | How to explore |
| --- | --- |
| A bird at rest | Hover over a bird to draw its attention. |
| Individual flight | Tap or click a bird in the wide view. Drag across several perches to launch a group. |
| Flock movement | Press **F** or select the wing button. |
| Plumage and posture | Press **Z** or select the magnifier. Drag to orbit and select another bird to change focus. |
| Fine feather detail | While inspecting, pinch, scroll or use **+** and **−** for up to twice the initial magnification. |
| Wind, rain and snow | Press **W** or select the wind button. |
| Sound and recordings | Press **M** or select the speaker. |
| Pause and resume | Press **Space** or select the playback button. |
| Numbered perches | Press **N** or select the count button. |
| Return to the flock | Select the magnifier again or press **Escape** after closing any open panel. |

### Wind and weather

The breeze initially moves from right to left at 42% strength. Reverse its direction to compare the movement of the feather tips, branches and falling snow. During rain or snowfall, look closely at the bills of perched birds to see brief clouds of breath.

The automatic weather cycle lasts 148 seconds of simulation time. Rain begins at 24 seconds and snow at 89 seconds. Choose **Clear**, **Light rain** or **Snow** to hold a condition. If your device requests reduced motion, the scene opens paused and camera drift remains disabled.

### Sound

The first interaction fades in *Himalayan Morning* over the sound of wind and grass. The final four seconds of the recording overlap the opening to soften the loop. The birds open their bills independently of the soundtrack. Takeoff and landing have no added wing sounds.

Use **Choose local audio…** to play a recording from your device in the current tab. **Restore Himalayan Morning** returns to the included track. The sound fades when you leave the tab.

<details>
<summary>Optional guidance for creating a replacement soundscape in Suno</summary>

Choose instrumental mode and leave the lyrics empty. A suitable style is an instrumental Himalayan nature soundscape with quiet, spacious stereo ambience.

> Early morning on a high Himalayan slope. A light breeze moves in slow, irregular waves through dry alpine grass and leafless twigs. One or two distant birds call softly, with long intervals of quiet. Keep the volume low and the beginning and ending similar for a continuous loop. Omit vocals, instruments, percussion, dramatic swells and thunder.

</details>

## Reconstruction and uncertainty

The model contains **112 birds**. Of the corresponding shapes in the calendar photograph, **17 are uncertain** because of overlap, cropping, blur or glare. The photograph therefore supports an approximate count. Plumage assignments for indistinct birds are also estimates.

A single photograph documents the relative positions of the birds and branches at one instant. The reconstruction estimates depth and introduces flight paths, weather and movement. The simulated departures therefore offer one possible sequence. They cannot establish how the photographed birds responded to one another.

The [placement table](src/perches.js) records each bird’s centre on a 1500 × 1125 reference image, foot position in the scene, pose, height and depth. A negative pose index mirrors the pose. A question mark flags an uncertain identification. The numbered view temporarily returns birds to their home perches for comparison.

<details>
<summary>Comparing a numbered perch with the private source photograph</summary>

The original HEIC and its full-resolution JPEG conversion remain private. Git ignores both files, and the production build excludes them.

On the original machine, keep `reference/IMG_9615.jpg` in place before starting the development server. Press **N**, select a number and press **C** to locate the corresponding shape in the photograph. Gold labels indicate uncertainty. The comparison control is hidden when the JPEG is unavailable and in all production builds.

</details>

## Modelling methods

### Form and plumage

A [continuous mesh](src/birds.js) joins the breast, throat and crown so that the head can turn without opening a seam at the neck. The eyes blink, the upper and lower bill move separately, and the wings fold against the body. The wing articulation draws on [*Feather*, Codevember, day 12](https://github.com/acher249/codevember-2026/tree/main/12-feather).

The [plumage shader](src/plumage.js) maps overlapping feathers onto the moving body. The direction of the light, the viewing angle and the local tilt of each feather determine the male’s blue sheen. This is a visual approximation of structural colour. The long wing and tail feathers have individual shafts and diagonal barbs. Filtering softens fine details at a distance.

During inspection, the neck, chest and nape carry [separate contour feathers](src/ruffle.js), 686 on each bird on desktop and 384 on phones. Each feather is hinged at its root and has its own stiffness and flutter. Gusts cross the body with the wind. Air from behind lifts the feathers, and a headwind presses them flat. The movement follows observation rather than an aerodynamic model.

### Flight and perch contact

The [flight planner](src/flight.js) samples paths 24 times per second and staggers departures according to the separation between body centres. It does not check every wingtip against every twig. Birds launched manually may cross one another’s paths.

The [branch model](src/tree.js) and the birds’ feet use the same [wind displacement](src/roost.js). When a bird lands, the twig bends briefly under its weight. The feet move with the twig as it settles.

### Rendering

The renderer draws birds in two instanced groups with different levels of detail. The visible branches form a single mesh. The [lens](src/lens.js) applies depth of field, adds weather and breath according to scene depth, and smooths edges with FXAA.

The drawing buffer is limited to 2560 pixels in width on desktop and 2304 on phones. Phones use up to three device pixels per CSS pixel. During sustained frame drops, the renderer lowers resolution and restores it gradually as performance recovers.

### High dynamic range

On an HDR screen, the lit blue feathers, eye catchlights and snow rise above ordinary white, to about three times its luminance at most. The gaps between the feathers deepen. The sky stays at the same level, because a brighter background would make the blue look duller. No setting is needed. The picture is unchanged on other screens and in browsers without support. If you move the window between screens, the output follows.

WebGL cannot display values above white. The [HDR output](src/hdr.js) therefore copies each finished frame on the GPU to a WebGPU canvas with an extended range and Display P3 colour. This differs from HDR10, a video format with fixed brightness levels and 10 bits per channel. Here the browser fits the picture to the current screen and its brightness setting. The output has been tested in Chrome 159 and with the engine of Safari 27.3 on a MacBook Pro. It has not been tested on a physical iPhone.

## Running the study locally

Use Node.js 22.19 or later and a browser with WebGL 2 support. From the repository root, run the following commands and open the address printed by Vite.

```sh
npm ci
npm run dev
```

All scene assets are included. The private photograph is unnecessary for normal use. To regenerate the 512 × 512 feather map, install ImageMagick 7 and run `node scripts/feathers.mjs`. Routine builds use the WebP already in the repository.

### Verification

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The unit tests cover body and feather geometry, HDR fallbacks, perch locations, flight paths, wind, weather and the audio loop. The browser tests exercise the production build and development server, including touch controls, rotation, zoom and audio selection. Please keep `test-results/` private because a local comparison test may capture the source photograph.

The [visual review](tests/visual-review.md) describes the test conditions and limitations of mobile emulation.

### Building and deploying

Run `npm run build` followed by `npm run preview` to inspect the static build. On Vercel, use the Vite preset, the repository root, the build command `npm run build` and the output directory `dist/`. The GIFs in this document remain in the repository and add no download cost to the interactive scene.

## Acknowledgements

Thank you to [Craig Brelsford and Shanghai Birding](https://www.shanghaibirding.com/tag/grandala/) for the photographic field reference and to [acher249](https://github.com/acher249/codevember-2026) for sharing the Codevember studies. The repository includes only rendered views of the simulation as illustrations.

If you notice a possible correction, please include the perch number and the feature you observed. This will help others examine the same part of the reconstruction.
