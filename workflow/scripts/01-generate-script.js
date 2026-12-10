// 01-generate-script.js - Stage 1: Script & Storyboard Generation
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

// Simple seeded random (mulberry32) for deterministic generation
function mulberry32(seed) {
  return function() {
    let t = (seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hash string to seed
function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

// Shot card registry - maps intent to Video Shotcraft shot cards
const SHOT_CARD_REGISTRY = {
  'intro': ['logo-reveal-3d', 'canopy-part-title', 'cinematic-zoom'],
  'hero': ['page-cam-orbit', 'spotlight-hero-card', 'browser-device-stage'],
  'feature': ['deck-deal-flyin', 'row-embed', 'spotlight-hero-card', 'before-after-wipe'],
  'transition': ['beat-freeze-cut', 'chromatic-radial-split', 'cinematic-zoom'],
  'outro': ['canopy-part-title', 'code-slice-hero', 'lt-clean-bar'],
  'default': ['flat-panel', 'blur-in', 'bottom-up-letters']
};

// Extract duration from prompt (e.g., "15s", "30s", "20 seconds")
function extractDuration(prompt) {
  const match = prompt.match(/(\d+)\s*(?:s|sec|second)/i);
  if (match) return parseInt(match[1], 10);
  return 15; // default
}

// Determine BPM from prompt energy keywords
function determineBPM(prompt, rng) {
  const energetic = /energetic|fast|upbeat|dynamic|exciting/i.test(prompt);
  const calm = /calm|slow|peaceful|relaxed|gentle/i.test(prompt);
  if (energetic) return 120 + Math.floor(rng() * 30); // 120-150
  if (calm) return 80 + Math.floor(rng() * 30); // 80-110
  return 100 + Math.floor(rng() * 40); // 100-140
}

// Select shot card for scene type
function selectShotCard(sceneType, rng) {
  const cards = SHOT_CARD_REGISTRY[sceneType] || SHOT_CARD_REGISTRY.default;
  return cards[Math.floor(rng() * cards.length)];
}

// Generate scenes based on prompt
function generateScenes(prompt, duration, rng) {
  const scenes = [];
  const promptLower = prompt.toLowerCase();

  // Detect scene types from prompt
  const hasIntro = /intro|logo|brand|title|opening/i.test(promptLower);
  const hasHero = /hero|main|showcase|demo|product|app|page|screen/i.test(promptLower);
  const hasFeatures = /feature|function|drag|drop|toggle|dark|mode|sync|login|dashboard/i.test(promptLower);
  const hasOutro = /outro|end|call|action|try|download|free|today/i.test(promptLower);

  let remainingDuration = duration;
  const minSceneDuration = 3;
  const maxSceneDuration = 8;

  // Intro scene
  if (hasIntro || scenes.length === 0) {
    const d = Math.min(maxSceneDuration, Math.max(minSceneDuration, Math.floor(remainingDuration * 0.15)));
    scenes.push({
      id: 'intro',
      duration: d,
      shotCard: selectShotCard('intro', rng),
      text: 'Welcome'
    });
    remainingDuration -= d;
  }

  // Hero scene
  if (hasHero || scenes.length === 0) {
    const d = Math.min(maxSceneDuration, Math.max(minSceneDuration, Math.floor(remainingDuration * 0.35)));
    scenes.push({
      id: 'hero',
      duration: d,
      shotCard: selectShotCard('hero', rng),
      text: 'Main Demo'
    });
    remainingDuration -= d;
  }

  // Feature scenes (split remaining time)
  if (hasFeatures) {
    const featureKeywords = ['drag', 'drop', 'toggle', 'dark mode', 'sync', 'login', 'dashboard', 'organize'];
    const detected = featureKeywords.filter(k => promptLower.includes(k));
    const numFeatures = Math.max(1, Math.min(3, detected.length || 2));

    for (let i = 0; i < numFeatures && remainingDuration > minSceneDuration * 2; i++) {
      const d = Math.min(maxSceneDuration, Math.max(minSceneDuration, Math.floor(remainingDuration / (numFeatures - i + 1))));
      const keyword = detected[i] || `feature${i + 1}`;
      scenes.push({
        id: `feature${i + 1}`,
        duration: d,
        shotCard: selectShotCard('feature', rng),
        text: keyword.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase())
      });
      remainingDuration -= d;
    }
  }

  // Outro scene
  if (hasOutro || remainingDuration > minSceneDuration) {
    const d = Math.max(minSceneDuration, remainingDuration);
    scenes.push({
      id: 'outro',
      duration: d,
      shotCard: selectShotCard('outro', rng),
      text: 'Get Started'
    });
    remainingDuration -= d;
  }

  // Adjust last scene to match total duration exactly
  const totalScenesDuration = scenes.reduce((sum, s) => sum + s.duration, 0);
  const diff = duration - totalScenesDuration;
  if (scenes.length > 0) {
    scenes[scenes.length - 1].duration += diff;
  }

  return scenes;
}

// Generate beatmap from BPM and duration
function generateBeatmap(bpm, duration) {
  const interval = 60 / bpm;
  const beats = [];
  let time = 0;
  while (time <= duration) {
    beats.push(Math.round(time * 1000) / 1000); // round to 3 decimal places
    time += interval;
  }
  return beats;
}

// Determine audio intent from prompt
function determineAudio(prompt) {
  const promptLower = prompt.toLowerCase();
  let bgm = 'energetic-electronic';
  const sfx = [];

  if (/whoosh|swipe|slide|transition/i.test(promptLower)) sfx.push('whoosh');
  if (/click|tap|press|button/i.test(promptLower)) sfx.push('click');
  if (/pop|notification|alert|ding/i.test(promptLower)) sfx.push('pop');
  if (/riser|build|tension|drop/i.test(promptLower)) sfx.push('riser');
  if (/calm|peaceful|ambient/i.test(promptLower)) bgm = 'ambient-calm';
  if (/corporate|business|professional/i.test(promptLower)) bgm = 'corporate-upbeat';
  if (/cinematic|epic|movie|film/i.test(promptLower)) bgm = 'cinematic-epic';

  // Default SFX if none specified
  if (sfx.length === 0) {
    sfx.push('whoosh', 'click', 'pop');
  }

  return { bgm, sfx: [...new Set(sfx)] }; // deduplicate
}

// Main export function
export async function generateScript(prompt) {
  const seed = hashString(prompt);
  const rng = mulberry32(seed);

  const duration = extractDuration(prompt);
  const bpm = determineBPM(prompt, rng);
  const scenes = generateScenes(prompt, duration, rng);
  const beatmap = generateBeatmap(bpm, duration);
  const audio = determineAudio(prompt);

  const script = {
    duration,
    bpm,
    beatmap,
    scenes,
    audio
  };

  // Write outputs
  const workflowDir = join(process.cwd(), 'workflow');
  await mkdir(workflowDir, { recursive: true });

  await writeFile(join(workflowDir, 'script.json'), JSON.stringify(script, null, 2));

  // Storyboard: simplified version for reference
  const storyboard = {
    duration,
    bpm,
    scenes: scenes.map((s, idx) => {
      const startTime = scenes.slice(0, idx).reduce((sum, sc) => sum + sc.duration, 0);
      const startBeatIdx = beatmap.findIndex(b => b >= startTime);
      return {
        id: s.id,
        duration: s.duration,
        shotCard: s.shotCard,
        text: s.text,
        startBeat: startBeatIdx !== -1 ? startBeatIdx : 0
      };
    })
  };
  await writeFile(join(workflowDir, 'storyboard.json'), JSON.stringify(storyboard, null, 2));

  await writeFile(join(workflowDir, 'beatmap.json'), JSON.stringify(beatmap, null, 2));

  return script;
}

// CLI entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  const prompt = process.argv[2] || "15s app demo, energetic, show login and dashboard";
  const script = await generateScript(prompt);
  console.log(JSON.stringify(script, null, 2));
}