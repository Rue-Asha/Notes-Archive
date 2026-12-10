import { describe, expect, it, vi } from 'vitest';
import { COPY } from '#lib/copy.ts';
import { render } from '#lib/testing/component.ts';
import type { SaveState } from '#lib/types.ts';
import SaveStatus from './SaveStatus.svelte';

const STATES: SaveState[] = ['idle', 'pending', 'saving', 'saved', 'error', 'deleted'];

describe('SaveStatus', () => {
	it('Scenario: Save status shows Saving and Saved', async () => {
		const screen = await render(SaveStatus, { state: 'pending', onretry: vi.fn() });
		await expect.element(screen.getByText(COPY.saving)).toHaveAttribute('data-save-state', 'pending');
		await screen.rerender({ state: 'saving' });
		await expect.element(screen.getByText(COPY.saving)).toHaveAttribute('data-save-state', 'saving');
		await screen.rerender({ state: 'saved' });
		await expect.element(screen.getByText(COPY.saved)).toHaveAttribute('data-save-state', 'saved');
		await screen.rerender({ state: 'idle' });
		await expect.element(screen.getByText(COPY.saved)).toHaveAttribute('data-save-state', 'idle');
	});

	it('a failed save turns the status into a retry button', async () => {
		const onretry = vi.fn();
		const screen = await render(SaveStatus, { state: 'error', onretry });

		const retry = screen.getByRole('button', { name: COPY.saveFailed });
		await expect.element(retry).toHaveAttribute('data-save-state', 'error');
		await retry.click();
		expect(onretry).toHaveBeenCalledOnce();
	});

	it('a note deleted elsewhere reads This note was deleted', async () => {
		const screen = await render(SaveStatus, { state: 'deleted', onretry: vi.fn() });

		await expect.element(screen.getByText(COPY.noteDeleted)).toBeVisible();
		expect(screen.getByRole('button').elements()).toEqual([]);
	});

	it('Scenario: Save status is not a live region', async () => {
		for (const state of STATES) {
			const screen = await render(SaveStatus, { state, onretry: vi.fn() });
			const status = screen.container.querySelector('[data-save-state]')!;
			const live: string[] = [];
			for (let node: Element | null = status; node; node = node.parentElement) {
				if (node.hasAttribute('aria-live') || ['status', 'alert', 'log'].includes(node.getAttribute('role') ?? '')) live.push(node.tagName);
			}
			expect(live, state).toEqual([]);
			screen.unmount();
		}
	});
});
