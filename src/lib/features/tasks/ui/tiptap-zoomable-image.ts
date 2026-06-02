import Image from '@tiptap/extension-image';
import { mergeAttributes } from '@tiptap/core';

export type ImageZoomPayload = {
  src: string;
  alt?: string | null;
};

export function createZoomableImage(onZoom: (payload: ImageZoomPayload) => void) {
  return Image.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
      };
    },

    addNodeView() {
      return ({ node, HTMLAttributes }) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'tiptap-image-node';
        wrapper.dataset.dragHandle = '';

        const img = document.createElement('img');
        img.draggable = false;
        Object.entries(
          mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
            src: node.attrs.src,
            alt: node.attrs.alt ?? '',
            title: node.attrs.title ?? undefined,
          }),
        ).forEach(([key, value]) => {
          if (value != null) img.setAttribute(key, String(value));
        });

        const zoomBtn = document.createElement('button');
        zoomBtn.type = 'button';
        zoomBtn.className = 'tiptap-image-zoom-btn';
        zoomBtn.setAttribute('aria-label', 'View image');
        zoomBtn.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/></svg>';

        const openZoom = (event: Event) => {
          event.preventDefault();
          event.stopPropagation();
          onZoom({ src: node.attrs.src, alt: node.attrs.alt });
        };

        zoomBtn.addEventListener('mousedown', (event) => event.preventDefault());
        zoomBtn.addEventListener('click', openZoom);
        img.addEventListener('dblclick', openZoom);

        wrapper.append(img, zoomBtn);

        return {
          dom: wrapper,
          ignoreMutation: () => true,
          update(updatedNode) {
            if (updatedNode.type.name !== 'image') return false;
            img.src = updatedNode.attrs.src;
            img.alt = updatedNode.attrs.alt ?? '';
            if (updatedNode.attrs.title) {
              img.title = updatedNode.attrs.title;
            } else {
              img.removeAttribute('title');
            }
            return true;
          },
        };
      };
    },
  });
}
