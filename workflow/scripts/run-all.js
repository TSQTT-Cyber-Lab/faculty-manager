// Orchestrates all 5 stages sequentially with error handling
import { stage1 } from './01-generate-script.js';
import { stage2 } from './02-fetch-assets.js';
import { stage3 } from './03-build-compositions.js';
import { stage4 } from './04-render-validate.js';
import { stage5 } from './05-deliver.js';

async function main() {
  const prompt = await Bun.file('prompt.txt').text();
  const script = await stage1(prompt);
  const assets = await stage2(script);
  await stage3(script, assets);
  await stage4();
  await stage5();
}

main().catch(e => { console.error(e); process.exit(1); });