extends Area3D
## Hitbox — a short-lived damage volume spawned in front of the player on attack
## (S5). It scans for bodies in its area, deals damage to any that implement
## take_damage(), then frees itself. Uses collision layer/mask conventions:
##   layer 2 = player hitbox   mask 4 = enemy hurtbox/body
## (Set these in the .tscn; sensible defaults applied in code as a fallback.)

var _damage: float = 10.0
var _source: Node = null
var _life: float = 0.12


func configure(damage: float, reach: float, source: Node) -> void:
	_damage = damage
	_source = source
	# Push the hitbox forward by half the reach and size it to the reach.
	position.z = -reach * 0.5
	var shape := $CollisionShape3D.shape
	if shape is BoxShape3D:
		shape.size = Vector3(reach * 0.9, 1.8, reach)


func _ready() -> void:
	# Give physics a frame to register overlaps, then apply damage.
	await get_tree().physics_frame
	for body in get_overlapping_bodies():
		if body == _source:
			continue
		if body.has_method("take_damage"):
			body.take_damage(_damage, _source)
	# Also catch enemies exposed via Area3D hurtboxes.
	for area in get_overlapping_areas():
		var owner_node := area.get_parent()
		if owner_node and owner_node != _source and owner_node.has_method("take_damage"):
			owner_node.take_damage(_damage, _source)

	await get_tree().create_timer(_life).timeout
	queue_free()
