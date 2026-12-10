import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';

type Listed = { title: string; file: string; project: string };

let listed: Listed[] = [];
let nightlyOnly: Listed[] = [];
let smokeOnly: Listed[] = [];

// each list spawns playwright, which is slow on a cold runner
const SPAWN_TIMEOUT = 120_000;

function list(...args: string[]): Listed[] {
	const out = execFileSync('node_modules/.bin/playwright', ['test', '--list', '--reporter=json', ...args], {
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024
	});
	const found: Listed[] = [];
	const walk = (suite: { suites?: unknown[]; specs?: { title: string; file: string; tests: { projectName: string }[] }[] }) => {
		for (const spec of suite.specs ?? [])
			for (const t of spec.tests) found.push({ title: spec.title, file: spec.file, project: t.projectName });
		for (const s of suite.suites ?? []) walk(s as typeof suite);
	};
	walk(JSON.parse(out));
	return found;
}

beforeAll(() => {
	listed = list();
	nightlyOnly = list('--grep', '@nightly');
	smokeOnly = list('--grep', '@smoke');
}, SPAWN_TIMEOUT);

const projectsOf = (file: string, title: string) =>
	listed
		.filter((t) => t.file === file && t.title === title)
		.map((t) => t.project)
		.sort();

// Static rules read test sources: each takes a file's text and returns the titles of the tests that break it. A test's
// body ends at the `});` on its own indentation, so a helper declared between two tests is not read as part of either.
function testsIn(source: string): { title: string; body: string }[] {
	const starts = [...source.matchAll(/^([ \t]*)test(?:\.\w+)?\(\s*(['"`])((?:\\.|(?!\2).)*)\2/gm)];
	return starts.map((m) => {
		const rest = source.slice(m.index);
		const end = rest.match(new RegExp(`\\n${m[1]}\\}\\)`))?.index ?? rest.length;
		return { title: m[3], body: rest.slice(0, end) };
	});
}

// the posture helpers in e2e/helpers.ts (and a file's own helpers that take the test info) read the project name
const phoneDependent = /\bisDesktop\(|\btreeScope\(|\bopenFolderMenu\(|\(page, info\b|\bisMobile\b|\bhasTouch\b|project\.name|projectName/;

function untaggedPhoneDependent(source: string): string[] {
	return testsIn(source)
		.filter((t) => phoneDependent.test(t.body) && !/@phone\b|@both\b/.test(t.title))
		.map((t) => t.title);
}

function phoneAndBoth(source: string): string[] {
	return testsIn(source)
		.filter((t) => /@phone\b/.test(t.title) && /@both\b/.test(t.title))
		.map((t) => t.title);
}

function projectSkips(source: string): string[] {
	return source
		.split('\n')
		.filter((line) => /\btest\.skip\(/.test(line) && /project\.name|projectName|\bisDesktop\(|\bisMobile\b|\bhasTouch\b/.test(line))
		.map((line) => line.trim());
}

function smokeAndNightly(source: string): string[] {
	return testsIn(source)
		.filter((t) => /@smoke\b/.test(t.title) && /@nightly\b/.test(t.title))
		.map((t) => t.title);
}

// a test that sets viewport sizes inside a loop over four or more sizes: a literal list (`[[w, h], …]` or `[w, …]`, on one
// line or several), a named list declared in the file (`const widths = [w, …]`) or a `.forEach`/`.map` over a literal.
// A list imported from another module cannot be counted, so a viewport loop over an imported name counts as a matrix.
function sizeMatrixWithoutNightly(source: string): string[] {
	const count = (list: string) => (/^\[\s*\[/.test(list) ? list.match(/\[\s*\d/g)!.length : (list.match(/\b\d{3,4}\b/g) ?? []).length);
	const imported = (name: string) => new RegExp(`import[^;]*\\b${name}\\b[^;]*from`).test(source);
	return testsIn(source)
		.filter((t) => !/@nightly\b/.test(t.title) && /setViewportSize/.test(t.body))
		.filter((t) => {
			const literal = t.body.match(/for \(const [^\n]*? of (\[[\s\S]*?\])(?: as const)?\) \{/)?.[1];
			if (literal) return count(literal) >= 4;
			const each = t.body.match(/(\[[^[\]]*(?:\[[^[\]]*\][^[\]]*)*\])(?: as const)?\.(?:forEach|map)\(/)?.[1];
			if (each) return count(each) >= 4;
			const name = t.body.match(/for \(const [^\n]*? of (\w+)\) \{/)?.[1] ?? t.body.match(/\b(\w+)\.(?:forEach|map)\(/)?.[1];
			if (!name) return false;
			const declared = source.match(new RegExp(`const ${name}\\s*(?::[^=\\n]+)?=\\s*(\\[[\\s\\S]*?\\])(?: as const)?;`))?.[1];
			return declared ? count(declared) >= 4 : imported(name);
		})
		.map((t) => t.title);
}

const e2eSources = () =>
	readdirSync('e2e')
		.filter((f) => f.endsWith('.test.ts'))
		.map((f) => ({ file: `e2e/${f}`, source: readFileSync(`e2e/${f}`, 'utf8') }));

describe('project routing', () => {
	test('Scenario: Untagged tests run on desktop only', () => {
		const untagged = listed.filter((t) => !/@phone\b|@both\b/.test(t.title));

		expect(untagged.length).toBeGreaterThan(0);
		for (const t of untagged) expect(projectsOf(t.file, t.title), `${t.file} ${t.title}`).toEqual(['desktop']);
	});

	test('Scenario: Phone tests run on the phone only', () => {
		const tagged = listed.filter((t) => /@phone\b/.test(t.title));

		expect(tagged.length).toBeGreaterThan(0);
		for (const t of tagged) expect(projectsOf(t.file, t.title), `${t.file} ${t.title}`).toEqual(['phone']);
	});

	test('Scenario: Tests tagged both run in both projects', () => {
		const both = listed.filter((t) => /@both\b/.test(t.title));

		expect(both.length).toBeGreaterThan(0);
		for (const t of both) expect(projectsOf(t.file, t.title), `${t.file} ${t.title}`).toEqual(['desktop', 'phone']);
	});
});

describe('tag guards', () => {
	test('Scenario: A phone-dependent test without a tag fails the guard', () => {
		const bad = `test('Scenario: Menu', async ({ page }, info) => {\n\tif (isDesktop(info)) await hover();\n});\n`;
		const good = bad.replace('Menu', 'Menu @both');
		const samples = {
			'Scenario: Name': `test('Scenario: Name', async ({ page }, info) => {\n\tconst t = info.project.name === 'phone';\n});\n`,
			'Scenario: Tree': `test('Scenario: Tree', async ({ page }, info) => {\n\tconst tree = await treeScope(page, info);\n});\n`,
			'Scenario: Folder menu': `test('Scenario: Folder menu', async ({ page }, info) => {\n\tawait openFolderMenu(page, info, 1, 'Reisen');\n});\n`,
			'Scenario: Touch': `test('Scenario: Touch', async ({ page, isMobile }) => {\n\tif (isMobile) await tap();\n});\n`,
			'Scenario: Has touch': `test('Scenario: Has touch', async ({ page, hasTouch }) => {\n\tif (hasTouch) await tap();\n});\n`,
			'Scenario: Own helper': `test('Scenario: Own helper', async ({ page }, info) => {\n\tawait openMenu(page, info, 'Zwei');\n});\n`
		};
		const helperBetween = `test('Scenario: Request', async ({ request }) => {\n\tawait request.get('/');\n});\n\nasync function open(page, info) {\n\tawait treeScope(page, info);\n}\n`;

		expect(untaggedPhoneDependent(bad)).toEqual(['Scenario: Menu']);
		expect(untaggedPhoneDependent(good)).toEqual([]);
		expect(untaggedPhoneDependent(helperBetween)).toEqual([]);
		for (const [title, source] of Object.entries(samples)) expect(untaggedPhoneDependent(source), title).toEqual([title]);
		for (const { file, source } of e2eSources()) expect(untaggedPhoneDependent(source), file).toEqual([]);
	});

	test('Scenario: A test tagged phone and both fails the guard', () => {
		const bad = `test('Scenario: Both @phone @both', async () => {});\ntest('Scenario: Fine @both', async () => {});\n`;

		expect(phoneAndBoth(bad)).toEqual(['Scenario: Both @phone @both']);
		for (const { file, source } of e2eSources()) expect(phoneAndBoth(source), file).toEqual([]);
	});

	test('Scenario: No test skips by project', () => {
		const bad =
			`test('Scenario: Sidebar', async ({ page }, info) => {\n\ttest.skip(info.project.name !== 'desktop', 'sidebar');\n});\n` +
			`test.beforeEach(({}, info) => {\n\ttest.skip(isDesktop(info), 'phone page');\n});\n`;
		const fine = `test('Scenario: Slow', async () => {\n\ttest.skip(!process.env.SLOW, 'opt-in');\n});\n`;

		expect(projectSkips(bad)).toEqual(["test.skip(info.project.name !== 'desktop', 'sidebar');", "test.skip(isDesktop(info), 'phone page');"]);
		expect(projectSkips(fine)).toEqual([]);
		for (const { file, source } of e2eSources()) expect(projectSkips(source), file).toEqual([]);
	});
});

describe('tiers', () => {
	test('Scenario: A test tagged smoke and nightly fails the guard', () => {
		const bad = `test('Scenario: Both @smoke @nightly', async () => {});\ntest('Scenario: Fine @nightly', async () => {});\n`;

		expect(smokeAndNightly(bad)).toEqual(['Scenario: Both @smoke @nightly']);
		for (const { file, source } of e2eSources()) expect(smokeAndNightly(source), file).toEqual([]);
	});

	test('Scenario: A size matrix without nightly fails the guard', () => {
		const bad = `test('Scenario: Widths', async ({ page }) => {\n\tfor (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 800]]) {\n\t\tawait page.setViewportSize({ width, height });\n\t}\n});\n`;
		const good = bad.replace('Widths', 'Widths @nightly');
		const two = bad.replace(', [768, 1024], [1280, 800]', '');
		const named = `const widths = [320, 390, 768, 1280];\ntest('Scenario: Named', async ({ page }) => {\n\tfor (const width of widths) {\n\t\tawait page.setViewportSize({ width, height: 800 });\n\t}\n});\n`;

		const multiline = `test('Scenario: Lines', async ({ page }) => {\n\tfor (const [width, height] of [\n\t\t[320, 640],\n\t\t[390, 844],\n\t\t[768, 1024],\n\t\t[1280, 800]\n\t]) {\n\t\tawait page.setViewportSize({ width, height });\n\t}\n});\n`;
		const namedLines = `const widths = [\n\t320,\n\t390,\n\t768,\n\t1280\n];\ntest('Scenario: Named lines', async ({ page }) => {\n\tfor (const width of widths) {\n\t\tawait page.setViewportSize({ width, height: 800 });\n\t}\n});\n`;
		const each = `test('Scenario: Each', async ({ page }) => {\n\t[320, 390, 768, 1280].forEach(async (w) => {\n\t\tawait page.setViewportSize({ width: w, height: 800 });\n\t});\n});\n`;
		const forEachOnly = `const widths = [320, 390, 768, 1280];\ntest('Scenario: For each', async ({ page }) => {\n\twidths.forEach(async (width) => {\n\t\tawait page.setViewportSize({ width, height: 800 });\n\t});\n});\n`;
		const imported = `import { WIDTHS } from './sizes.ts';\ntest('Scenario: Imported', async ({ page }) => {\n\tfor (const width of WIDTHS) {\n\t\tawait page.setViewportSize({ width, height: 800 });\n\t}\n});\n`;
		// the old single-line patterns saw none of these
		expect(multiline).not.toMatch(/for \(const [^\n]*? of (\[[^\n]*\])(?: as const)?\) \{/);
		expect(sizeMatrixWithoutNightly(multiline)).toEqual(['Scenario: Lines']);
		expect(sizeMatrixWithoutNightly(namedLines)).toEqual(['Scenario: Named lines']);
		expect(sizeMatrixWithoutNightly(each)).toEqual(['Scenario: Each']);
		expect(sizeMatrixWithoutNightly(forEachOnly)).toEqual(['Scenario: For each']);
		expect(sizeMatrixWithoutNightly(imported)).toEqual(['Scenario: Imported']);
		expect(sizeMatrixWithoutNightly(multiline.replace('Lines', 'Lines @nightly'))).toEqual([]);
		expect(sizeMatrixWithoutNightly(bad)).toEqual(['Scenario: Widths']);
		expect(sizeMatrixWithoutNightly(good)).toEqual([]);
		expect(sizeMatrixWithoutNightly(two)).toEqual([]);
		expect(sizeMatrixWithoutNightly(named)).toEqual(['Scenario: Named']);
		expect(sizeMatrixWithoutNightly(named.replace('Named', 'Named @nightly'))).toEqual([]);
		// a `.map` over some other list further down must not stretch back to an earlier bracket and count its numbers
		const unrelated = `test('Scenario: Unrelated', async ({ page }) => {\n\tconst [first] = await rows();\n\tawait page.setViewportSize({ width: 320, height: 640 });\n\tawait page.setViewportSize({ width: 1280, height: 800 });\n\tconst names = [...list.children].map((c) => c.id);\n});\n`;
		expect(sizeMatrixWithoutNightly(unrelated)).toEqual([]);
		for (const { file, source } of e2eSources()) expect(sizeMatrixWithoutNightly(source), file).toEqual([]);
		expect(nightlyOnly.some((t) => t.title === 'Scenario: No horizontal page scroll from 320 to 1920 @nightly')).toBe(true);
	});

	test('Scenario: Critical journeys are tagged smoke', () => {
		const smoke = smokeOnly.map((t) => `${t.file} ${t.title}`);
		const journey = testsIn(readFileSync('e2e/journey.test.ts', 'utf8')).map((t) => t.title);

		expect(journey.length).toBeGreaterThan(0);
		for (const title of journey) expect(smoke, title).toContain(`journey.test.ts ${title}`);
		expect(smoke.some((s) => s.startsWith('image-insert.test.ts Scenario: Paste an image into a note'))).toBe(true);
		expect(new Set(smokeOnly.map((t) => t.file))).toEqual(new Set(['journey.test.ts', 'image-insert.test.ts']));
	});
});
