#!/usr/bin/env python3
"""
Blender MCP Script: Generate 3D assets for short video workflow
Creates logo reveal and transition elements as GLB files with animations.
"""

import bpy
import os
import sys
import json

def clear_scene():
    """Remove all objects from the scene."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()

def create_material(name, color, emission_strength=0):
    """Create a principled BSDF material."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    output = nodes.new('ShaderNodeOutputMaterial')
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')

    bsdf.inputs['Base Color'].default_value = (*color, 1)
    if emission_strength > 0:
        bsdf.inputs['Emission'].default_value = (*color, 1)
        bsdf.inputs['Emission Strength'].default_value = emission_strength

    links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
    return mat

def create_logo_reveal(material, output_path):
    """Create animated logo reveal plane."""
    # Create plane
    bpy.ops.mesh.primitive_plane_add(size=2, location=(0, 0, 0))
    plane = bpy.context.active_object
    plane.name = "LogoPlane"
    plane.data.materials.append(material)

    # Animate scale from 0 to 1
    plane.scale = (0.01, 0.01, 0.01)
    plane.keyframe_insert(data_path="scale", frame=1)

    plane.scale = (1, 1, 1)
    plane.keyframe_insert(data_path="scale", frame=30)

    # Also animate rotation for flair
    plane.rotation_euler = (0, 0, 0)
    plane.keyframe_insert(data_path="rotation_euler", frame=1)
    plane.rotation_euler = (0, 0, 0.1)
    plane.keyframe_insert(data_path="rotation_euler", frame=15)
    plane.rotation_euler = (0, 0, 0)
    plane.keyframe_insert(data_path="rotation_euler", frame=30)

    # Export
    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format='GLB',
        export_animations=True,
        export_frame_range=True,
        export_frame_step=1,
        export_nla_strips=True,
        export_def_bones=False
    )
    print(f"Exported logo reveal: {output_path}")

def create_transition_circle(material, output_path):
    """Create animated circle wipe transition."""
    # Create circle
    bpy.ops.mesh.primitive_circle_add(radius=0.5, location=(0, 0, -1), fill_type='NGON')
    circle = bpy.context.active_object
    circle.name = "TransitionCircle"
    circle.data.materials.append(material)

    # Convert to mesh if needed
    bpy.ops.object.convert(target='MESH')

    # Animate scale (circle wipe effect)
    circle.scale = (0.01, 0.01, 0.01)
    circle.keyframe_insert(data_path="scale", frame=1)

    circle.scale = (5, 5, 5)
    circle.keyframe_insert(data_path="scale", frame=15)

    # Fade out
    circle.scale = (6, 6, 6)
    circle.keyframe_insert(data_path="scale", frame=20)

    # Export
    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format='GLB',
        export_animations=True,
        export_frame_range=True,
        export_frame_step=1,
        export_nla_strips=True,
        export_def_bones=False
    )
    print(f"Exported transition circle: {output_path}")

def create_particle_burst(material, output_path):
    """Create particle burst for impact effects."""
    # Create emitter plane
    bpy.ops.mesh.primitive_plane_add(size=0.1, location=(0, 0, 0))
    emitter = bpy.context.active_object
    emitter.name = "ParticleEmitter"

    # Add particle system
    ps = emitter.modifiers.new(name="Particles", type='PARTICLE_SYSTEM')
    psys = ps.particle_system
    settings = psys.settings

    settings.count = 100
    settings.frame_start = 1
    settings.frame_end = 10
    settings.lifetime = 15
    settings.emit_from = 'VOLUME'
    settings.particle_size = 0.05
    settings.size_random = 0.5
    settings.velocity_factor = 2.0
    settings.physics_type = 'NEWTON'

    # Render as simple objects
    settings.render_type = 'HALO'
    settings.use_emit_light = False

    # Export (particles won't export to GLB easily, so we'll skip for now)
    # Just export the emitter as a marker
    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format='GLB',
        export_animations=True,
        export_frame_range=True,
        export_frame_step=1,
        export_nla_strips=True,
        export_def_bones=False
    )
    print(f"Exported particle burst marker: {output_path}")

def main():
    # Get output directory from environment or use default
    output_dir = os.environ.get('ASSETS_OUTPUT_DIR', os.path.join(os.getcwd(), 'workflow', 'assets', '3d'))
    os.makedirs(output_dir, exist_ok=True)

    # Clear scene
    clear_scene()

    # Create materials
    brand_mat = create_material("BrandMaterial", (0.1, 0.5, 0.9), emission_strength=2.0)
    accent_mat = create_material("AccentMaterial", (1.0, 0.8, 0.2), emission_strength=1.5)
    neutral_mat = create_material("NeutralMaterial", (0.9, 0.9, 0.95), emission_strength=0.5)

    # Create assets
    create_logo_reveal(brand_mat, os.path.join(output_dir, "logo_reveal.glb"))
    create_transition_circle(accent_mat, os.path.join(output_dir, "transition_circle.glb"))
    create_particle_burst(neutral_mat, os.path.join(output_dir, "particle_burst.glb"))

    # Also create a simple text/logo placeholder
    bpy.ops.object.text_add(location=(0, 0, 1))
    text_obj = bpy.context.active_object
    text_obj.name = "BrandText"
    text_obj.data.body = "TASKFLOW"
    text_obj.data.size = 1.0
    text_obj.data.extrude = 0.1
    text_obj.data.materials.append(brand_mat)

    # Animate text
    text_obj.scale = (0.01, 0.01, 0.01)
    text_obj.keyframe_insert(data_path="scale", frame=1)
    text_obj.scale = (1, 1, 1)
    text_obj.keyframe_insert(data_path="scale", frame=20)
    text_obj.keyframe_insert(data_path="scale", frame=40)
    text_obj.scale = (0.01, 0.01, 0.01)
    text_obj.keyframe_insert(data_path="scale", frame=50)

    bpy.ops.export_scene.gltf(
        filepath=os.path.join(output_dir, "brand_text.glb"),
        export_format='GLB',
        export_animations=True,
        export_frame_range=True,
        export_frame_step=1,
        export_nla_strips=True,
        export_def_bones=False
    )
    print(f"Exported brand text: {os.path.join(output_dir, 'brand_text.glb')}")

    print("All assets generated successfully!")

if __name__ == "__main__":
    main()