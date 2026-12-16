# Directing a film

Read this when the user wants a **story, a short film, a brand film or anything "cinematic"**. For a title, an overlay or a quick reel, SKILL.md is enough.

A renderer gives you pictures. A film needs a reason for each of them. Work in this order, and don't draw before step 4 is written down.

The worked example is `one-umbrella` (style `rain-street`, 42 s, no words): `styles/rain-street/style.js` holds the blocking, shots, light and sound of the whole film.

## 1. One sentence

*Someone* wants *something*, *something* gets in the way, and the ending answers the beginning.

> A small robot gives its only umbrella to a stranger, runs out of power in the rain, and the umbrella comes back for it.

If the sentence needs an "and then", cut a part. For a product: the someone is the customer, and the product is the umbrella, not the hero.

Ask the user at most once, for what you can't decide: topic, length, format, language, must-have material. 30–45 s is a good default.

## 2. One visual rule

Choose a rule the whole film obeys, so that breaking it or restoring it *means* something.

| Film | Rule | What it does |
|---|---|---|
| One Umbrella | the street is cold; the only warm light is under the umbrella | when the umbrella leaves, so does the warmth. Nobody has to say it |
| a savings app | the world is grey until money is put aside | colour becomes the progress bar |
| a history piece | the camera only moves forward in time, left to right | one move backwards is a memory |

It can be a colour, a direction, a lens height, a shape or a sound. One is enough.

## 3. One place

Stay in one world. Cutting between unrelated backgrounds makes a showreel, not a story. Decide where the light comes from (a lamp, a window, a screen) and leave part of the frame dark: what you don't light is also a decision.

## 4. The plan

Write it as a table and keep it next to the composition (`PLAN.md`). One line per shot:

| # | Time | What happens | Frame and camera | **Why this shot** | Sound |
|---|---|---|---|---|---|
| 1 | 0–4.2 | Bit walks by, seen upside down in a puddle; tilt up to the real one | low, tilt | an image you have to decode holds the first seconds | rain, steps, a splash |
| 8 | 28.5–32.4 | Bit is dark. A warm edge enters the frame | close, still | we learn it the moment Bit does | almost nothing, then a chord |

- If you can't fill in **why**, drop the shot.
- Vary the size: two neighbouring shots should not frame the subject at the same size. Use at least one close-up and one wide.
- The first two seconds must hold attention without a logo or a title.
- Put the turn at about two thirds. Right before it, be quiet and still.
- Show the cause before the owner: light before lamp, shadow before person, sound before source.
- The last shot rhymes with the first one.

## 5. Sound, before animation

Pick a tempo and put the beats in the plan; movements land on them. Then fill three layers:

1. **The place**, always on: `rain`, `rain-far`, `hum`, `patter`. Fade it, or change how it is heard (outside, under an umbrella).
2. **The actions**: everything that touches something makes a sound: `step`, `splash`, `cloth`, `drip`, `thud`, `click`.
3. **The music**: `felt`, `celesta` and `strings` play a `note` (MIDI number). One short tune is enough: state it, break it when things go wrong, give it back at the end.

Leave one real hole. The quiet before the turn does more than any riser.

```json
"sfx": [
  { "type": "rain", "at": 0, "dur": 20, "fade": [1, 2], "gain": 0.3 },
  { "type": "felt", "at": 2.5, "note": 74, "room": 0.5 }
]
```

`rudywizz-motion sfx` lists every sound. An event takes `at`, `gain`, `dur`, `pan` (-1..1), `fade` ([in, out] seconds), `room` (reverb, 0..1), and `note` for instruments.

## 6. Build

**With existing styles:** one scene per shot, `camera` (chains, `target`, `dof`), one `look` for the whole film, hard cuts inside a scene of the story and a transition only where time or place changes.

**With a world of your own:** copy the shape of `rain-street` into `styles/<id>/style.js`:

- `setup(api)` builds the world once. `frame(api, t, state)` poses it for time `t`, only from `t`: no counters, no `Math.random()` (use `api.rng(seed)`).
- Keep four things apart: **blocking** (where everyone is), **acting** (poses, faces), **shots** (camera per time range), **sound map** (`sounds(api, state)` returns events). Then a note like "the reveal is late" changes one number.
- `engine/cine3d.js` is the camera and lighting department for three.js scenes: `CineRig.render(scene, camera, { ground, focus, aperture, bloom, exposure, fade })`, `wetGround`, `rainfall`, `glow`, `lightCone`.
- Light each subject with a rim from behind and a weak key from the camera side, and let both follow it. Add the practical lights of the place on top.

**Acting**
- Look first, then turn the head, then the body. A pause before a decision is the decision.
- Feet stay where they land: drive the walk cycle by distance, not by time.
- A hand that holds something stays on it until the object stands by itself.
- Faces at thumbnail size: one clear expression at a time. Check that "sad" doesn't read as "angry".

## 7. Watch it like a stranger

Render, then look. This is where most of the quality comes from.

```bash
node "$RM/engine/cli.mjs" render film.json --jobs 2 --out film.mp4
ffmpeg -i film.mp4 -vf "fps=1,scale=480:-1,tile=6x7" -frames:v 1 sheet.png             # the whole film on one page
ffmpeg -ss 18 -to 24 -i film.mp4 -vf "fps=4,scale=480:-1,tile=6x4" -frames:v 1 strip.png # one action, step by step
ffmpeg -i film.mp4 -af ebur128=peak=true -f null -                                      # aim for -14 LUFS, peak under -1 dB
```

Ask, in this order:

1. With the sound off and no context, is the story clear from the sheet? Who, what, why?
2. Is the most important moment also the clearest picture? (In the first cut of One Umbrella, the one holding the umbrella was hidden behind the hero.)
3. Does anything give the surprise away, even for one frame?
4. Does anything pop in, flip, float, slide or go through something else?
5. Is something in front of a face? Does the title touch the subject?
6. Does the film still work in the other format? 9:16 usually needs its own framing for two-person shots.

Fix everything you found in one round, render and check again. You can't hear the result: say so, report the measured levels, and ask the user to listen.

## 8. Deliver

The film, the composition, `PLAN.md`, and two lines: what the film says, and the one thing you are least sure about. Use only material the user owns or may use; don't imitate living artists, characters or brands.
