import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const installed = (name: string): { version: string; peerDependencies?: Record<string, string> } =>
	JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8'));

it('Scenario: Component packages move in lockstep with vitest', () => {
	const { version } = installed('vitest');
	expect(installed('@vitest/browser-playwright').version).toBe(version);
	expect(installed('@vitest/coverage-v8').version).toBe(version);
	const peer = installed('vitest-browser-svelte').peerDependencies?.vitest;
	expect(peer).toBeDefined();
	expect(peer!.split('||').map((r) => r.trim())).toContain(`^${version.split('.')[0]}.0.0`);

	const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages;
	expect(lock['node_modules/vitest'].version).toBe(version);
	expect(lock['node_modules/@vitest/browser-playwright'].version).toBe(version);
});
