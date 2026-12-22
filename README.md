# Grandala

An interactive Three.js study of the flock in the photographed calendar. The camera holds a 16:9 composition, using dark margins on screens with a different aspect ratio.

![The resting flock in the simulation](reference/preview.jpg)

## Run locally

Use Node.js 22.19 or newer and a WebGL 2 browser. Run `npm ci` to install the locked dependencies, then `npm run dev` and open the local URL printed by Vite. All scene assets load locally.

| Action | Control |
| --- | --- |
| Watch a bird turn its head | Hover over it |
| Start a flight | Click or tap a bird |
| Disturb several perches | Drag through the flock |
| Launch the entire flock in a wave | F or the wing button |
| Inspect the perched birds | Z or the magnifier, then drag to orbit or tap another bird to focus |
| Zoom in for feather detail | While inspecting, pinch, scroll or use + and − for up to 2× additional magnification |
| Weather, wind direction and strength | W or the wind button |
| Sound, volume and your own recording | M or the speaker |
| Pause or resume | Space or the playback button |
| Show numbered perches | N or the count button |
| Compare with the original phone photo | C or the photo button in development |
| Return to the wide shot | Escape |

Controls fade when idle. Move the pointer or tap the screen to reveal them.

On a phone, rotate for a larger view or tap **Continue in portrait**. The prompt stays above the scene until you rotate or interact. The entire flock stays in the same 16:9 frame. Wider screens have narrow side margins. Tap the magnifier to inspect a bird, pinch for more detail, drag to orbit and tap the magnifier again to return. The view and pause state carry over when you rotate.

## Feather detail

![A male Grandala at maximum magnification](reference/feathers.jpg)

Press **Z** and zoom in. Drag slowly to see the blue shift across the crown and shoulder. Pausing with **Space** holds the bird still while you move around it. The male sheen depends on the direction of the sky light, the viewer and the tilt of the feather. The female breast uses the same overlapping feathers with pale central streaks.

[The plumage shader](src/plumage.js) reads a 512 × 512 material map in bird coordinates. Long wing and tail feathers have their own shafts and diagonal barbs. Mipmaps and pixel-width filtering soften distant detail. The sheen is an artistic approximation of structural colour. To regenerate the bundled map, run `node scripts/feathers.mjs` from the repository root with ImageMagick 7 installed. Normal development and deployment use the checked-in WebP.

## Check the count

I marked **112 candidate birds**, including **17 uncertain silhouettes** at the edges, behind other birds, or obscured by blur or glare. The photograph does not resolve every bird clearly enough to confirm an exact count. Plumage for indistinct birds is an estimate.

Press **N**, select a number, then press **C** to locate the same bird on the phone photo. Gold labels mark uncertain identifications. The map temporarily shows home perches during a flight. Edit [the placement table](src/perches.js) to correct an identification. Each row records the centre on a 1500 × 1125 reference, the feet in scene coordinates, a signed pose index, height and depth. A final question mark flags uncertainty.

The original HEIC and its full-resolution JPEG conversion are private local files. Git ignores both and the Vite build excludes them. To use the comparison on the original machine, keep `reference/IMG_9615.jpg` in place before starting the development server. Other checkouts hide the comparison control.

## Wind and weather

Press **W** to adjust the wind. The default breeze blows right to left at 42% strength. Reversing it eases the gusts through calm. The same wind bends feather tips, moves the branches, carries mist and snow, and adds a slight camera drift. Reduced motion starts the scene paused and disables camera drift.

**Automatic** starts clear. A light shower passes through after 24 seconds and snow arrives after 89 seconds. The sequence repeats every 148 seconds of animation. Select **Clear**, **Light rain** or **Snow** to hold a condition. Press **Z** during a shower or snowfall to see small puffs of breath leave the perched birds’ bills.

## Sound

The first tap, click or simulation shortcut fades in **Himalayan Morning** over quiet stereo wind and grass. The last four seconds blend into the opening on each loop. Wind strength controls the rustle. Takeoff and landing are silent. Individual birds move their bills in short, staggered phrases. These movements are independent of the recorded audio.

Press **M** to open the sound panel and mute or adjust volume. **Choose local audio…** plays a recording from your device in this tab. **Restore Himalayan Morning** switches back to the bundled track. The mix fades out when the tab is hidden.

### Optional Suno style for a replacement track

**Style** – Instrumental nature soundscape, Himalayan field recording, quiet acoustic ecology, spacious stereo ambience.

> Early morning on a high Himalayan slope. A light breeze moves in slow, irregular waves through dry alpine grass and leafless twigs. One or two small birds call softly in the distance, with long stretches of air and silence between them. Keep a consistent low volume with natural stereo depth. Seamless loop with matching beginning and end. No vocals, instruments, beat, melody, dramatic swells or thunder.

Use instrumental mode and leave the lyrics empty.

## Rendering and movement

The silhouette is based on [field photographs of male and female Grandalas](https://www.shanghaibirding.com/tag/grandala/). A continuous mesh joins the breast, throat and crown as the head turns. Dark folded wings reach nearly to the shallow fork of the tail. Females have two pale wing markings. The proportions are visual estimates. The field photographs are not bundled with the site.

- Each Grandala has a three-dimensional body, turning head, blinking eyes, hinged upper and lower bill, wing coverts, individual flight feathers, tail fan and gripping toes. The two levels of detail share a pose system throughout takeoff, banking, braking and touchdown. [Codevember Day 12, Feather](https://github.com/acher249/codevember-2026/tree/main/12-feather) inspired the wing articulation.
- [The canopy](src/tree.js) consists of tapered tubes with bark, terminal buds and side shoots. Each numbered grip runs through the matching perch coordinate. Wind and a damped response to takeoff and landing move both the twig and the bird's feet.
- [The flight planner](src/flight.js) samples paths 24 times a second to stagger the group’s departures. It checks distances between body centres. It does not simulate collisions between every wingtip and twig or guarantee separation when launching individual birds manually.
- The generated plumage image supplies surface colours. The earlier branch image supplies a blurred background palette. All birds and visible branches use geometry. The reconstruction approximates the printed composition and the shapes remain stylized in close-up.
- The renderer uses two instanced bird groups and a single canopy mesh. The lens applies depth of field, composites depth-tested weather and breath, then runs FXAA at the drawing buffer resolution. The buffer caps at 2560 pixels wide on desktop. Phones render at up to 3× density and 2304 pixels wide, lowering resolution during sustained frame drops and restoring it gradually. Contact shading follows the weight on the perch.

![Inspecting a perched grandala during snowfall](reference/close-up.jpg)

## Verification

Run `npm test` to check the continuous body mesh, feather coordinates, wing and tail proportions, count, grip span, moving branch contact, flight paths, weather cycle, wind reversal and stereo loop seam. For browser tests, install Playwright Chromium with `npx playwright install chromium` if needed, then run `npm run test:browser`. The tests start temporary local servers and exercise flight, pause, orbit, numbering, weather, sound and local audio replacement. On machines with the local JPEG, the development test also checks the original image. Screenshots in `test-results/` may contain that private photo and are ignored by Git.

Browser checks use Chromium with touch emulation at 1280 × 800, 390 × 844 and 844 × 390. See [visual review](tests/visual-review.md) for details.

## Vercel

Use the Vite preset with the repository root as the project directory, `npm run build` as the build command and `dist` as the output directory. To preview that static build locally, run `npm run build` followed by `npm run preview`. The soundtrack and textures ship with the site.
