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

const PICKER = 'Rue-Asha/ci/.github/workflows/picker.yml@071527fc630cd6f69523faecc875153526222a04 # v1.4.0';
const FALLBACK = "needs.pick.outputs.runner || '\"ubuntu-24.04\"'";

test('Scenario: The check is named checks / build-and-test', () => {
	const ci = read('ci.yml');
	expect(ci).toMatch(/^name: ci$/m);
	expect(ci).toMatch(/^ {2}checks:\n(?: {4}.*\n)*? {4}uses: \.\/\.github\/workflows\/gate\.yml$/m);
	expect(ci).not.toMatch(/^ {2}ci:/m);
	expect(ci.slice(ci.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm)).toEqual(['  pick:', '  checks:', '  security-baseline:']);
	expect(ci).toMatch(
		/^ {2}security-baseline:\n {4}uses: Rue-Asha\/ci\/\.github\/workflows\/security-baseline\.yml@071527fc630cd6f69523faecc875153526222a04 # v1\.4\.0$/m
	);
	const g = gate();
	const jobs = g.slice(g.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm);
	expect(jobs).toEqual(['  build-and-test:']);
	expect(g).toMatch(/^ {4}name: build-and-test$/m);
});

const job = (text: string, name: string) =>
	text.match(new RegExp(`^ {2}${name}:\\n(?:(?: {4}.*)?\\n)*`, 'm'))?.[0] ?? '';

test('Scenario: Check jobs wait for the pick', () => {
	const ci = read('ci.yml');
	const pick = job(ci, 'pick');
	expect(pick.match(/^ {4}permissions:\n((?: {6}\S.*\n?)*)/m)?.[1].trim().split('\n').map((l) => l.trim()).sort()).toEqual(['actions: read', 'contents: read']);
	expect(pick).toContain(`uses: ${PICKER}`);
	expect(pick).toMatch(/^ {6}app_id: \$\{\{ secrets\.RUNNER_PICKER_APP_ID \}\}$/m);
	expect(pick).toMatch(/^ {6}app_private_key: \$\{\{ secrets\.RUNNER_PICKER_APP_KEY \}\}$/m);

	const checks = job(ci, 'checks');
	expect(checks).toMatch(/^ {4}needs: pick$/m);
	expect(checks).toMatch(/^ {4}if: \$\{\{ !cancelled\(\) \}\}$/m);
	expect(checks).toContain(`runner: \${{ ${FALLBACK} }}`);

	const baseline = job(ci, 'security-baseline');
	expect(baseline).not.toMatch(/needs:|runner:|if:/);

	const n = read('nightly.yml');
	expect(job(n, 'pick')).toContain(`uses: ${PICKER}`);
	expect(job(n, 'pick')).toMatch(/^ {6}app_private_key: \$\{\{ secrets\.RUNNER_PICKER_APP_KEY \}\}$/m);
	const e2e = job(n, 'nightly-e2e');
	expect(e2e).toMatch(/^ {4}needs: pick$/m);
	expect(e2e).toMatch(/^ {4}if: \$\{\{ !cancelled\(\) \}\}$/m);
	expect(e2e).toContain(`runs-on: \${{ fromJSON(${FALLBACK}) }}`);

	const r = read('release.yml');
	expect(r).not.toMatch(/^ {2}pick:|needs\.pick/m);
	expect(gate()).toContain('runs-on: ${{ fromJSON(inputs.runner) }}');
});

test('Scenario: A pick job that fails still runs the checks', () => {
	// the fallback keeps a failed or lost pick (no output) on ubuntu-24.04, and !cancelled() keeps the job from skipping
	const ci = read('ci.yml');
	const checks = job(ci, 'checks');
	expect(checks).toMatch(/if: \$\{\{ !cancelled\(\) \}\}/);
	expect(checks).not.toMatch(/needs\.pick\.result|success\(\)/);
	expect(checks).toMatch(/runner: \$\{\{ needs\.pick\.outputs\.runner \|\| '"ubuntu-24\.04"' \}\}/);
	expect(ci).not.toMatch(/homelab-check/);
	const n = job(read('nightly.yml'), 'nightly-e2e');
	expect(n).toMatch(/if: \$\{\{ !cancelled\(\) \}\}/);
	expect(n).toMatch(/fromJSON\(needs\.pick\.outputs\.runner \|\| '"ubuntu-24\.04"'\)/);
	expect(n).not.toMatch(/homelab-check/);
});

// the publish job takes release-tarball from its own run: a download step for it that names no other run
const downloadsOwnTarball = (release: string) => {
	const step = job(release, 'publish').match(
		/^ {6}- uses: actions\/download-artifact@[0-9a-f]{40} # v\d+[^\n]*\n {8}with:\n(?: {10}.*\n)*?(?! {10})/m
	)?.[0];
	return step !== undefined && /^ {10}name: release-tarball$/m.test(step) && !/run-id:/.test(step);
};

