extends CharacterBody3D
## PlayerCharacter — S3/S4/S5/S6 all wired here.
##
## Responsibilities:
##   S3  movement of a placeholder capsule with keyboard/gamepad input
##   S4  same movement fed by the on-screen virtual joystick (mobile)
##   S5  a basic melee attack that spawns a short-lived hitbox
##   S6  transformation: swap which form is active + rebuild the placeholder body
##       and apply that form's stats. When a form has a real .glb model set in
##       FormDB, it's instanced instead of the capsule.
##
## The visual body lives under $Body. On transform we clear $Body and rebuild it,
## so replacing placeholders with real models later requires ZERO changes here —
## just set the "model" path in FormDB.

signal transformed(form_id: String)

@export var gravity: float = 24.0
@export var rotation_speed: float = 12.0
@export var attack_cooldown: float = 0.35

# Injected by Main so we don't hard-couple to the scene tree.
var joystick: Node = null

var _current_form: String = "human"
var _stats: Dictionary = {}
var _attack_timer: float = 0.0
var _move_input: Vector2 = Vector2.ZERO

@onready var _body: Node3D = $Body
@onready var _hitbox_pivot: Node3D = $HitboxPivot
@onready var _transform_fx: GPUParticles3D = $TransformFX


func _ready() -> void:
	_apply_form(GameState.current_form)


func _physics_process(delta: float) -> void:
	_attack_timer = maxf(0.0, _attack_timer - delta)
	_handle_energy(delta)
	_handle_movement(delta)


# --- Input gathering -------------------------------------------------------
func _gather_move_input() -> Vector2:
	# Prefer the virtual joystick if it's giving input (mobile), else keyboard.
	if joystick and joystick.has_method("get_vector"):
		var v: Vector2 = joystick.get_vector()
		if v.length() > 0.05:
			return v
	return Input.get_vector("move_left", "move_right", "move_up", "move_down")


# --- Movement (S3 / S4) ----------------------------------------------------
func _handle_movement(delta: float) -> void:
	_move_input = _gather_move_input()
	var speed: float = float(_stats.get("speed", 8.0))

	# Convert 2D input to a world-space direction on the XZ plane.
	var dir := Vector3(_move_input.x, 0.0, _move_input.y)
	if dir.length() > 1.0:
		dir = dir.normalized()

	velocity.x = dir.x * speed
	velocity.z = dir.z * speed

	if not is_on_floor():
		velocity.y -= gravity * delta
	else:
		velocity.y = 0.0

	# Face movement direction smoothly.
	if dir.length() > 0.05:
		var target_yaw := atan2(dir.x, dir.z)
		rotation.y = lerp_angle(rotation.y, target_yaw, rotation_speed * delta)

	move_and_slide()


# --- Energy / auto-revert --------------------------------------------------
func _handle_energy(delta: float) -> void:
	var drain: float = float(_stats.get("energy_drain", 0.0))
	if _current_form == "human":
		GameState.energy += GameState.ENERGY_RECHARGE_PER_SEC * delta
	else:
		GameState.energy -= drain * delta
		if GameState.energy <= 0.0:
			# Ran out mid-form: snap back to human.
			transform_to("human")


# --- Attack (S5) -----------------------------------------------------------
func do_attack(heavy: bool = false) -> void:
	if _attack_timer > 0.0:
		return
	_attack_timer = attack_cooldown

	var dmg: float = float(_stats.get("heavy_dmg" if heavy else "light_dmg", 10))
	var reach: float = float(_stats.get("range", 2.0))

	var hitbox := preload("res://scenes/Hitbox.tscn").instantiate()
	_hitbox_pivot.add_child(hitbox)
	hitbox.configure(dmg, reach, self)


# --- Transformation (S6) ---------------------------------------------------
func transform_next() -> void:
	transform_to(FormDB.next_form(_current_form))


func transform_prev() -> void:
	transform_to(FormDB.prev_form(_current_form))


func transform_to(form_id: String) -> void:
	if not GameState.is_unlocked(form_id):
		return
	# Can't transform into an alien with no energy left.
	if form_id != "human" and GameState.energy <= 5.0:
		return
	if form_id == _current_form:
		return
	_apply_form(form_id)
	_play_transform_fx()
	transformed.emit(form_id)


func _apply_form(form_id: String) -> void:
	_current_form = form_id
	GameState.current_form = form_id
	_stats = FormDB.get_form(form_id)
	_rebuild_body()


## Clears $Body and rebuilds it from the form's stats. Uses a real model if the
## form defines one, otherwise a colored capsule placeholder.
func _rebuild_body() -> void:
	for child in _body.get_children():
		child.queue_free()

	var model_path: String = String(_stats.get("model", ""))
	if model_path != "" and ResourceLoader.exists(model_path):
		var scene := load(model_path) as PackedScene
		if scene:
			var inst := scene.instantiate()
			_body.add_child(inst)
			return

	# Placeholder capsule path.
	var height: float = float(_stats.get("height", 1.7))
	var radius: float = float(_stats.get("radius", 0.4))
	var color: Color = _stats.get("color", Color.WHITE)

	var mesh := MeshInstance3D.new()
	var capsule := CapsuleMesh.new()
	capsule.radius = radius
	capsule.height = maxf(height, radius * 2.0 + 0.01)
	mesh.mesh = capsule
	mesh.position.y = capsule.height * 0.5

	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color * 0.3
	mat.roughness = 0.6
	mesh.material_override = mat

	_body.add_child(mesh)


func _play_transform_fx() -> void:
	if _transform_fx:
		_transform_fx.restart()
		_transform_fx.emitting = true


func get_current_form() -> String:
	return _current_form
