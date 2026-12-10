import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';

export const DATA_BEFORE_BOOT = '.e2e/data-before-boot.json';

// The app's default database directory as it is before any worker server boots. Playwright runs this once, before the
// first worker exists, so a server started by worker 0 cannot leak into the snapshot.
export default function globalSetup() {
	mkdirSync('.e2e', { recursive: true });
	writeFileSync(DATA_BEFORE_BOOT, JSON.stringify(existsSync('data') ? readdirSync('data').sort() : []));
}
