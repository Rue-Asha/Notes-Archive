import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { request as http } from '@playwright/test';
import { removeStaleDb, startServer, waitForHealthy, workerDb } from '../scripts/e2e-server.ts';
import { expect, test } from './fixtures.ts';
import { DATA_BEFORE_BOOT } from './global-setup.ts';
import { counts, open, reset, seed } from './helpers.ts';

// an OS-assigned port, so the stand-in worker can't land in any repo's PORT range
const freePort = (): Promise<number> =>
	new Promise((done) => {
		const probe = createServer().listen(0, () => {
			const { port } = probe.address() as { port: number };
			probe.close(() => done(port));
		});
	});

test('Scenario: App is hydrated before tests interact', async ({ page }) => {
	await open(page, '/');

	expect(await page.locator('html[data-hydrated]').count()).toBe(1);
});

test('Scenario: Each worker gets its own server and database', async ({ request, server, baseURL }, info) => {
	await reset(request);
	await seed(request, { notes: [{ title: 'Worker Check' }] });

	expect(server.port).toBe(Number(process.env.PORT ?? 4173) + info.workerIndex);
	expect(server.db).toBe(resolve(`.e2e/${server.port}.db`));
	expect(baseURL).toBe(`http://localhost:${server.port}`);
	expect(readFileSync(server.db).length).toBeGreaterThan(0);
	expect(existsSync('data') ? readdirSync('data').sort() : [], 'nothing written under data/').toEqual(JSON.parse(readFileSync(DATA_BEFORE_BOOT, 'utf8')));
	expect((await counts(request)).notes).toBe(1);
});

// The other worker is started here the way the fixture starts every worker's server, so the test does not depend on
// which worker Playwright schedules it next to.
test("Scenario: A reset only empties its own worker's database", async ({ request }) => {
	await reset(request);
	await seed(request, { notes: [{ title: 'Mine' }] });
	const port = await freePort();
	const db = resolve(workerDb('.e2e', port));
	removeStaleDb(db);
	const { proc, output } = startServer(port, db, process.env.E2E_APP_DIR);
	try {
		await waitForHealthy(`http://localhost:${port}/healthz`, {
			timeoutMs: 30_000,
			intervalMs: 100,
			output,
			exited: () => proc.exitCode !== null || proc.signalCode !== null,
			ready: () => output().includes('Listening on')
		});
		const other = await http.newContext({ baseURL: `http://localhost:${port}`, extraHTTPHeaders: { 'x-forwarded-proto': 'http' } });
		await seed(other, { notes: [{ title: 'Theirs' }, { title: 'Theirs too' }] });

		await reset(other);

		expect((await counts(other)).notes, 'the other worker is empty').toBe(0);
		expect((await counts(request)).notes, 'this worker still has its note').toBe(1);
		await other.dispose();
	} finally {
		proc.kill();
		removeStaleDb(db);
	}
});
