extends Node3D
## HPBar — tiny billboard health bar floating over an enemy. Two quads: a dark
## background and a green fill that scales with the HP ratio.

@onready var _fill: MeshInstance3D = $Fill


func set_ratio(ratio: float) -> void:
	ratio = clampf(ratio, 0.0, 1.0)
	if _fill:
		_fill.scale.x = ratio
		# Keep the bar left-anchored as it shrinks.
		_fill.position.x = -(1.0 - ratio) * 0.5
		var mat := _fill.material_override
		if mat is StandardMaterial3D:
			mat.albedo_color = Color(1.0 - ratio, ratio, 0.15)
