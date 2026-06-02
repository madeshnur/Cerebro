import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	optimizeDeps: {
		// Pre-bundle heavy deps at dev startup so first route navigation is not blocked.
		include: [
			'bits-ui',
			'pdfjs-dist',
			'@tiptap/core',
			'@tiptap/starter-kit',
			'@tiptap/extension-color',
			'@tiptap/extension-highlight',
			'@tiptap/extension-image',
			'@tiptap/extension-link',
			'@tiptap/extension-placeholder',
			'@tiptap/extension-subscript',
			'@tiptap/extension-superscript',
			'@tiptap/extension-task-item',
			'@tiptap/extension-task-list',
			'@tiptap/extension-text-align',
			'@tiptap/extension-text-style',
			'@tiptap/extension-typography',
			'@tiptap/extension-underline'
		]
	},
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
