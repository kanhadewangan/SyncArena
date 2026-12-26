# SyncArena character motion

The project uses [Creative Studio](https://github.com/CompleteTech-Skills/creative-studio) for authoring. Its Codex skill name is hatch-pet. The upstream Apache 2.0 license is included here. The skill is installed locally in `.agents/skills/creative-studio` and excluded from Git and Docker. On a fresh checkout, install that repository at the same path, for example with `git clone --depth 1 https://github.com/CompleteTech-Skills/creative-studio .agents/skills/creative-studio`.

Run `npm run animation:compile` from the project root to compile selection.json and extract state timings into public/timings.js. The game uses the checked-in timings directly. No Python or skill installation is needed to play.

The seven definitions come from Creative Studio's character state catalog. SyncArena draws its own pixel poses in public/art.js and public/motion.js using the existing player palette. Phaser selects poses from movement, seating and wave events. The seated keyboard pose is for the Office. Idle and walking have reduced-motion alternatives.
