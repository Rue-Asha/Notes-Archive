import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const dir = '.github/workflows';
const files = readdirSync(dir).filter((f) => f.endsWith('.yml'));
const read = (f: string) => readFileSync(`${dir}/${f}`, 'utf8');

test('Scenario: Workflow actions are pinned to commit SHAs', () => {
	expect(files).toEqual(['ci.yml', 'gate.yml', 'nightly.yml', 'release.yml']);
	for (const f of files) {
		const text = read(f);
		const remote = text.match(/^\s*(?:- )?uses: (?!\.\/).+$/gm) ?? [];
		expect(remote.length).toBeGreaterThan(0);
		for (const line of remote) expect(line, `${f}: ${line}`).toMatch(/uses: \S+@[0-9a-f]{40} # v\d/);
		expect(text, f).not.toMatch(/^\s*cache:/m);
		expect(checkoutsWithCredentials(text), f).toEqual([]);
	}
});

// a step is its `- ` line plus the more indented lines under it; a step that uses actions/checkout (with or without a
// `name:` before the `uses:`) needs its own persist-credentials: false
function checkoutsWithCredentials(text: string): string[] {
	const lines = text.split('\n');
	const bad: string[] = [];
	lines.forEach((line, i) => {
		const m = line.match(/^( *)- /);
		if (!m) return;
		const step = [line];
		for (let j = i + 1; j < lines.length && lines[j].startsWith(`${m[1]}  `); j++) step.push(lines[j]);
		const checkout = step.find((l) => /^ *(?:- )?uses: actions\/checkout@/.test(l));
		if (checkout && !step.some((l) => /^\s+persist-credentials: false$/.test(l))) bad.push(checkout.trim());
	});
	return bad;
}

test('Scenario: A checkout that keeps credentials fails the guard', () => {
	const kept = '    steps:\n      - uses: actions/checkout@abc # v7\n      - uses: actions/setup-node@abc # v7\n        with:\n          persist-credentials: false\n';
	const second = '      - uses: actions/checkout@a # v7\n        with:\n          persist-credentials: false\n      - uses: actions/checkout@b # v7\n';
	const fine = '      - uses: actions/checkout@a # v7\n        with:\n          persist-credentials: false\n      - run: npm ci\n';
	expect(checkoutsWithCredentials(kept)).toHaveLength(1);
	expect(checkoutsWithCredentials(second)).toEqual(['- uses: actions/checkout@b # v7']);
	expect(checkoutsWithCredentials(fine)).toEqual([]);
	const named = '      - name: Checkout\n        uses: actions/checkout@a # v7\n      - run: npm ci\n';
	expect(checkoutsWithCredentials(named)).toEqual(['uses: actions/checkout@a # v7']);
	expect(checkoutsWithCredentials(named.replace('      - run', '        with:\n          persist-credentials: false\n      - run'))).toEqual([]);
});

const gate = () => read('gate.yml');
const uploadStep = (text: string) => text.match(/^ {6}- uses: actions\/upload-artifact@[^\n]*\n(?: {8,}.*\n?)*/gm) ?? [];

test('Scenario: The check is named checks / build-and-test', () => {
	const ci = read('ci.yml');
	expect(ci).toMatch(/^name: ci$/m);
	expect(ci).toMatch(/^ {2}checks:\n {4}uses: \.\/\.github\/workflows\/gate\.yml$/m);
	expect(ci).not.toMatch(/^ {2}ci:/m);
	expect(ci.slice(ci.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm)).toEqual(['  checks:', '  security-baseline:']);
	expect(ci).toMatch(
		/^ {2}security-baseline:\n {4}uses: Rue-Asha\/ci\/\.github\/workflows\/security-baseline\.yml@[0-9a-f]{40} # v\d/m
	);
	const g = gate();
	const jobs = g.slice(g.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm);
	expect(jobs).toEqual(['  build-and-test:']);
	expect(g).toMatch(/^ {4}name: build-and-test$/m);
});

test('Scenario: Release still finds the push run', () => {
	expect(read('ci.yml')).toMatch(/group: ci-/);
	const tarball = uploadStep(gate()).find((s) => s.includes('name: release-tarball'));
	expect(tarball).toBeDefined();
	expect(tarball).not.toMatch(/^\s*if:/m);
	const release = read('release.yml');
	expect(release).toMatch(/gh run list [^\n]*--workflow ci\.yml --event push\b/);
	expect(downloadsTarball(release)).toBe(true);
});

// the publish job downloads the release-tarball artifact of the run check-tag found
const downloadsTarball = (release: string) =>
	/^ {6}- uses: actions\/download-artifact@[0-9a-f]{40} # v\d+[^\n]*\n {8}with:\n(?: {10}.*\n)*? {10}name: release-tarball\n(?: {10}.*\n)*? {10}run-id: \$\{\{ needs\.check-tag\.outputs\.ci-run-id \}\}$/m.test(
		release.slice(release.indexOf('\n  publish:'))
	);

