extends Node
## GameState — global run state (autoloaded as `GameState`).
##
## Holds the Cascade energy resource that alien forms drain and human form
## recharges, plus which forms the player has unlocked. Emits signals the UI
## listens to so HUD elements stay in sync without tight coupling.

signal energy_changed(current: float, maximum: float)
signal form_changed(form_id: String)
signal player_damaged(current_hp: float, max_hp: float)

const MAX_ENERGY := 100.0
const ENERGY_RECHARGE_PER_SEC := 14.0  # only applies in human form

var energy: float = MAX_ENERGY:
	set(value):
		energy = clampf(value, 0.0, MAX_ENERGY)
		energy_changed.emit(energy, MAX_ENERGY)

var current_form: String = "human":
	set(value):
		current_form = value
		form_changed.emit(current_form)

# Which alien forms are available to cycle to. Start with all unlocked for
# prototyping; gate these behind story progress later.
var unlocked_forms: Array[String] = ["quadfist", "veloce", "emberkin", "prismhide", "wraithe"]


func reset() -> void:
	energy = MAX_ENERGY
	current_form = "human"


func is_unlocked(form_id: String) -> bool:
	return form_id == "human" or unlocked_forms.has(form_id)
