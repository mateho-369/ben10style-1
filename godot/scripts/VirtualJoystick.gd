extends Control
## VirtualJoystick — S4 on-screen thumbstick for mobile.
##
## Touch (or click) inside the base to drag the knob; get_vector() returns a
## normalized-ish Vector2 (-1..1 per axis, y positive = "forward/up" in input
## terms, matching move_up/move_down). Works with mouse in the editor too.
##
## Multitouch-safe: it tracks the specific finger index that started on it, so
## it doesn't fight the attack button on the other side of the screen.

@export var max_radius: float = 90.0

var _output: Vector2 = Vector2.ZERO
var _touch_index: int = -1  # -1 = not active

@onready var _base: Control = $Base
@onready var _knob: Control = $Base/Knob


func get_vector() -> Vector2:
	# Match Input.get_vector("move_up","move_down") convention where pushing UP
	# yields y = -1. Our _output.y is screen-space (down = +1), so we invert it.
	# This keeps joystick-up and keyboard-W both moving the character forward.
	return Vector2(_output.x, -_output.y)


func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed and _touch_index == -1:
			_touch_index = event.index
			_update_knob(event.position)
		elif not event.pressed and event.index == _touch_index:
			_reset()
	elif event is InputEventScreenDrag and event.index == _touch_index:
		_update_knob(event.position)
	# Mouse fallback for desktop testing in the editor.
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed and _touch_index == -1:
			_touch_index = -2  # mouse marker
			_update_knob(event.position)
		elif not event.pressed and _touch_index == -2:
			_reset()
	elif event is InputEventMouseMotion and _touch_index == -2:
		_update_knob(event.position)


func _update_knob(global_pos: Vector2) -> void:
	var center: Vector2 = _base.global_position + _base.size * 0.5
	var offset: Vector2 = global_pos - center
	if offset.length() > max_radius:
		offset = offset.normalized() * max_radius
	_knob.position = _base.size * 0.5 + offset - _knob.size * 0.5
	# Normalize to -1..1. Screen y-down => forward is negative y for input.
	_output = Vector2(offset.x / max_radius, offset.y / max_radius)


func _reset() -> void:
	_touch_index = -1
	_output = Vector2.ZERO
	_knob.position = _base.size * 0.5 - _knob.size * 0.5
