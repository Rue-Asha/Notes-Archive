import { tick } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COPY } from '#lib/copy.ts';
import { render } from '#lib/testing/component.ts';
import Toast from './Toast.svelte';
import { dismiss, toast, toasts } from './toast.ts';

// expect.element advances fake timers while it polls, so the timing checks read the DOM once after each step
async function after(ms: number) {
	vi.advanceTimersByTime(ms);
	await tick();
}

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
	vi.useRealTimers();
	for (const { id } of get(toasts)) dismiss(id);
	sessionStorage.clear();
});

describe('Toast', () => {
	it('Scenario: Toast is a polite status for about four seconds', async () => {
		const screen = await render(Toast);
		const region = screen.getByRole('status');
		await expect.element(region).toHaveAttribute('aria-live', 'polite');

		toast(COPY.notAnImage, 'error');
		toast('Moved', 'info');
		await tick();
		expect(region.getByText(COPY.notAnImage).query()).not.toBeNull();
		expect(region.getByText('Moved').query()).not.toBeNull();

		await after(3999);
		expect(region.getByText(COPY.notAnImage).query()).not.toBeNull();
		await after(1);
		expect(region.getByText(COPY.notAnImage).query()).toBeNull();
		expect(region.getByText('Moved').query()).toBeNull();
	});

	it('Scenario: Toast survives a redirect', async () => {
		toast(COPY.uploadFailed, 'error');
		const first = await render(Toast);
		await tick();
		expect(first.getByRole('status').getByText(COPY.uploadFailed).query()).not.toBeNull();

		// a full page load: the page parks the toast it shows and the next one shows it for the time it had left
		await after(1500);
		window.dispatchEvent(new Event('pagehide'));
		await tick();
		expect(first.getByRole('status').getByText(COPY.uploadFailed).query()).toBeNull();
		first.unmount();
		await after(500);

		const second = await render(Toast);
		const region = second.getByRole('status');
		await tick();
		expect(region.getByText(COPY.uploadFailed).query()).not.toBeNull();
		await after(1999);
		expect(region.getByText(COPY.uploadFailed).query()).not.toBeNull();
		await after(1);
		expect(region.getByText(COPY.uploadFailed).query()).toBeNull();
	});
});
