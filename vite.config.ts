import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { playwright } from '@vitest/browser-playwright';
import { configDefaults, defineConfig } from 'vitest/config';

const componentTests = 'src/**/*.component.test.ts';
// scripts/e2e-coverage.mjs builds a sourcemapped copy next to build/; the release build carries no maps
const measure = process.env.COVERAGE_BUILD === '1';

export default defineConfig({
	plugins: [sveltekit({ adapter: adapter({ out: measure ? '.coverage-build/build' : 'build' }) })],
	build: { sourcemap: measure },
	test: {
		coverage: {
			provider: 'v8',
			include: ['src/**/*.{ts,svelte}'],
			reporter: ['json', 'html'],
			reportsDirectory: 'coverage'
		},
		projects: [
			{
				extends: true,
				test: {
					name: 'unit',
					include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
					exclude: [...configDefaults.exclude, componentTests]
				}
			},
			{
				extends: true,
				optimizeDeps: {
					// the default scan reads every route and chokes on a template placeholder in a layout
					entries: [componentTests, 'src/lib/testing/component.ts'],
					// the failed scan pre-bundles nothing, and a dependency first met while a test file loads makes Vite reload
					// the page, so a run on a cold cache (CI) fails the file that met it
					include: [
						'@tiptap/core',
						'@tiptap/extension-code',
						'@tiptap/extension-code-block-lowlight',
						'@tiptap/extension-list',
						'@tiptap/extension-text-style',
						'@tiptap/extensions',
						'@tiptap/pm/history',
						'@tiptap/pm/state',
						'@tiptap/pm/view',
						'@tiptap/starter-kit',
						'lowlight'
					]
				},
				test: {
					name: 'component',
					testTimeout: 60_000,
					include: [componentTests],
					setupFiles: ['src/lib/testing/component.ts'],
					browser: {
						enabled: true,
						headless: true,
						provider: playwright(),
						instances: [{ browser: 'chromium' }]
					}
				}
			}
		]
	}
});
