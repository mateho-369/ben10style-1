# OMNIFORM (Godot 4.6)

Original alien-transformation action brawler. Mobile-first. **100% original IP** — see
[`STORY.md`](STORY.md) for the design bible (hero, device, villain, and the 5 launch forms).

> This is a fresh, from-scratch Godot project — no code or assets carried over from any prior
> web/Three.js prototype. Every file here is a real, plain-text Godot resource you can open in
> Godot 4.6 and inspect.

---

## How to open & run

1. Install **Godot 4.6** (standard build): https://godotengine.org/download
2. Launch Godot → **Import** → select `godot/project.godot` in this folder → **Import & Edit**.
3. Press **F5** (Play). `scenes/Main.tscn` is the main scene.

### Controls (desktop, for testing)
| Action | Key |
|--------|-----|
| Move | `W A S D` |
| Attack (light) | `Space` |
| Next form | `E` |
| Previous form | `Q` |
| Revert to human | `R` |

On a phone, use the on-screen **virtual joystick** (left) and the **ATK / HVY / MORPH / HUMAN**
buttons (right). See [`docs/BUILD_LOG.md`](docs/BUILD_LOG.md) for what to verify.

---

## What's implemented (nightly TODO mapping)

| TODO | Status | Where |
|------|--------|-------|
| **S1** Project structure | ✅ | folders + `project.godot` |
| **S2** Original story | ✅ | `STORY.md` |
| **S3** 3D scene + movable capsule | ✅ | `scenes/Main.tscn`, `scripts/PlayerCharacter.gd` |
| **S4** Mobile touch controls | ✅ | `scripts/VirtualJoystick.gd` + HUD buttons in `Main.tscn` |
| **S5** Attack + damage system | ✅ | `scripts/Hitbox.gd`, `scripts/Enemy.gd` |
| **S6** Transformation swapping | ✅ | `PlayerCharacter.transform_to()`, `scripts/FormDB.gd` |
| S7–S11 Real 3D model for form #1 | ⛔ manual (you) | drop `.glb` in `models/`, set `model` in `FormDB.gd` |
| S12–S16 Environment/map | ⬜ next | — |
| S17–S19 Sound & voice | ⬜ | `audio/` folders ready |

---

## Adding a real 3D model (S7–S11) — the ONLY manual part

You said you'll handle the 3D creation (Meshy/Tripo/Blender). The code is already set up so
you don't have to touch scripts:

1. Export your cleaned model as **`.glb`** (e.g. `Quadfist.glb`).
2. Drop it into `godot/models/` and let Godot import it.
3. Open `scripts/FormDB.gd`, find that form, and set its `model` field, e.g.:
   ```gdscript
   "quadfist": {
       ...
       "model": "res://models/Quadfist.glb",
   },
   ```
4. Run. The colored capsule placeholder is automatically replaced by your model on transform.
   (If the path is empty or missing, it safely falls back to the capsule.)

For animation (idle/run/attack) via `AnimationTree`, rig with Mixamo or Blender first, then
we can wire the AnimationTree in a follow-up session.

---

## Project layout

```
godot/
├─ project.godot          # engine config, input map, autoloads
├─ scenes/
│  ├─ Main.tscn           # world + camera + HUD (the playable scene)
│  ├─ Enemy.tscn          # chaser dummy with HP bar
│  ├─ Hitbox.tscn         # attack damage volume
│  └─ HPBar.tscn          # floating enemy health bar
├─ scripts/
│  ├─ FormDB.gd           # (autoload) all form data — edit here to add aliens
│  ├─ GameState.gd        # (autoload) energy + unlocks + signals
│  ├─ Main.gd             # scene controller, HUD, camera follow
│  ├─ PlayerCharacter.gd  # movement, attack, transformation
│  ├─ VirtualJoystick.gd  # mobile thumbstick
│  ├─ Hitbox.gd           # damage-on-overlap
│  ├─ Enemy.gd            # chaser AI + HP
│  └─ HPBar.gd            # billboard health bar
├─ models/                # drop your .glb alien models here
├─ audio/{sfx,voice}/     # freesound.org SFX + ElevenLabs voice lines
└─ assets/{icon,ui}/      # app icon + UI art
```

---

## Next sessions

- **S7–S11 (you):** create + import the first real alien model.
- **S12 (me/us):** terrain block-out for the map.
- **S17 (us):** drop in free SFX and wire `AudioStreamPlayer3D`.
