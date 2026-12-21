# Grandala visual review

The [wide view](../reference/preview.jpg) and [snow close-up](../reference/close-up.jpg) come from Chromium captures. The screenshots show only the simulation.

| Area | Observations |
| --- | --- |
| Composition | 112 marked positions, including 17 uncertain silhouettes. Branches follow hand-routed curves and differ in places from the calendar. |
| Models | Orbit reveals the folded wing, shoulders, toes and back. Some feather transitions remain visible in close-up. |
| Motion | Birds bank, brake and load the twig on contact. Feather tips move with gusts while the feet stay on the moving perch. |
| Weather | Rain slants with the breeze, snow drifts slowly and faint puffs of breath leave the bill. Switching direction eases through calm. |
| Rendering | The lens softens distant birds and branches. A separate pass overlays weather and FXAA smooths the result. |
| Performance | A snow and flock flight frame recorded six draw calls, five geometries, four textures and 397,292 triangles. The count varies with weather and visible breath. |

Run `npm test` and `npm run test:browser`. The latter builds the static site and captures rest, touch flight in portrait and landscape, weather, orbit, a close-up, flock movement and return. The marked source capture requires the private local JPEG. Keep the test output directory private.

The audio test checks the loop points of the decoded MP3, samples the output bus, mutes it, switches to a generated WAV and restores the soundtrack. The unit test checks the crossfade seam on both channels. Physical phones and speaker playback remain untested. The browser resize test keeps desktop geometry. Initial loads at widths up to 900 CSS pixels use lower detail.

Vite reports a size warning for the main JavaScript bundle at about 597 kB before gzip and 156 kB after compression. The site serves the MP3 separately on first interaction.
