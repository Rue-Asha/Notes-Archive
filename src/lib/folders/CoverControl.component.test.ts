import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { COPY } from '#lib/copy.ts';
import { navigation, render } from '#lib/testing/component.ts';
import CoverControl from './CoverControl.svelte';

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('#lib/shell/toast.ts', () => ({ toast }));

const answer = (status: number) => vi.fn(async () => new Response(null, { status }));

// the file input is hidden: the test fills it and fires the change the way the browser does
function pick(container: HTMLElement, file: File) {
	const input = container.querySelector<HTMLInputElement>('input[type=file]')!;
	const list = new DataTransfer();
	list.items.add(file);
	input.files = list.files;
	input.dispatchEvent(new Event('change', { bubbles: true }));
	return input;
}

const jpeg = (bytes = 8) => new File([new Uint8Array(bytes)], 'foto.jpg', { type: 'image/jpeg' });

afterEach(() => vi.unstubAllGlobals());

describe('CoverControl', () => {
	it('Scenario: Wrong cover file is refused with a toast', async () => {
		const fetch = answer(204);
		vi.stubGlobal('fetch', fetch);
		const screen = await render(CoverControl, { folderId: 7, hasCover: true });

		const input = pick(screen.container, new File(['%PDF-1.4'], 'a.pdf', { type: 'application/pdf' }));
		await vi.waitFor(() => expect(toast).toHaveBeenCalledExactlyOnceWith(COPY.notAnImage, 'error'));
		expect(input.value).toBe('');

		toast.mockClear();
		pick(screen.container, jpeg(17 * 1024 * 1024));
		await vi.waitFor(() => expect(toast).toHaveBeenCalledExactlyOnceWith(COPY.imageTooLarge, 'error'));

		expect(fetch).not.toHaveBeenCalled();
		expect(navigation.invalidateAll).not.toHaveBeenCalled();
	});

	it('Scenario: Cover upload failure shows a toast', async () => {
		const fetch = answer(500);
		vi.stubGlobal('fetch', fetch);
		const screen = await render(CoverControl, { folderId: 7, hasCover: true });

		pick(screen.container, jpeg());
		await vi.waitFor(() => expect(toast).toHaveBeenCalledExactlyOnceWith(COPY.uploadFailed, 'error'));
		expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/folders/7/cover', expect.objectContaining({ method: 'PUT' }));
		expect(navigation.invalidateAll).not.toHaveBeenCalled();
	});

	it('a refusal from the server reads as the file being refused', async () => {
		for (const [status, message] of [
			[415, COPY.notAnImage],
			[413, COPY.imageTooLarge]
		] as const) {
			toast.mockClear();
			vi.stubGlobal('fetch', answer(status));
			const screen = await render(CoverControl, { folderId: 7, hasCover: false });

			pick(screen.container, jpeg());
			await vi.waitFor(() => expect(toast).toHaveBeenCalledExactlyOnceWith(message, 'error'));
			screen.unmount();
		}
	});

	it('a stored cover reloads the page data and shows no toast', async () => {
		const fetch = answer(200);
		vi.stubGlobal('fetch', fetch);
		const screen = await render(CoverControl, { folderId: 7, hasCover: false });

		pick(screen.container, jpeg());
		await vi.waitFor(() => expect(navigation.invalidateAll).toHaveBeenCalledOnce());
		expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/folders/7/cover', expect.objectContaining({ method: 'PUT', headers: { 'content-type': 'image/jpeg' } }));
		expect(toast).not.toHaveBeenCalled();
	});

	it('removing a cover that the server keeps shows the upload failure', async () => {
		const fetch = answer(500);
		vi.stubGlobal('fetch', fetch);
		await render(CoverControl, { folderId: 7, hasCover: true });

		await page.getByRole('button', { name: 'Change cover' }).click();
		await page.getByRole('menuitem', { name: 'Remove cover' }).click();

		await vi.waitFor(() => expect(toast).toHaveBeenCalledExactlyOnceWith(COPY.uploadFailed, 'error'));
		expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/folders/7/cover', { method: 'DELETE' });
		expect(navigation.invalidateAll).not.toHaveBeenCalled();
	});
});
