---
name: rain-street
description: "Rain Street — A wordless short film in a wet neon street: two small robots, one umbrella. Real reflections, depth of field, rain and its own score. Renders a video with the rudywizz-motion engine. Use when the user asks for this look by name."
argument-hint: "<text>"
---

# Rain Street

A wordless short film in a wet neon street: two small robots, one umbrella. Real reflections, depth of field, rain and its own score.

Find the engine (the sibling `rudywizz-motion` skill folder) and a temp folder both bash and Node agree on:

```bash
RM="${CLAUDE_SKILL_DIR}/../rudywizz-motion"
[ -f "$RM/engine/cli.mjs" ] || RM=$(ls -dt "${CLAUDE_PLUGIN_ROOT}/skills/rudywizz-motion" ~/.claude/plugins/cache/*/rudywizz-motion/*/skills/rudywizz-motion ~/.claude/skills/rudywizz-motion .claude/skills/rudywizz-motion 2>/dev/null | head -1)
TMP=$(node -p "require('os').tmpdir()")
(cd "$RM" && node -e "require.resolve('playwright')" 2>/dev/null) || (cd "$RM" && npm install --no-audit --no-fund)   # first run only
```
Read `$RM/SKILL.md` once for setup, the workflow (check stills → render → verify) and the full catalogue.
Put the user's text in **single quotes** (write `'\''` for an apostrophe inside it) so the shell never interprets it.

Render (the user's text — `$ARGUMENTS` — goes in `--text`; default "One Umbrella"):

```bash
node "$RM/engine/cli.mjs" still rain-street --text '<text>' --at 25 --size 540 --out "$TMP/rain-street-check.png"   # look at it first
node "$RM/engine/cli.mjs" render rain-street --text '<text>' --format 16:9 --sfx --out rain-street.mp4
```

Options (`--set key=value`, JSON values allowed):
- `text` — Title shown over the last shot
- `signs` — Neon signs on the shops: [cafe, repair shop, tall hotel sign]
- `credit` — Small line under the title
- `umbrella` — Umbrella colour. Keep it warm: it is the only warm thing in the street
- `part` — Play only a part of the film: [from, to] in seconds (0-42). Set `duration` to the same length for normal speed

Combine freely with `--camera`, `--grade`, `--bloom`, `--leak`, `--film`, `--format 1:1|4:5|16:9`, `--audio`, `--alpha --out x.mov`.
