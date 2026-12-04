// 02-fetch-assets.js - Stage 2: Asset Pipeline
import { writeFile, mkdir, readdir } from 'fs/promises';
import { join, resolve, relative } from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = join(fileURLToPath(import.meta.url), '..');

// Simple seeded random for deterministic asset selection
function mulberry32(seed) {
  return function() {
    let t = (seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

// Create directory structure
async function ensureDirs(baseDir) {
  const dirs = ['images', 'video', 'audio', '3d', 'fonts', 'sfx'];
  for (const dir of dirs) {
    await mkdir(join(baseDir, dir), { recursive: true });
  }
}

// Generate BGM - create placeholder or use HyperFrames media-use
async function fetchBGM(script, assetsDir, rng) {
  const bgmDir = join(assetsDir, 'audio');
  const bgmName = `bgm_${script.audio.bgm}.mp3`;
  const bgmPath = join(bgmDir, bgmName);

  // Try HyperFrames media-use first (if available)
  try {
    const result = execSync(`npx hyperframes media-use resolve --type music --intent "${script.audio.bgm}" --project . --json`, {
      cwd: process.cwd(),
      encoding: 'utf-8',
      timeout: 30000,
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const parsed = JSON.parse(result.trim());
    if (parsed.path) {
      // Copy to our assets dir
      const destPath = join(bgmDir, `bgm_${Date.now()}.mp3`);
      execSync(`cp "${parsed.path}" "${destPath}"`, { stdio: 'ignore' });
      return relative(process.cwd(), destPath);
    }
  } catch (e) {
    // Fallback: create placeholder
  }

  // Create a simple placeholder audio file (silence)
  // In production, this would be replaced with actual BGM
  const placeholderPath = join(bgmDir, bgmName);
  // Create minimal MP3 header (silence)
  const mp3Header = Buffer.from([
    0xFF, 0xFB, 0x90, 0x44, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
  ]);
  await writeFile(placeholderPath, mp3Header);

  return relative(process.cwd(), placeholderPath);
}

// Fetch SFX from Freesound via Video Shotcraft script
async function fetchSFX(script, assetsDir, rng) {
  const sfxDir = join(assetsDir, 'sfx');
  const sfxPaths = [];

  for (const sfxName of script.audio.sfx) {
    const sfxFileName = `${sfxName}.mp3`;
    const sfxPath = join(sfxDir, sfxFileName);

    // Try Video Shotcraft's sfx-source.py
    try {
      const vsPath = join(process.cwd(), '.agents', 'skills', 'video-shotcraft', 'assets', 'scripts', 'sfx-source.py');
      const result = execSync(`python3 "${vsPath}" search --query "${sfxName}" --license CC0 --out "${sfxDir}" --json`, {
        cwd: process.cwd(),
        encoding: 'utf-8',
        timeout: 60000,
        stdio: ['ignore', 'pipe', 'ignore']
      });
      const parsed = JSON.parse(result.trim());
      if (parsed.files && parsed.files.length > 0) {
        sfxPaths.push(relative(process.cwd(), parsed.files[0]));
        continue;
      }
    } catch (e) {
      // Fallback to placeholder
    }

    // Create placeholder
    const mp3Header = Buffer.from([
      0xFF, 0xFB, 0x90, 0x44, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
    ]);
    await writeFile(sfxPath, mp3Header);
    sfxPaths.push(relative(process.cwd(), sfxPath));
  }

  return sfxPaths;
}

// Generate 3D assets via Blender MCP
async function fetch3DAssets(script, assetsDir, rng) {
  const modelsDir = join(assetsDir, '3d');
  const modelPaths = [];

  // Create Blender Python script for asset generation
  const blenderScript = `
import bpy
import os
import sys

# Clear scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()

# Create logo reveal object (simple text or shape)
# Add a plane for logo
bpy.ops.mesh.primitive_plane_add(size=2, location=(0, 0, 0))
plane = bpy.context.active_object
plane.name = "LogoPlane"

# Add material
mat = bpy.data.materials.new(name="LogoMat")
mat.use_nodes = True
nodes = mat.node_tree.nodes
links = mat.node_tree.links
nodes.clear()
output = nodes.new('ShaderNodeOutputMaterial')
bsdf = nodes.new('ShaderNodeBsdfPrincipled')
bsdf.inputs['Base Color'].default_value = (0.1, 0.5, 0.9, 1)
bsdf.inputs['Emission'].default_value = (0.1, 0.5, 0.9, 1)
bsdf.inputs['Emission Strength'].default_value = 2.0
links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
plane.data.materials.append(mat)

# Animate: scale from 0 to 1 over 30 frames
plane.scale = (0.01, 0.01, 0.01)
plane.keyframe_insert(data_path="scale", frame=1)
plane.scale = (1, 1, 1)
plane.keyframe_insert(data_path="scale", frame=30)

# Create transition element (circle wipe)
bpy.ops.mesh.primitive_circle_add(radius=0.5, location=(0, 0, -1))
circle = bpy.context.active_object
circle.name = "TransitionCircle"
bpy.ops.object.convert(target='MESH')
circle.data.materials.append(mat)

# Animate circle radius
circle.scale = (0.01, 0.01, 0.01)
circle.keyframe_insert(data_path="scale", frame=1)
circle.scale = (5, 5, 5)
circle.keyframe_insert(data_path="scale", frame=15)

# Export as GLB
output_dir = "${modelsDir.replace(/\\/g, '\\\\')}"
os.makedirs(output_dir, exist_ok=True)

bpy.ops.export_scene.gltf(
    filepath=os.path.join(output_dir, "logo_reveal.glb"),
    export_format='GLB',
    export_animations=True,
    export_frame_range=True,
    export_frame_step=1,
    export_nla_strips=True,
    export_def_bones=False
)

bpy.ops.export_scene.gltf(
    filepath=os.path.join(output_dir, "transition_circle.glb"),
    export_format='GLB',
    export_animations=True,
    export_frame_range=True,
    export_frame_step=1,
    export_nla_strips=True,
    export_def_bones=False
)

print("EXPORTED:", os.path.join(output_dir, "logo_reveal.glb"))
print("EXPORTED:", os.path.join(output_dir, "transition_circle.glb"))
`;

  const scriptPath = join(modelsDir, 'generate_assets.py');
  await writeFile(scriptPath, blenderScript);

  // Try to run Blender MCP
  try {
    // Check if blender is available
    execSync('blender --version', { stdio: 'ignore' });

    // Run blender with the script
    execSync(`blender -b -P "${scriptPath}"`, {
      cwd: process.cwd(),
      encoding: 'utf-8',
      timeout: 120000,
      stdio: ['ignore', 'pipe', 'ignore']
    });

    // Check for exported files
    const files = await readdir(modelsDir);
    for (const file of files) {
      if (file.endsWith('.glb') || file.endsWith('.gltf')) {
        modelPaths.push(relative(process.cwd(), join(modelsDir, file)));
      }
    }
  } catch (e) {
    // Blender not available, create placeholder GLB files
    // Minimal GLB placeholder (empty scene)
    const glbPlaceholder = Buffer.from([
      0x67, 0x6C, 0x54, 0x46,  // "glTF"
      0x02, 0x00, 0x00, 0x00,  // version 2
      0x1C, 0x00, 0x00, 0x00,  // length
      0x4A, 0x53, 0x4F, 0x4E,  // "JSON"
      0x00, 0x00, 0x00, 0x00,  // JSON chunk length (placeholder)
      0x7B, 0x22, 0x61, 0x73, 0x73, 0x65, 0x74, 0x22, 0x3A, 0x5B, 0x5D, 0x7D  // {"asset":[]}
    ]);

    const logoPath = join(modelsDir, 'logo_reveal.glb');
    const transPath = join(modelsDir, 'transition_circle.glb');
    await writeFile(logoPath, glbPlaceholder);
    await writeFile(transPath, glbPlaceholder);
    modelPaths.push(relative(process.cwd(), logoPath));
    modelPaths.push(relative(process.cwd(), transPath));
  }

  return modelPaths;
}

// Fetch fonts - use bundled HyperFrames fonts
async function fetchFonts(assetsDir) {
  const fontsDir = join(assetsDir, 'fonts');
  const fontPaths = [];

  // HyperFrames bundles some fonts - copy them
  try {
    const hfFontsDir = join(process.cwd(), 'node_modules', 'hyperframes', 'assets', 'fonts');
    const files = await readdir(hfFontsDir);
    for (const file of files) {
      if (file.match(/\.(woff2?|ttf|otf)$/)) {
        const src = join(hfFontsDir, file);
        const dest = join(fontsDir, file);
        execSync(`cp "${src}" "${dest}"`, { stdio: 'ignore' });
        fontPaths.push(relative(process.cwd(), dest));
      }
    }
  } catch (e) {
    // No bundled fonts, create placeholder
  }

  return fontPaths;
}

// Main fetchAssets function
export async function fetchAssets(script) {
  const seed = hashString(JSON.stringify(script));
  const rng = mulberry32(seed);

  const assetsDir = join(process.cwd(), 'workflow', 'assets');
  await ensureDirs(assetsDir);

  // Fetch all asset types in parallel-ish
  const [bgm, sfx, models, fonts] = await Promise.all([
    fetchBGM(script, assetsDir, rng),
    fetchSFX(script, assetsDir, rng),
    fetch3DAssets(script, assetsDir, rng),
    fetchFonts(assetsDir)
  ]);

  const manifest = {
    bgm,
    sfx,
    models,
    fonts,
    images: [],
    video: []
  };

  // Write manifest
  const manifestPath = join(assetsDir, 'manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  return manifest;
}

// CLI entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  const script = JSON.parse(await Bun.file('workflow/script.json').text());
  const manifest = await fetchAssets(script);
  console.log(JSON.stringify(manifest, null, 2));
}