test('Scenario: Release builds its own tarball', () => {
	const r = read('release.yml');
	expect(r).not.toMatch(/gh run list|--workflow ci\.yml|run-id:|actions: read/);

	const check = job(r, 'check-tag');
	expect(check).toMatch(/runs-on: ubuntu-24\.04/);
	expect(check).toMatch(/git fetch --no-tags origin main/);
	expect(check).toMatch(/scripts\/release\/check-tag\.sh "\$GITHUB_REF_NAME" "\$GITHUB_SHA"/);

	const build = job(r, 'build');
	expect(build).toMatch(/needs: check-tag\n/);
	expect(build).toMatch(/runs-on: ubuntu-24\.04/);
	expect(build).toMatch(/run: npm ci/);
	expect(build).toMatch(/run: npm run package/);
	expect(build).toMatch(/sha256sum -c/);
	expect(build).not.toMatch(/^\s*cache:/m);
	expect(build).toMatch(/actions\/upload-artifact@[\s\S]*name: release-tarball/);

	const smoke = job(r, 'smoke');
	expect(smoke).toMatch(/needs: build\n/);
	expect(smoke).toMatch(/runs-on: ubuntu-24\.04/);
	expect(smoke).toMatch(/name: release-tarball/);
	expect(smoke).toMatch(/sha256sum -c/);
	expect(smoke).toMatch(/scripts\/release\/smoke\.sh /);

	const publish = job(r, 'publish');
	expect(publish).toMatch(/needs: \[build, smoke\]/);
	expect(downloadsOwnTarball(r)).toBe(true);
	expect(publish).not.toMatch(/github-token:/);
	const checksum = publish.indexOf('sha256sum -c');
	expect(checksum).toBeGreaterThan(-1);
	expect(publish.indexOf('attest-build-provenance')).toBeGreaterThan(checksum);
	expect(publish).toMatch(/gh release create .* --verify-tag/);

	const bump = job(r, 'bump');
	expect(bump).toMatch(/needs: publish\n/);
	expect(bump).toMatch(/uses: Rue-Asha\/ci\/\.github\/workflows\/bump-pin\.yml@/);
});

test('Scenario: Release jobs run on GitHub-hosted only', () => {
	const r = read('release.yml');
	expect(r).not.toMatch(/needs\.pick|homelab-check|self-hosted/);
	const jobs = r.slice(r.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm);
	expect(jobs).toEqual(['  check-tag:', '  build:', '  smoke:', '  publish:', '  bump:']);
	for (const name of ['check-tag', 'build', 'smoke', 'publish'])
		expect(job(r, name), name).toMatch(/^ {4}runs-on: ubuntu-24\.04$/m);
	expect(job(r, 'bump')).not.toMatch(/runs-on:/);
});

test('Scenario: A release that downloads from another run fails the guard', () => {
	const release = read('release.yml');
	const download = 'name: release-tarball\n          path: dist\n';
	const at = release.lastIndexOf(download);
	const otherRun = release.slice(0, at) + `${download}          run-id: 1\n` + release.slice(at + download.length);
	expect(otherRun).not.toBe(release);
	expect(otherRun).toMatch(/run-id: 1/);
	expect(downloadsOwnTarball(otherRun)).toBe(false);
	expect(downloadsOwnTarball(release.replace(/(publish:[\s\S]*?name: )release-tarball/, '$1other'))).toBe(false);
	expect(downloadsOwnTarball(release.replace(/(publish:[\s\S]*?)actions\/download-artifact@/, '$1actions/cache@'))).toBe(false);
});

test('Scenario: CI triggers on pull requests only', () => {
	const ci = read('ci.yml');
	expect(ci).toMatch(/^on:\n {2}pull_request:\n {4}branches: \[main\]\n(?!\s+push:)/m);
	expect(ci.slice(0, ci.indexOf('\npermissions:'))).not.toMatch(/^\s+push:/m);
	expect(ci).toMatch(/^concurrency:\n {2}group: ci-\$\{\{ github\.event\.pull_request\.number \}\}\n {2}cancel-in-progress: true$/m);
	expect(ci).not.toMatch(/github\.event_name|github\.sha/);
});

