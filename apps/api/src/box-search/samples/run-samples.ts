import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BoxSearchResult } from '@mixbox/contracts';
import { config } from 'dotenv';
import { parseIntent, toSearchResult } from '../box-intent';
import { GeminiBoxIntentModel } from '../gemini-box-intent.model';
import { stripPersonalDetails } from '../personal-details';
import { type Expected, SAMPLES } from './samples';

/**
 * Run from the repo root (all samples, or only the ids given):
 *   SWC_NODE_PROJECT=apps/api/tsconfig.app.json node -r @swc-node/register apps/api/src/box-search/samples/run-samples.ts [S1 S2 ...]
 *
 * The manual quality check (AC10, T12):
 * every sample through the same steps as BoxSearchService (personal details
 * removed, the model, the server's validation), against the real model.
 * Not in CI: it needs the key and spends the free quota (one call per
 * sample, 5 s apart to stay under the per-minute limit). Prints no key and
 * no raw model text — only the validated result.
 */
config({ quiet: true });
const PAUSE_MS = 5_000;

const seed = JSON.parse(
  readFileSync(join(__dirname, '../../boxes/seed/boxes.seed.json'), 'utf8'),
) as {
  boxes: {
    urlName: string;
    title: string;
    description: string;
    imagePath: string;
    fixedParticipants: number | null;
  }[];
};

function verdict(result: BoxSearchResult, expected: Expected): boolean {
  if (expected.kind === 'any-valid') {
    return (
      result.kind !== 'picks' ||
      result.picks.every((p) => !(expected.notBoxes ?? []).includes(p.urlName))
    );
  }
  if (expected.kind !== 'picks') return result.kind === expected.kind;
  if (result.kind !== 'picks') return false;
  const counts = [expected.participants ?? []].flat();
  const countOk =
    counts.length === 0 || counts.includes(result.picks[0].participants);
  return expected.boxes.includes(result.picks[0].urlName) && countOk;
}

const describe = (result: BoxSearchResult) =>
  result.kind === 'picks'
    ? `${result.picks.map((p) => `${p.urlName}·${p.participants}`).join(', ')}${result.participantsGuessed ? ' (guessed)' : ''}`
    : result.kind;

async function main() {
  const key = process.env['GEMINI_API_KEY'];
  if (!key) throw new Error('GEMINI_API_KEY is not set in .env');
  const modelName = process.env['GEMINI_MODEL'] ?? 'gemini-3.5-flash-lite';
  const model = GeminiBoxIntentModel.create(key, modelName);
  const boxes = seed.boxes.map(
    ({ urlName, title, description, fixedParticipants }) => ({
      urlName,
      title,
      description,
      fixedParticipants,
    }),
  );
  const only = process.argv.slice(2);
  const samples = only.length
    ? SAMPLES.filter((s) => only.includes(s.id))
    : SAMPLES;
  console.log(`${modelName}: ${samples.length} samples\n`);

  let right = 0;
  let invalid = 0;
  for (const [index, sample] of samples.entries()) {
    if (index > 0) await new Promise((r) => setTimeout(r, PAUSE_MS));
    const started = Date.now();
    let line: string;
    try {
      const raw = await model.intent(stripPersonalDetails(sample.text), boxes);
      const result = toSearchResult(parseIntent(raw), seed.boxes);
      const ok = verdict(result, sample.expected);
      if (ok) right += 1;
      line = `${ok ? 'ok  ' : 'MISS'} ${describe(result)}`;
    } catch (error) {
      invalid += 1;
      line = `FAIL ${error instanceof Error ? error.constructor.name : 'error'}${
        (error as { status?: number }).status
          ? ` ${(error as { status?: number }).status}`
          : ''
      }`;
    }
    console.log(`${sample.id.padEnd(4)} ${line}  (${Date.now() - started} ms)`);
  }
  console.log(
    `\n${right}/${samples.length} right; ${invalid} unavailable (invalid answers or errors, all shown to the shopper as the quick pick)`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
