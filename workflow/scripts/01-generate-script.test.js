// 01-generate-script.test.js
import { generateScript } from './01-generate-script.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('generateScript', () => {
  it('produces valid script with scenes, duration, bpm, beatmap', async () => {
    const prompt = "15s app demo, energetic, show login and dashboard";
    const result = await generateScript(prompt);
    assert.equal(result.duration, 15);
    assert.ok(result.bpm > 60, 'bpm should be > 60');
    assert.ok(Array.isArray(result.beatmap), 'beatmap should be array');
    assert.ok(result.scenes.length > 0, 'should have scenes');
    result.scenes.forEach(s => {
      assert.ok(s.id, 'scene should have id');
      assert.ok(s.duration, 'scene should have duration');
      assert.ok(s.shotCard, 'scene should have shotCard');
      assert.ok(s.text, 'scene should have text');
    });
  });

  it('beatmap matches BPM: interval = 60/bpm', async () => {
    const result = await generateScript("10s test");
    const interval = 60 / result.bpm;
    for (let i = 1; i < result.beatmap.length; i++) {
      const diff = result.beatmap[i] - result.beatmap[i-1];
      assert.ok(Math.abs(diff - interval) < 0.05, `beat interval ${diff} should match ${interval}`);
    }
  });
});