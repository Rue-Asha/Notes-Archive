import { Editor, type JSONContent } from '@tiptap/core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { coreExtensions } from './core.ts';
import { previewExtensions } from './preview.ts';

let editor: Editor | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
	vi.unstubAllGlobals();
	editor?.destroy();
	host?.remove();
	editor = host = null;
});

// the answer POST /api/preview gives for a URL it could not read (src/lib/server/preview.test.ts, preview-api.test.ts)
const domainOnly = (url: string, domain: string) => ({ url, domain, title: null, description: null, siteName: null, imageId: null });

async function pasteAlone(url: string, answer: ReturnType<typeof domainOnly>) {
	const json = vi.fn(async () => answer);
	const fetched = vi.fn(async () => ({ ok: true, json }));
	vi.stubGlobal('fetch', fetched);
	host = document.body.appendChild(document.createElement('div'));
	editor = new Editor({
		element: host,
		extensions: [...coreExtensions({ noteId: 7, toast: vi.fn(), touch: false }), ...previewExtensions({ noteId: 7, toast: vi.fn(), touch: false })],
		content: { type: 'doc', content: [{ type: 'paragraph' }] }
	});
	editor.commands.focus();
	const clipboardData = new DataTransfer();
	clipboardData.setData('text/plain', url);
	editor.view.dom.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
	// the card takes the answer once its body is read
	await vi.waitFor(() => expect(json).toHaveBeenCalledOnce());
	expect(fetched).toHaveBeenCalledWith('/api/preview', expect.objectContaining({ method: 'POST', body: JSON.stringify({ url, noteId: 7 }) }));
	return { card: page.elementLocator(host).getByRole('link'), node: (editor.getJSON().content as JSONContent[]).find((b) => b.type === 'linkPreview') };
}

async function expectDomainOnly(card: Awaited<ReturnType<typeof pasteAlone>>['card'], domain: string, url: string) {
	await expect.element(card.getByText(domain, { exact: true })).toBeVisible();
	await expect.element(card.getByText(url, { exact: true })).toBeVisible();
	await expect.element(card.getByRole('img').or(card.getByRole('presentation'))).not.toBeInTheDocument();
	await expect.element(card.getByRole('paragraph')).not.toBeInTheDocument();
}

describe('link preview card', () => {
	it('Scenario: Failed preview shows domain and URL only', async () => {
		const url = 'https://blocked.example/page';
		const { card, node } = await pasteAlone(url, domainOnly(url, 'blocked.example'));

		await expectDomainOnly(card, 'blocked.example', url);
		expect(node?.attrs).toMatchObject({ url, domain: 'blocked.example', title: null, description: null, siteName: null, imageId: null });
	});

	it('Scenario: Private address gives a domain-only card', async () => {
		const url = 'http://192.168.1.10/admin';
		const { card, node } = await pasteAlone(url, domainOnly(url, '192.168.1.10'));

		await expectDomainOnly(card, '192.168.1.10', url);
		expect(node?.attrs).toMatchObject({ url, domain: '192.168.1.10', title: null, imageId: null });
	});
});
