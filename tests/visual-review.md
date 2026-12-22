# Grandala visual review

The [wide view](../reference/preview.jpg) and [snow close-up](../reference/close-up.jpg) come from Chromium captures. The screenshots show only the simulation.

| Area | Observations |
| --- | --- |
| Composition | 112 marked positions, including 17 uncertain silhouettes. Branches follow hand-routed curves and differ in places from the calendar. |
| Models | The crown flows into the back as the head turns. Folded wings taper toward the forked tail, then tuck into the shoulders as flight feathers spread. Some feather transitions remain visible in close-up. |
| Motion | Birds bank, brake and load the twig on contact. Feather tips move with gusts while the feet stay on the moving perch. |
| Weather | Rain slants with the breeze, snow drifts slowly and faint puffs of breath leave the bill. Switching direction eases through calm. |
| Rendering | The lens softens distant birds and branches. A separate pass overlays weather and FXAA smooths the result. |
| Performance | A snow and flock flight frame recorded six draw calls, five geometries, five textures and 468,040 triangles. The count varies with weather and visible breath. |

Run `npm test` and `npm run test:browser`. The latter builds the static site and captures rest, touch flight in portrait and landscape, weather, orbit, a close-up, flock movement and return. The marked source capture requires the private local JPEG. Keep the test output directory private.

The audio test checks the loop points of the decoded MP3, samples the output bus, mutes it, switches to a generated WAV and restores the soundtrack. The unit test checks the crossfade seam on both channels. Physical phones and speaker playback remain untested. The browser resize test keeps desktop geometry. Phones and initial loads at widths up to 900 CSS pixels use lower geometry detail.

Vite reports a size warning for the main JavaScript bundle at about 606 kB before gzip and 160 kB after compression. The site serves the MP3 separately on first interaction.

## Feather inspection

The Chromium test in `tests/view.spec.js` uses reduced motion to lock the pose. Two touch points enlarge the view, scrolling restores it, and the keyboard reaches the same enlarged crop. Closing and reopening inspection resets magnification. The test compares screenshots within a run to avoid depending on a particular GPU. It also verifies that the material map loads.

For visual review, pause with the magnifier active. Zoom to the limit and orbit from the side toward the back. Check that fine feathers turn with the head, the blue highlight shifts across the crown and shoulder, and the female streaks stay brown and cream. Resume to check moving highlights and the long shafts in flight. The [maximum zoom capture](../reference/feathers.jpg) shows the WebKit view. The additional WebP is about 333 kB.

## iPhone rotation and performance

Use Node 22.19 or later. Run `npx playwright install webkit chromium`, `npm run build` and `npm run preview`. In another terminal run the following commands.

```sh
node tests/mobile.mjs http://127.0.0.1:4173/ phone-webkit webkit
node tests/mobile.mjs http://127.0.0.1:4173/ phone-chromium chromium
```

The script starts with an iPhone 14 preset. It verifies that the rotation tip survives inactivity and dismisses on rotation or an explicit tap. It checks the canvas dimensions, toolbar width, touch target sizes, idle fade, weather, audio panel, pause and close-up across rotations. The short landscape view is 667 × 287. The wide landscape view is 932 × 430. The captures in `test-results/` use the emulated device pixel ratio. The flock moves continuously, so compare the framing and controls visually rather than requiring an exact pixel match.

| 844 × 390 landscape, snow and flock flight | Before | After |
| --- | --- | --- |
| Drawing buffer | 1386 × 780 | 2080 × 1170 |
| WebKit median frame interval | 16 ms | 17 ms |
| Chromium median frame interval | 16.7 ms | 16.7 ms |
| Toolbar after touch and idle | Visible | Hidden |

These are 60-frame samples of animation callback intervals on an Apple M1 Pro running mobile browser emulation. The flight sample used six draw calls and approximately 308,000 triangles. With articulated bills and the revised body and feather geometry, a repeat WebKit run used about 349,000 triangles in six draws. The median landscape interval during snow and flight was 17 ms at 2080 × 1170. Physical iPhone GPU performance, thermal throttling and Safari toolbar animations require device testing.
