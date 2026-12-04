// 02-fetch-assets.test.js
import { fetchAssets } from './02-fetch-assets.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs/promises';
import path from 'path';

describe('fetchAssets', () => {
  it('creates asset manifest with BGM and SFX entries', async () => {
    const script = JSON.parse(await fs.readFile('workflow/script.json', 'utf-8'));
    const manifest = await fetchAssets(script);
    assert.ok(manifest.bgm, 'should have bgm');
    assert.ok(manifest.bgm.endsWith('.mp3') || manifest.bgm.endsWith('.wav'), 'bgm should be audio file');
    assert.ok(Array.isArray(manifest.sfx), 'sfx should be array');
    assert.ok(manifest.sfx.length > 0, 'should have sfx');
  });

  it('includes 3D models for logo/intro', async () => {
    const script = JSON.parse(await fs.readFile('workflow/script.json', 'utf-8'));
    const manifest = await fetchAssets(script);
    assert.ok(Array.isArray(manifest.models), 'models should be array');
    // At least one model for logo/intro
    assert.ok(manifest.models.length > 0, 'should have at least one 3D model');
    manifest.models.forEach(m => {
      assert.ok(m.endsWith('.glb') || m.endsWith('.gltf'), 'model should be glb/gltf');
    });
  });

  it('creates manifest with all resolved paths existing on disk', async () => {
    const script = JSON.parse(await fs.readFile('workflow/script.json', 'utf-8'));
    const manifest = await fetchAssets(script);
    for (const [key, value] of Object.entries(manifest)) {
      if (Array.isArray(value)) {
        for (const p of value) {
          const fullPath = path.resolve(p);
          try {
            await fs.stat(fullPath);
          } catch {
            assert.fail(`Asset not found: ${fullPath} (from ${key})`);
          }
        }
      } else {
        const fullPath = path.resolve(value);
        try {
          await fs.stat(fullPath);
        } catch {
          assert.fail(`Asset not found: ${fullPath} (from ${key})`);
        }
      }
    }
  });
});