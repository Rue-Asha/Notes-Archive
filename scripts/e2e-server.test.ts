import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { assertPortFree, removeStaleDb, serverEnv, spawnOptions, waitForHealthy, workerDb, workerPort } from './e2e-server.ts';

let dir: string;
let http: Server | undefined;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'e2e-server-'));
});

afterEach(() => {
	http?.close();
	http = undefined;
	rmSync(dir, { recursive: true, force: true });
});

function listen(status: () => number): Promise<number> {
	return new Promise((done) => {
		http = createServer((_, res) => res.writeHead(status()).end('ok')).listen(0, () => done((http!.address() as { port: number }).port));
	});
}

test('Scenario: A replacement worker starts on its own port', () => {
	const port = workerPort(4173, 3);
	const env = serverEnv(port, workerDb('.e2e', port));

	expect(port).toBe(4176);
	expect(env.PORT).toBe('4176');
	expect(env.DATABASE_PATH).toBe(resolve('.e2e/4176.db'));
});

test('Scenario: A stale worker database is removed', () => {
	const db = workerDb(join(dir, '.e2e'), 5221);
	mkdirSync(join(dir, '.e2e'));
	for (const suffix of ['', '-wal', '-shm']) writeFileSync(db + suffix, 'old');
	writeFileSync(workerDb(join(dir, '.e2e'), 5222), 'other worker');

	removeStaleDb(db);

	for (const suffix of ['', '-wal', '-shm']) expect(existsSync(db + suffix), suffix).toBe(false);
	expect(existsSync(workerDb(join(dir, '.e2e'), 5222))).toBe(true);

	const fresh = workerDb(join(dir, 'fresh', '.e2e'), 5221);
	removeStaleDb(fresh);
	expect(existsSync(join(dir, 'fresh', '.e2e')), 'a missing .e2e/ is created').toBe(true);
});

test("Scenario: Tests wait until the worker's server answers", async () => {
	let answers = 0;
	const port = await listen(() => (++answers < 3 ? 503 : 200));

	await waitForHealthy(`http://127.0.0.1:${port}/healthz`, { timeoutMs: 5000, intervalMs: 10, output: () => '' });

	expect(answers).toBe(3);

	http!.close();
	await expect(
		waitForHealthy(`http://127.0.0.1:${port}/healthz`, { timeoutMs: 200, intervalMs: 10, output: () => 'Error: no such table' })
	).rejects.toThrow(/did not answer.*no such table/s);
});

test('Scenario: A taken port is refused', async () => {
	const port = await listen(() => 200);

	await expect(assertPortFree(port)).rejects.toThrow(new RegExp(`port ${port} is already taken`));
	// the answer comes from a foreign server: our own child never printed its listening line
	await expect(
		waitForHealthy(`http://127.0.0.1:${port}/healthz`, { timeoutMs: 200, intervalMs: 10, output: () => 'Error: EADDRINUSE', ready: () => false })
	).rejects.toThrow(/did not answer.*EADDRINUSE/s);

	await new Promise<void>((done) => http!.close(() => done()));
	await expect(assertPortFree(port)).resolves.toBeUndefined();
});

test('Scenario: The worker server gets the test environment', () => {
	const db = workerDb('.e2e', 5220);

	expect(serverEnv(5220, db)).toEqual({
		PORT: '5220',
		DATABASE_PATH: resolve('.e2e/5220.db'),
		NOTES_ARCHIVE_TEST: '1',
		PROTOCOL_HEADER: 'x-forwarded-proto',
		BODY_SIZE_LIMIT: '17M',
		MOCKUP_PHOTOS_DIR: resolve('fixtures/mockups')
	});
	expect(spawnOptions(5220, db, '/srv/unpacked').cwd).toBe('/srv/unpacked');
	expect(spawnOptions(5220, db, undefined).cwd).toBeUndefined();
	expect(spawnOptions(5220, db, undefined).env).toMatchObject(serverEnv(5220, db));
});