test('Scenario: The gate uploads no release tarball', () => {
	const g = gate();
	expect(g).toMatch(/run: npm run package/);
	expect(g).toMatch(/sha256sum -c/);
	expect(g).toMatch(/E2E_APP_DIR/);
	expect(g).not.toMatch(/release-tarball/);
	expect(uploadStep(g).filter((s) => !s.includes('playwright-report/'))).toEqual([]);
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
	expect(doc).toMatch(/check-tag[\s\S]*build[\s\S]*smoke[\s\S]*publish[\s\S]*bump/);
	expect(doc).not.toMatch(/push run|expir/i);
	expect(readFileSync('README.md', 'utf8')).not.toMatch(/push run|retention/i);
});

const e2eStep = (text: string) => text.match(/^ {6}- (?:name: [^\n]*\n {8})?run: [^\n]*test:e2e[^\n]*$|^ {10}[^\n]*test:e2e[^\n]*$/m)?.[0] ?? '';

test('Scenario: PR runs skip nightly tests', () => {
	const step = e2eStep(gate());
	expect(step).toMatch(/--grep-invert @nightly/);
	expect(step.replace('--grep-invert @nightly', '')).not.toMatch(/--grep/);
	expect(gate().match(/--grep/g)).toHaveLength(1);
});

test('Scenario: Nightly runs every e2e test', () => {
	const n = read('nightly.yml');
	expect(n).toMatch(/^ {2}schedule:\n {4}- cron: "17 3 \* \* \*"$/m);
	expect(n).toMatch(/^ {2}workflow_dispatch:/m);
	expect(n.slice(n.indexOf('\njobs:')).match(/^ {2}[\w-]+:$/gm)).toEqual(['  pick:', '  nightly-e2e:']);
	expect(n).toMatch(/^ {4}needs: pick$/m);
	expect(n).toMatch(/^ {4}if: \$\{\{ !cancelled\(\) \}\}$/m);
	expect(n).toContain(`runs-on: \${{ fromJSON(${FALLBACK}) }}`);
	expect(n).not.toMatch(/homelab-check/);
	expect(e2eStep(n)).toMatch(/npm run test:e2e/);
	expect(n).not.toMatch(/--grep/);
});

test('Scenario: A red nightly opens nothing', () => {
	const n = read('nightly.yml');
	expect(n).toMatch(/^permissions:\n {2}contents: read\n/m);
	expect(n.match(/^ {2}\w[\w-]*: (read|write|none)$/gm)).toHaveLength(1);
	expect(n.match(/^\s+\w[\w-]*: (read|write|none)$/gm)).toEqual(['  contents: read', '      contents: read', '      actions: read']);
	expect(job(n, 'pick')).toMatch(/^ {4}permissions:\n {6}contents: read\n {6}actions: read$/m);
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

test('Scenario: The Node pin is exact and shared', () => {
	const pins = ['gate.yml', 'nightly.yml', 'release.yml'].flatMap((f) => {
		const text = read(f);
		const steps = text.match(/^ *- uses: actions\/setup-node@[^\n]*\n(?: {8,}.*\n?)*/gm) ?? [];
		expect(steps.length, f).toBeGreaterThan(0);
		return steps.map((step) => {
			expect(step, f).toMatch(/uses: actions\/setup-node@[0-9a-f]{40} # v\d/);
			const version = step.match(/^\s+node-version: (\S+)$/m)?.[1];
			expect(version, f).toMatch(/^22\.\d+\.\d+$/);
			return version;
		});
	});
	expect(new Set(pins)).toEqual(new Set(['22.24.0']));
	for (const f of ['gate.yml', 'nightly.yml']) {
		const text = read(f);
		expect(text, f).not.toMatch(/^\s+container:/m);
		expect(text, f).toMatch(/run: npx playwright install chromium$/m);
		expect(text, f).not.toMatch(/--with-deps/);
	}
});

test('Scenario: One grouped monthly actions entry', () => {
	const text = readFileSync('.github/dependabot.yml', 'utf8');
	expect(text).toMatch(/^version: 2$/m);
	expect(text.match(/package-ecosystem:/g)).toHaveLength(1);
	expect(text).toMatch(/^ {2}- package-ecosystem: github-actions$/m);
	expect(text).not.toMatch(/npm/);
	expect(text).toMatch(/^ {4}directory: \/$/m);
	expect(text).toMatch(/^ {6}interval: monthly$/m);
	expect(text).toMatch(/^ {4}groups:\n {6}\S+:\n {8}patterns:\n {10}- "\*"$/m);
});

test('Scenario: Every setup-node step disables the package-manager cache', () => {
	for (const f of files) {
		const steps = read(f).match(/uses: actions\/setup-node@[^\n]*\n(?:[ \t]+.*\n)*/g) ?? [];
		if (f === 'release.yml') expect(steps.length).toBeGreaterThan(0);
		for (const step of steps) expect(step, f).toMatch(/^\s+package-manager-cache: false$/m);
	}
});
