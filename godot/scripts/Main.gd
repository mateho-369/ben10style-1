extends Node3D
## Main — top-level scene controller. Wires the player to the on-screen controls,
## keeps the camera following, and drives the HUD (energy bar + form label).
##
## Everything the prototype needs to demonstrate S3-S6 lives under Main.tscn.

@onready var _player: CharacterBody3D = $World/Player
@onready var _camera: Camera3D = $CameraRig/Camera3D
@onready var _camera_rig: Node3D = $CameraRig
@onready var _joystick: Control = $HUD/VirtualJoystick
@onready var _energy_bar: ProgressBar = $HUD/TopBar/EnergyBar
@onready var _form_label: Label = $HUD/TopBar/FormLabel
@onready var _hint_label: Label = $HUD/HintLabel

@export var camera_height: float = 11.0
@export var camera_distance: float = 9.0
@export var camera_smooth: float = 6.0


func _ready() -> void:
	# Inject the joystick into the player (loose coupling).
	_player.joystick = _joystick
	_player.transformed.connect(_on_player_transformed)

	# Wire buttons.
	$HUD/ActionButtons/AttackButton.pressed.connect(_on_attack_pressed)
	$HUD/ActionButtons/HeavyButton.pressed.connect(_on_heavy_pressed)
	$HUD/ActionButtons/TransformButton.pressed.connect(_on_transform_pressed)
	$HUD/ActionButtons/RevertButton.pressed.connect(_on_revert_pressed)

	# Wire GameState signals to the HUD.
	GameState.energy_changed.connect(_on_energy_changed)
	GameState.form_changed.connect(_on_form_changed)

	# Initialize HUD.
	_on_energy_changed(GameState.energy, GameState.MAX_ENERGY)
	_on_form_changed(GameState.current_form)


func _process(delta: float) -> void:
	# Keyboard shortcuts (desktop testing) in addition to touch buttons.
	if Input.is_action_just_pressed("attack"):
		_player.do_attack(false)
	if Input.is_action_just_pressed("transform_next"):
		_player.transform_next()
	if Input.is_action_just_pressed("transform_prev"):
		_player.transform_prev()
	if Input.is_action_just_pressed("revert_human"):
		_player.transform_to("human")

	_follow_camera(delta)


func _follow_camera(delta: float) -> void:
	var target: Vector3 = _player.global_position
	var desired: Vector3 = target + Vector3(0.0, camera_height, camera_distance)
	_camera_rig.global_position = _camera_rig.global_position.lerp(desired, camera_smooth * delta)
	_camera.look_at(target + Vector3(0, 1, 0))


# --- Button handlers -------------------------------------------------------
func _on_attack_pressed() -> void:
	_player.do_attack(false)


func _on_heavy_pressed() -> void:
	_player.do_attack(true)


func _on_transform_pressed() -> void:
	_player.transform_next()


func _on_revert_pressed() -> void:
	_player.transform_to("human")


# --- HUD updates -----------------------------------------------------------
func _on_energy_changed(current: float, maximum: float) -> void:
	_energy_bar.max_value = maximum
	_energy_bar.value = current


func _on_form_changed(form_id: String) -> void:
	var f: Dictionary = FormDB.get_form(form_id)
	_form_label.text = "%s  (%s)" % [f.get("name", "?"), f.get("role", "")]


func _on_player_transformed(form_id: String) -> void:
	var f: Dictionary = FormDB.get_form(form_id)
	if _hint_label:
		_hint_label.text = "\"%s\"" % f.get("voice_line", "")
