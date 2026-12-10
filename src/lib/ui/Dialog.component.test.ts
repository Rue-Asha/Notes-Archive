import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from '#lib/testing/component.ts';
import Dialog from './Dialog.svelte';

const inside = () => !!document.activeElement?.closest('dialog[open]');

let opener: HTMLButtonElement;
afterEach(() => opener.remove());

describe('Dialog', () => {
	it('Scenario: Modal dialog traps focus and returns it', async () => {
		opener = document.body.appendChild(document.createElement('button'));
		opener.textContent = 'Note menu';
		opener.focus();
		const onconfirm = vi.fn();
		const screen = await render(Dialog, {
			open: true,
			title: 'Delete “Rezept”?',
			message: "This can't be undone.",
			confirmLabel: 'Delete note',
			danger: true,
			onconfirm,
			oncancel: () => void screen.rerender({ open: false })
		});
		const dialog = screen.getByRole('alertdialog', { name: 'Delete “Rezept”?' });
		await expect.element(dialog).toBeVisible();
		await expect.element(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus();

		for (let i = 0; i < 6; i++) {
			await userEvent.keyboard('{Tab}');
			expect(inside(), `after Tab ${i + 1}`).toBe(true);
		}
		await userEvent.keyboard('{Escape}');

		await expect.element(dialog).not.toBeInTheDocument();
		await expect.element(opener).toHaveFocus();
		expect(onconfirm).not.toHaveBeenCalled();
	});
});
