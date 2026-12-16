# Changelog

All notable changes to this project. Versions follow [Semantic Versioning](https://semver.org).

## 2.3.0 — 2026-12

### Added
- **14 camera moves:** `crane-up`, `crane-down`, `drone`, `arc-left`, `arc-right`, `truck-left`, `truck-right`, `dutch`, `snap-zoom`, `dive`, `bullet-time`, `rack-focus`, `macro`, `follow`. They raise their zoom as far as each format needs, so the edge of the frame never shows.
- **Camera chains:** `"camera": ["crane-up", "arc-left", "dive"]` (or `--camera "crane-up, arc-left, dive"`) plays several moves as one unbroken shot.
- **`target`, `follow`, `dof` / `focus`** on any camera: close in on a point, track a path (or the `typewriter` cursor), depth of field.
- **A camera for the whole composition:** a top-level `camera` runs over every scene and cut.
- **Transitions `travel`** (both scenes hang in one space and the camera flies across) and **`defocus`**.
- **Code-made sound effects:** `--sfx` / `"sfx": true` places 15 synthesised sounds on cuts, camera moves and the events of 10 styles; `"sfx": [...]` on a scene adds your own. `rudywizz-motion sfx` lists them and writes them as .wav.
- `--jobs n` draws frames in several browser pages at once (a 6-second map: 58 s → 13 s with 8).
- Template `one-take`.
- **`rain-street` and the template `one-umbrella`:** a 42-second wordless short film (16:9 and 9:16) with its own score, rendered in about half a minute.
- **`engine/cine3d.js`:** a film camera for three.js styles: planar reflections on wet ground, depth of field, contact shadows, HDR bloom and grade, rain that catches the light.
- **16 more sounds:** ambiences (`rain`, `patter`, `hum`, `thunder`…), foley (`step`, `splash`, `drip`, `cloth`…) and instruments that play a `note` (`felt`, `celesta`, `strings`). Events also take `fade` and `room` (reverb).
- **New website:** the film's street is drawn live in the browser. Scrolling walks Bit past a shop for each group of styles, visitors write on the neon sign, and every layer of the picture can be switched off. Phones, reduced motion and slow devices are covered.
- **`DIRECTOR.md`:** how an agent should direct a film with this engine: story, one visual rule, shot plan, sound map, review.

### Changed
- **Rendering is about 10× faster with a GPU:** finished pixels go straight from the GPU to ffmpeg instead of through a PNG screenshot per frame (4 s of `neon-sign` at 1080×1920: 56 s → 5 s).

### Fixed
- 13 style skills had a colon in an unquoted description, which is invalid YAML: strict agents could not load them.
- Two renders of the same video are now identical in every frame. Chrome's GPU canvas used to change a few pixels in some frames from run to run; 2D canvases are now drawn on the CPU, and CI compares whole videos.

## 2.2.1 — 2026-11

### Added
- `room`: `logo` lights up your logo (SVG/PNG from `images`) as the sign above the sofa instead of the neon text.

### Fixed
- `story-3d`: long and bob hair no longer cover the face (the back of the hair was open at the side instead of the front).
- `room`: monitor text shrinks to fit instead of running off the screen.
- Audio mix: the limiter no longer adds make-up gain, so peaks stay under -1 dBTP after AAC encoding (was up to +1 dBTP).

## 2.2.0 — 2026-11

### Added
- **`room`:** a cut-away 3D studio loft (desk + monitor, sofa under a neon sign, TV between speakers, gallery wall, map poster, night window). Pixel hosts appear in it for their lines; a shot list (`establish`, `host`, `desk`, `tv`, `gallery`… × `push`, `pull`, `orbit`, `crane`, `truck`, `dive`) moves the camera, and `dive` flies into a screen so the next scene comes out of it. Optional glTF furniture via `models` (e.g. Poly Haven, CC0).
- **`editorial`:** magazine-style caption overlay timed word by word to voice files (pauses in the recording pause the words), one hero word per phrase in big condensed caps, masthead with section counter, style tags.
- **6 new templates** for the videos people make most: `black-friday`, `new-year`, `youtube-outro`, `birthday`, `save-the-date`, `podcast-clip`.
- `promo/`: the launch videos (YouTube 16:9, Instagram reel in Turkish, English Short), rendered by rudywizz-motion itself.
- Project website with a filterable live gallery (GitHub Pages, built by `npm run site`).
- Logo (light and dark) in the README.
- **Story styles:** `story-3d` (toy-like 3D characters with a virtual director; `finish` vinyl · clay stop motion · toy bricks) and `doodle-story` (hand-drawn boiling ink, 34 emotions).
- **`presenter`:** your own pixel mascot (a folder of layer PNGs + `rig.json`) or Bit, the built-in robot, hosts any video: lip-synced to your voice lines, blinking, posing, speech bubbles.
- **Voice lines:** `voices` (story styles) and `lines[].voice` (presenter) — each line lasts as long as its audio, mouths follow its loudness and the render mixes the audio in.
- **Code-made music:** `--music <mood>` / `"music"` in a composition (`upbeat`, `chill`, `retro`, `cinematic`) synthesises an original, royalty-free track (drums, bass, pads, arpeggios and a hook; no samples) exactly as long as the video. Voice lines duck it. `rudywizz-motion music <mood>` writes it as a .wav.
- **World maps:** `map-route` now zooms into any country with its states or provinces (`mode: "country"`, auto-detected), finds cities, regions and countries in ~25 languages ("München", "Londres", "Viyana") and takes `"City, Country"` / `"City, State"` to pick between namesakes.

### Fixed
- `story-3d` clay: the lumpy skull no longer swallows an eye and the brows; clay and brick glasses stay see-through.
- Website previews carry a content hash in their URL, so a re-rendered preview shows up without a hard refresh.
- `typewriter` shrinks the text instead of hyphenating a long word (commands like `rudywizz-motion` stay whole).
- `map-route` labels used Turkish capitalisation for every language ("PARİS"); they now follow the composition language.
- A scene's own `lang` now wins over the composition's `lang` (mixed-language videos, e.g. an English command inside a Turkish reel).

### Changed
- With voice lines, music (yours or generated) now dips while someone speaks instead of playing at a fixed 35%, and the mix is levelled to -14 LUFS (Instagram / YouTube loudness).
- CI installs ffmpeg with the OS package manager instead of a third-party action.

## 2.1.0 — 2026-11

### Added
- **17 new styles**
  - Kinetic typography: `word-stack`, `typewriter`, `scramble`, `ticker-rows`, `highlight-quote`, `glitch-title`
  - 3D: `extrude-3d`, `cube-spin`, `text-tunnel`, `retro-grid`, `particle-sphere`, `card-carousel`
  - Social & broadcast: `countdown`, `lower-third`, `chat-story`, `bar-chart`, `cta-follow`
- **New templates:** `kinetic-promo`, `quote-card`, `stats-recap`, `chat-reel`, `youtube-intro`, `event-countdown`, `showreel`, `3d-title`
- `rudywizz-motion init` writes a starter composition.
- `--version`, `--strict`, animated `.webp` output.
- A JSON Schema for compositions, so your editor autocompletes styles, options, cameras and transitions.
- `api.breakLongWords` helper: words too long for the frame are hyphenated instead of shrinking to a hairline.
- Smoke tests (`npm test`) and CI on Linux, Windows and macOS; CodeQL and Dependabot.
- `SECURITY.md`, `CODE_OF_CONDUCT.md`, issue forms, PR template, `THIRD_PARTY_NOTICES.md`.

### Changed
- Typos now fail with a "did you mean" hint (style, template, camera, transition, look, grade, scene key, style option, CLI flag) instead of rendering a black scene or a plain fade.
- Numeric flags are range-checked.
- `doctor` checks Node, ffmpeg, Playwright, the browser and WebGL2 separately and prints a fix for each failure.
- The local render server is bound to 127.0.0.1 and every URL carries a random per-run token. The composition is served as a file instead of being put in the URL, so `preview` never passes your text through a shell.
- Agent skills find the engine through `${CLAUDE_SKILL_DIR}` / the plugin cache. They use the OS temp folder, so previews also work on Windows.
- The gallery uses animated WebP (about 6× smaller than the old GIFs).
- `LICENSE` is now the plain MIT text, so GitHub detects it; third-party notices moved to `THIRD_PARTY_NOTICES.md`.

### Fixed
- `inflate`, `pixel-quest` and `history-title` no longer overflow, or become unreadable, with very long words.
- `map-route` labels stay inside the frame while their pin is on screen.
- ffmpeg exiting early no longer crashes the CLI with `EPIPE`.
- `--size abc` no longer crashes with a stack trace.

## 2.0.0 — 2026-11

First public release: WebGL2 compositor with camera moves, 20 shader transitions, colour grades and film effects; 19 styles; map routes (globe, world, Turkey); history pack; image and clip scenes; 5 templates; Claude Code plugin.
