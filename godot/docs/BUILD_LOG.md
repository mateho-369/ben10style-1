# BUILD LOG — proof-of-progress checklist

> Honesty note: this project was authored as plain-text Godot files in an environment **without a
> Godot binary**, so no in-editor screenshot/video "proof" could be captured here. Everything below
> is a real file you can open. **You** provide the real proof by running it in Godot 4.6 and ticking
> the boxes. That's the same "verify, don't trust" discipline your plan asks for.

## Session 1 — S1–S6 authored

Author (agent): created the from-scratch Godot 4.6 project under `godot/`.

### Files created
- [x] `project.godot` (input map, autoloads, mobile display settings)
- [x] `STORY.md` (original story bible)
- [x] `scenes/Main.tscn`, `Enemy.tscn`, `Hitbox.tscn`, `HPBar.tscn`
- [x] `scripts/` — FormDB, GameState, Main, PlayerCharacter, VirtualJoystick, Hitbox, Enemy, HPBar
- [x] `assets/icon/icon.svg`, `.gitignore`, `README.md`

### YOU verify in Godot 4.6 (tick these after running F5)
- [ ] Project imports with **no script errors** in the Output/Debugger.
- [ ] **S3:** capsule moves with WASD; camera follows.
- [ ] **S4:** on-screen joystick moves the capsule (drag it); buttons respond. (Test touch via
      *Remote Debug on device*, or click the joystick with the mouse in-editor.)
- [ ] **S5:** pressing ATK near an enemy reduces its HP bar; enough hits kill it.
- [ ] **S6:** MORPH (or `E`) swaps the capsule color/size + shows a particle burst; the form label
      and voice-line hint update; energy drains while transformed and refills as Human (`R`).
- [ ] Energy hitting 0 auto-reverts to Human.

### If something errors
Copy the exact error text from Godot's Output panel back into the chat and I'll fix it. Common
first-run things: a `uid://` mismatch (Godot may re-assign UIDs on import — harmless), or a missing
import for the SVG icon (Godot generates `.import` files on first open).

## Next session targets
- S7–S11 (you): first real `.glb` alien → see README "Adding a real 3D model".
- S12: terrain block-out.
