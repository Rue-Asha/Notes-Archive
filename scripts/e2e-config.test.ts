import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';

async function loadConfig(ci: boolean) {
	vi.resetModules();
	vi.stubEnv('CI', ci ? '1' : undefined);
	return (await import('../playwright.config.ts')).default;
}

afterEach(() => {
	vi.unstubAllEnvs();
});

test('Scenario: CI retries a failing e2e test once', async () => {
	const config = await loadConfig(true);

	expect(config.retries).toBe(1);
	expect(config.use?.trace).toBe('retain-on-failure');
});

test('Scenario: Local e2e runs do not retry', async () => {
	const config = await loadConfig(false);

	expect(config.retries).toBe(0);
});

test('Scenario: A test that passes on retry is flaky, not red', async () => {
	const { retries } = await loadConfig(true);
	const dir = mkdtempSync(join(tmpdir(), 'flaky-'));
	try {
		symlinkSync(resolve('node_modules'), join(dir, 'node_modules'));
		writeFileSync(join(dir, 'playwright.config.ts'), `export default { testDir: '.', retries: ${retries} };\n`);
		writeFileSync(
			join(dir, 'flaky.test.ts'),
			`import { expect, test } from '@playwright/test';\n` +
				`test('fails first', async ({}, testInfo) => { expect(testInfo.retry).toBeGreaterThan(0); });\n`
		);

		const run = spawnSync(resolve('node_modules/.bin/playwright'), ['test', '--reporter=json'], {
			cwd: dir,
			env: { ...process.env, CI: '1' },
			encoding: 'utf8'
		});

		expect(run.status, run.stderr).toBe(0);
		const report = JSON.parse(run.stdout);
		expect(report.suites[0].specs[0].tests[0].status).toBe('flaky');
		expect(report.stats.flaky).toBe(1);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}, 60_000);

test('Scenario: CI runs three workers, local runs two', async () => {
	expect((await loadConfig(true)).workers).toBe(3);
	expect((await loadConfig(false)).workers).toBe(2);
});

const e2eSources = () =>
	readdirSync('e2e')
		.filter((f) => f.endsWith('.ts'))
		.map((f) => [join('e2e', f), readFileSync(join('e2e', f), 'utf8')] as const);

test('Scenario: Every e2e file uses the worker fixture', async () => {
	const config = await loadConfig(false);

	expect(config.webServer).toBeUndefined();
	for (const [file, source] of e2eSources().filter(([f]) => f.endsWith('.test.ts')))
		expect(source, file).toMatch(/import \{[^}]*\btest\b[^}]*\} from '\.\/fixtures(\.ts)?'/);
	for (const [file, source] of e2eSources().filter(([f]) => f !== join('e2e', 'fixtures.ts')))
		expect(source, file).not.toMatch(/import \{[^}]*\btest\b[^}]*\} from '@playwright\/test'/);
});

// a fixed wait however it is spelled: Playwright's waitForTimeout, networkidle, setTimeout, or a sleep from node:timers/promises
const fixedWait = (source: string) =>
	/waitForTimeout|networkidle|(?<!test\.|testInfo\.|test\.info\(\)\.)\bsetTimeout\b|\btimers\/promises\b|\bscheduler\.wait\b|\bsleep\s*\(/.test(source);

test('Scenario: No fixed waits in e2e', () => {
	for (const [file, source] of e2eSources()) expect(fixedWait(source), file).toBe(false);
});

test('Scenario: A fixed wait in any spelling fails the guard', () => {
	const sleeps = `import { setTimeout as sleep } from 'node:timers/promises';\nawait sleep(300);\n`;
	// the old rule only matched a call written `setTimeout(`, so this import passed it
	expect(sleeps).not.toMatch(/(?<!test\.)\bsetTimeout\s*\(/);
	expect(fixedWait(sleeps)).toBe(true);
	expect(fixedWait(`import { scheduler } from 'node:timers/promises';`)).toBe(true);
	expect(fixedWait(`await new Promise((r) => setTimeout(r, 50));`)).toBe(true);
	expect(fixedWait(`await page.waitForTimeout(50);`)).toBe(true);
	expect(fixedWait(`test.setTimeout(60_000);\nawait expect(x).toBeVisible();`)).toBe(false);
	expect(fixedWait(`testInfo.setTimeout(60_000);`)).toBe(false);
	expect(fixedWait(`test.info().setTimeout(60_000);`)).toBe(false);
});

test('Scenario: No wall-clock timing in e2e', () => {
	for (const [file, source] of e2eSources()) {
		expect(source, file).not.toMatch(/Date\.now/);
		expect(source, file).not.toMatch(/performance\.now/);
	}
});

test('Scenario: Throw-away tests are gone', () => {
	for (const f of [
		'e2e/redesign-shots.test.ts',
		'e2e/smoke.test.ts',
		'e2e/test-routes.test.ts',
		'e2e/fingerprint.test.ts'
	])
		expect(existsSync(f), f).toBe(false);

	for (const f of [
		'src/routes/__mockups',
		'src/routes/__mockups/mockups-guard.test.ts',
		'src/routes/__mockups/redesign/redesign-guard.test.ts',
		'src/routes/__mockups/redesign/credits.test.ts'
	])
		expect(existsSync(f), f).toBe(true);
});

test('Scenario: Coverage recording survives a test that closes its page', () => {
	const dir = mkdtempSync(join(tmpdir(), 'cov-'));
	try {
		writeFileSync(join(dir, 'playwright.config.ts'), `export default { testDir: '.', workers: 1 };\n`);
		writeFileSync(
			join(dir, 'closes.test.ts'),
			`import { test } from ${JSON.stringify(resolve('e2e/fixtures.ts'))};\n` +
				`test('closes its page', async ({ page }) => { await page.goto('about:blank'); await page.close(); });\n`
		);

		const run = spawnSync(resolve('node_modules/.bin/playwright'), ['test', '--config', join(dir, 'playwright.config.ts')], {
			env: { ...process.env, E2E_COVERAGE: join(dir, 'cov'), PORT: String(Number(process.env.PORT ?? 4173) + 7) },
			encoding: 'utf8'
		});

		expect(run.status, run.stdout + run.stderr).toBe(0);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}, 60_000);
