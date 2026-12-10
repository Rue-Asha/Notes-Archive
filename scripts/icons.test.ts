import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

type Manifest = {
	name: string;
	short_name: string;
	theme_color: string;
	background_color: string;
	icons: { src: string; sizes: string; purpose?: string }[];
};

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ICO = Buffer.from([0x00, 0x00, 0x01, 0x00]);
const FILES: [string, (bytes: Buffer) => boolean][] = [
	['favicon.svg', (bytes) => bytes.toString('utf8').includes('<svg')],
	['favicon.ico', (bytes) => bytes.subarray(0, 4).equals(ICO)],
	['apple-touch-icon.png', (bytes) => bytes.subarray(0, 8).equals(PNG)],
	['icon-192.png', (bytes) => bytes.subarray(0, 8).equals(PNG)],
	['icon-512.png', (bytes) => bytes.subarray(0, 8).equals(PNG)],
	['icon-maskable-512.png', (bytes) => bytes.subarray(0, 8).equals(PNG)]
];

const manifest = (): Manifest => JSON.parse(readFileSync('static/manifest.webmanifest', 'utf8'));

const attributes = (tag: string): Record<string, string> => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]));

it('Scenario: Icon files are served', () => {
	for (const [file, isImage] of FILES) {
		expect(existsSync(join('static', file)), file).toBe(true);
		expect(isImage(readFileSync(join('static', file))), `${file} is the image it is named after`).toBe(true);
	}
	expect(manifest().name).toBeTruthy();
});

it('Scenario: Manifest references existing icons', () => {
	const m = manifest();
	for (const key of ['name', 'short_name', 'theme_color', 'background_color'] as const) expect(m[key], key).toBeTruthy();
	expect([m.name, m.short_name]).toEqual(['Notes Archive', 'Notes Archive']);
	const has = (sizes: string, maskable: boolean) => m.icons.some((icon) => icon.sizes === sizes && (icon.purpose === 'maskable') === maskable);
	expect(has('192x192', false)).toBe(true);
	expect(has('512x512', false)).toBe(true);
	expect(has('512x512', true)).toBe(true);
	for (const icon of m.icons) expect(existsSync(join('static', icon.src)), icon.src).toBe(true);
});

it('Scenario: Head carries the icon links', () => {
	const head = readFileSync('src/app.html', 'utf8').match(/<head>([\s\S]*?)<\/head>/)![1];
	const links = [...head.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attributes(tag));
	expect(links).toEqual(
		expect.arrayContaining([
			expect.objectContaining({ rel: 'icon', href: '/favicon.svg' }),
			expect.objectContaining({ rel: 'icon', href: '/favicon.ico', sizes: '32x32' }),
			expect.objectContaining({ rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }),
			expect.objectContaining({ rel: 'manifest', href: '/manifest.webmanifest' })
		])
	);
	expect(head.match(/<meta\b[^>]*name="theme-color"/g)).toHaveLength(1);
});
