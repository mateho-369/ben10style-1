extends CharacterBody3D
## Enemy — a minimal training-dummy / chaser so the attack + damage system (S5)
## is provably working. Chases the player, can be hit, shows a floating HP bar,
## and dies when HP reaches zero.

@export var max_hp: float = 60.0
@export var move_speed: float = 3.0
@export var chase_range: float = 14.0
@export var gravity: float = 24.0

var hp: float
var _player: Node3D = null

@onready var _mesh: MeshInstance3D = $Mesh
@onready var _hp_bar: Node3D = $HPBar


func _ready() -> void:
	hp = max_hp
	add_to_group("enemies")
	_player = get_tree().get_first_node_in_group("player")
	_update_hp_bar()


func _physics_process(delta: float) -> void:
	if not is_instance_valid(_player):
		_player = get_tree().get_first_node_in_group("player")

	if is_instance_valid(_player):
		var to_player: Vector3 = _player.global_position - global_position
		to_player.y = 0.0
		if to_player.length() < chase_range and to_player.length() > 1.2:
			var dir := to_player.normalized()
			velocity.x = dir.x * move_speed
			velocity.z = dir.z * move_speed
			rotation.y = atan2(dir.x, dir.z)
		else:
			velocity.x = 0.0
			velocity.z = 0.0

	if not is_on_floor():
		velocity.y -= gravity * delta
	else:
		velocity.y = 0.0

	move_and_slide()


func take_damage(amount: float, _source: Node = null) -> void:
	hp = maxf(0.0, hp - amount)
	_update_hp_bar()
	_flash()
	if hp <= 0.0:
		_die()


func _flash() -> void:
	var mat := _mesh.material_override
	if mat is StandardMaterial3D:
		var original: Color = mat.albedo_color
		mat.albedo_color = Color.WHITE
		var tw := create_tween()
		tw.tween_property(mat, "albedo_color", original, 0.15)


func _update_hp_bar() -> void:
	if _hp_bar and _hp_bar.has_method("set_ratio"):
		_hp_bar.set_ratio(hp / max_hp)


func _die() -> void:
	# Simple sink-and-free death for the prototype.
	var tw := create_tween()
	tw.tween_property(self, "scale", Vector3(0.01, 0.01, 0.01), 0.25)
	tw.tween_callback(queue_free)
