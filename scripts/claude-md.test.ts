import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('Scenario: Harness is declared in AGENTS.md', () => {
	const md = readFileSync('AGENTS.md', 'utf8');
	const section = md.split(/^## /m).find((s) => s.startsWith('Harness'));

	expect(section).toBeDefined();
	for (const line of [
		'- proof: `npm run proof`',
		'- proof-full: `npm run proof:full`',
		'- run: `npm run dev` → http://localhost:5173',
		'- package: `npm run package`',
		'- ship: merge',
		'- release: tag'
	])
		expect(section).toContain(line);
});

test('Scenario: The harness paragraph describes the new suite', () => {
	const md = readFileSync('AGENTS.md', 'utf8');
	const section = md.split(/^## /m).find((s) => s.startsWith('Harness'));

	expect(section).toBeDefined();
	for (const term of [
		'@phone',
		'@both',
		'@smoke',
		'@nightly',
		'e2e/fixtures.ts',
		'PORT+workerIndex',
		'retries',
		'retain-on-failure',
		'`component` project',
		'npm run coverage',
		'npm run coverage:e2e'
	])
		expect(section, term).toContain(term);
	expect(section).not.toContain('workers: 1');
});
