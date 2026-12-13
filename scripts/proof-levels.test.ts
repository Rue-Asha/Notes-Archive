import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const scripts: Record<string, string> = JSON.parse(readFileSync('package.json', 'utf8')).scripts;

// follows `npm run <name> [-- args]` links so the Playwright call proof:full reaches is the one that gets read
function expand(name: string, extra = ''): string[] {
	const calls: string[] = [];
	for (const part of scripts[name].split('&&').map((p) => p.trim())) {
		const run = part.match(/^npm run (\S+)(?: -- (.*))?$/);
		if (run) calls.push(...expand(run[1], run[2] ?? ''));
		else calls.push(`${part} ${extra}`.trim());
	}
	return calls;
}

describe('proof levels', () => {
	it('Scenario: Local proof:full skips nightly tests like the PR gate', () => {
		const playwright = expand('proof:full').filter((c) => c.startsWith('playwright test'));
		expect(playwright).toHaveLength(1);
		expect(playwright[0]).toContain('--grep-invert @nightly');
		expect(readFileSync('.github/workflows/gate.yml', 'utf8')).toContain('--grep-invert @nightly');
	});

	it('Scenario: Nightly keeps running every tier', () => {
		const nightly = readFileSync('.github/workflows/nightly.yml', 'utf8');
		expect(nightly).toMatch(/playwright|test:e2e/);
		expect(nightly).not.toContain('--grep-invert');
	});

	it('Scenario: The web Harness declares proof-full-skip', () => {
		const harness = readFileSync('AGENTS.md', 'utf8').split(/^## /m).find((s) => s.startsWith('Harness'))!;
		const line = harness.match(/^- proof-full-skip: `([^`]+)`/m);
		expect(line).not.toBeNull();
		const globs = line![1].split(',').map((g) => g.trim());
		const re = (g: string) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
		for (const g of globs) {
			for (const path of ['src/lib/x.svelte', 'src/routes/+page.svelte', 'e2e/journey.test.ts', 'e2e/helpers.ts']) {
				expect(re(g).test(path), `${g} matches ${path}`).toBe(false);
			}
		}
		expect(globs.some((g) => re(g).test('src/lib/a.test.ts'))).toBe(true);
	});
});