test('Scenario: A release that misses the push run fails the guard', () => {
	const release = read('release.yml');
	const anyEvent = release.replace(' --event push', '');
	expect(anyEvent).not.toMatch(/gh run list [^\n]*--workflow ci\.yml --event push\b/);
	// the old check only saw the artifact name anywhere in the file, e.g. in the check-tag script
	const noDownload = release.replace('name: release-tarball\n          path: dist', 'name: other\n          path: dist');
	expect(downloadsTarball(noDownload)).toBe(false);
	const otherRun = release.replace('run-id: ${{ needs.check-tag.outputs.ci-run-id }}', 'run-id: 1');
	expect(downloadsTarball(otherRun)).toBe(false);
});

test('Scenario: A failed run uploads the report and traces', () => {
	const g = gate();
	expect(g).toMatch(/npm run test:e2e -- --reporter=list,html/);
	const report = uploadStep(g).find((s) => s.includes('playwright-report/'));
	expect(report).toBeDefined();
	expect(report).toMatch(/if: failure\(\)/);
	expect(report).toMatch(/test-results\//);
	expect(report).toMatch(/uses: actions\/upload-artifact@[0-9a-f]{40} # v\d/);
	expect(g.indexOf(report!)).toBeGreaterThan(g.indexOf('test:e2e'));
});

test('Scenario: A green run uploads no report', () => {
	const g = gate();
	const withReport = uploadStep(g).filter((s) => /playwright-report|test-results/.test(s));
	expect(withReport).toHaveLength(1);
	expect(withReport[0]).toMatch(/^\s*if: failure\(\)$/m);
	expect(g.replace(withReport[0], '')).not.toMatch(/playwright-report\/|test-results\//);
});

test('Scenario: Runbook names the new check', () => {
	const doc = readFileSync('docs/release.md', 'utf8');
	expect(doc).toMatch(/"context": "checks \/ build-and-test"/);
	expect(doc.replace(/"context": "checks \/ build-and-test"/, '')).toMatch(/checks \/ build-and-test/);
	expect(doc).not.toContain('ci / ci');
});

const e2eStep = (text: string) => text.match(/^ {6}- (?:name: [^\n]*\n {8})?run: [^\n]*test:e2e[^\n]*$|^ {10}[^\n]*test:e2e[^\n]*$/m)?.[0] ?? '';

test('Scenario: PR and push runs skip nightly tests', () => {
	const step = e2eStep(gate());
	expect(step).toMatch(/--grep-invert @nightly/);
	expect(step.replace('--grep-invert @nightly', '')).not.toMatch(/--grep/);
	expect(gate().match(/--grep/g)).toHaveLength(1);
});

test('Scenario: Nightly runs every e2e test', () => {
	const n = read('nightly.yml');
	expect(n).toMatch(/^ {2}schedule:\n {4}- cron: "17 3 \* \* \*"$/m);
	expect(n).toMatch(/^ {2}workflow_dispatch:/m);
	expect(n.slice(n.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm)).toEqual(['  nightly-e2e:']);
	expect(n).toMatch(/^ {4}runs-on: \["self-hosted", ?"homelab-check"\]$/m);
	expect(e2eStep(n)).toMatch(/npm run test:e2e/);
	expect(n).not.toMatch(/--grep/);
});

test('Scenario: A red nightly opens nothing', () => {
	const n = read('nightly.yml');
	expect(n).toMatch(/^permissions:\n {2}contents: read\n/m);
	expect(n.match(/^\s+\w[\w-]*: (read|write|none)$/gm)).toHaveLength(1);
	expect(n).not.toMatch(/\bgh\b|create-pull-request|create-issue|issues:|pull-requests:/);
});

test('Scenario: CI e2e ports stay clear of the other repos', () => {
	// runner instances take 4173+index in one network namespace; the e2e workers take PORT + workerIndex, which grows past PORT + 2 when a worker is replaced
	for (const f of ['gate.yml', 'nightly.yml']) expect(read(f), f).toMatch(/^ {6}PORT: "4600"$/m);
});

test('Scenario: A failed nightly uploads the report and traces', () => {
	const n = read('nightly.yml');
	expect(n).toMatch(/npm run test:e2e -- --reporter=list,html/);
	const report = uploadStep(n).find((s) => s.includes('playwright-report/'));
	expect(report).toBeDefined();
	expect(report).toMatch(/if: failure\(\)/);
	expect(report).toMatch(/test-results\//);
	expect(report).toMatch(/uses: actions\/upload-artifact@[0-9a-f]{40} # v\d/);
	expect(n.indexOf(report!)).toBeGreaterThan(n.indexOf('test:e2e'));
});
