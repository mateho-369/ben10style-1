extends Node
## FormDB — the single source of truth for every playable form.
##
## Autoloaded (see project.godot -> [autoload]). Access anywhere as `FormDB`.
## Data-driven so adding a new alien = adding one dictionary here, no code changes
## elsewhere. Ported from the web prototype's forms.ts but with 100% ORIGINAL names.
##
## When you make a real 3D model for a form (S7-S11), drop the .glb into
## res://models/ and set that form's "model" field to its path. If "model" is
## empty, PlayerCharacter falls back to a colored capsule placeholder.

# --- Form data -------------------------------------------------------------
# Each form is a Dictionary. Fields:
#   id            unique string key
#   name          display name (ORIGINAL)
#   species       flavor species name (ORIGINAL)
#   role          archetype label
#   color         body/placeholder tint
#   speed         movement units/sec
#   light_dmg     light-attack damage
#   heavy_dmg     heavy-attack damage
#   range         basic attack reach (metres)
#   energy_drain  Cascade energy drained per second while transformed (0 = human)
#   scale         placeholder capsule scale multiplier
#   height        capsule height (m)
#   radius        capsule radius (m)
#   passive       one-line passive description
#   voice_line    bark string (write real ones in S18)
#   model         res:// path to a .glb, or "" for capsule placeholder

const FORMS := {
	"human": {
		"id": "human", "name": "Kai (Human)", "species": "Human", "role": "Hero",
		"color": Color(0.18, 0.56, 0.24),
		"speed": 9.2, "light_dmg": 10, "heavy_dmg": 16, "range": 1.8,
		"energy_drain": 0.0, "scale": 1.0, "height": 1.65, "radius": 0.38,
		"passive": "Cascade energy recharges only in human form.",
		"voice_line": "Okay... let's do this.",
		"model": "",
	},
	"quadfist": {
		"id": "quadfist", "name": "Quadfist", "species": "Tetrand", "role": "Bruiser",
		"color": Color(0.75, 0.23, 0.17),
		"speed": 5.8, "light_dmg": 24, "heavy_dmg": 42, "range": 2.6,
		"energy_drain": 6.5, "scale": 1.4, "height": 2.35, "radius": 0.7,
		"passive": "Takes 35% less damage.",
		"voice_line": "Four fists, no waiting.",
		"model": "",
	},
	"veloce": {
		"id": "veloce", "name": "Veloce", "species": "Kineracer", "role": "Speedster",
		"color": Color(0.17, 0.44, 0.73),
		"speed": 14.5, "light_dmg": 13, "heavy_dmg": 22, "range": 2.0,
		"energy_drain": 8.5, "scale": 0.95, "height": 1.55, "radius": 0.36,
		"passive": "Faster attacks and shorter dodge cooldown.",
		"voice_line": "Blink and you missed me.",
		"model": "",
	},
	"emberkin": {
		"id": "emberkin", "name": "Emberkin", "species": "Pyrolith", "role": "Fire Mage",
		"color": Color(0.90, 0.49, 0.13),
		"speed": 7.2, "light_dmg": 12, "heavy_dmg": 20, "range": 9.0,
		"energy_drain": 7.5, "scale": 1.12, "height": 1.95, "radius": 0.46,
		"passive": "Basic attacks apply burn-over-time.",
		"voice_line": "Getting warm in here.",
		"model": "",
	},
	"prismhide": {
		"id": "prismhide", "name": "Prismhide", "species": "Crystallon", "role": "Crystal Tank",
		"color": Color(0.36, 0.68, 0.89),
		"speed": 6.5, "light_dmg": 18, "heavy_dmg": 30, "range": 2.4,
		"energy_drain": 7.0, "scale": 1.2, "height": 2.05, "radius": 0.55,
		"passive": "25% flat damage reduction.",
		"voice_line": "Crystal clear.",
		"model": "",
	},
	"wraithe": {
		"id": "wraithe", "name": "Wraithe", "species": "Umbrix", "role": "Ghost / Support",
		"color": Color(0.78, 0.84, 0.88),
		"speed": 8.2, "light_dmg": 9, "heavy_dmg": 14, "range": 2.0,
		"energy_drain": 9.0, "scale": 1.05, "height": 1.9, "radius": 0.4,
		"passive": "Damage reduction while phased.",
		"voice_line": "You can't hit what isn't there.",
		"model": "",
	},
}

# Order used when cycling forms in-game. "human" is handled separately as the
# revert/recharge state and is intentionally NOT in this cycle list.
const FORM_ORDER: Array[String] = ["quadfist", "veloce", "emberkin", "prismhide", "wraithe"]


func get_form(id: String) -> Dictionary:
	if FORMS.has(id):
		return FORMS[id]
	push_warning("FormDB: unknown form id '%s', defaulting to human." % id)
	return FORMS["human"]


func has_form(id: String) -> bool:
	return FORMS.has(id)


## Returns the next alien form id after `current` in FORM_ORDER (wraps).
## Passing "human" starts the cycle at the first alien.
func next_form(current: String) -> String:
	if current == "human":
		return FORM_ORDER[0]
	var i := FORM_ORDER.find(current)
	if i == -1:
		return FORM_ORDER[0]
	return FORM_ORDER[(i + 1) % FORM_ORDER.size()]


## Returns the previous alien form id before `current` in FORM_ORDER (wraps).
func prev_form(current: String) -> String:
	if current == "human":
		return FORM_ORDER[FORM_ORDER.size() - 1]
	var i := FORM_ORDER.find(current)
	if i == -1:
		return FORM_ORDER[FORM_ORDER.size() - 1]
	return FORM_ORDER[(i - 1 + FORM_ORDER.size()) % FORM_ORDER.size()]
