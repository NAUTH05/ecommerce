import bpy
import json
from pathlib import Path
from mathutils import Vector

output = Path(__file__).resolve().parent
scene = bpy.context.scene
original_layer = bpy.context.view_layer
report = {
    'authoringVersion': bpy.app.version_string,
    'scene': scene.name,
    'savedViewLayer': original_layer.name,
    'sourceResolution': [scene.render.resolution_x, scene.render.resolution_y],
    'rigs': len(bpy.data.armatures),
    'images': [{'name': i.name, 'size': list(i.size), 'packed': bool(i.packed_file)} for i in bpy.data.images if i.type == 'IMAGE'],
    'configurations': [],
}
for layer in scene.view_layers:
    bpy.context.window.view_layer = layer
    layer.update()
    meshes = [o for o in layer.objects if o.type == 'MESH' and not o.hide_render and o.visible_get(view_layer=layer)]
    triangles = 0
    materials = set()
    for obj in meshes:
        evaluated = obj.evaluated_get(layer.depsgraph)
        mesh = evaluated.to_mesh()
        mesh.calc_loop_triangles()
        triangles += len(mesh.loop_triangles)
        materials.update(m.name for m in mesh.materials if m)
        evaluated.to_mesh_clear()
    report['configurations'].append({'name': layer.name, 'meshObjects': len(meshes), 'triangles': triangles, 'materials': sorted(materials)})
bpy.context.window.view_layer = original_layer
(output / 'carrier-inspection.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
print('CARRIER_REPORT', json.dumps(report))
scene.render.resolution_x = 1280
scene.render.resolution_y = 1280
scene.render.resolution_percentage = 100
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.image_settings.file_format = 'PNG'
camera = scene.camera
camera.data.type = 'ORTHO'
for layer_name, filename, offset in [
    ('C_Heavy_Tactical', 'carrier-hero.png', (1.0, -1.8, 0.8)),
    ('C_Heavy_Tactical', 'carrier-rear.png', (-1.0, 1.8, 0.8)),
    ('A_Lightweight', 'carrier-lightweight.png', (1.0, -1.8, 0.8)),
    ('B_Assault', 'carrier-assault.png', (1.0, -1.8, 0.8)),
]:
    layer = scene.view_layers[layer_name]
    bpy.context.window.view_layer = layer
    for item in scene.view_layers:
        item.use = item == layer
    layer.update()
    points = [o.matrix_world @ Vector(p) for o in layer.objects if o.type == 'MESH' and not o.hide_render and o.visible_get(view_layer=layer) for p in o.bound_box]
    lo = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    hi = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    center = (lo + hi) / 2
    camera.location = center + Vector(offset).normalized() * (hi - lo).length * 3
    camera.rotation_euler = (center - camera.location).to_track_quat('-Z', 'Y').to_euler()
    layer.update()
    inverse = camera.matrix_world.inverted()
    projected = [inverse @ p for p in points]
    camera.data.ortho_scale = max(max(p[i] for p in projected) - min(p[i] for p in projected) for i in (0, 1)) * 1.18
    scene.render.filepath = str(output / filename)
    bpy.ops.render.render(write_still=True, layer=layer.name)
