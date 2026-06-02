<script lang="ts">
  import { taskStore } from "../task.store.svelte.js";
  import type { TMTask } from "../task.repository.js";
  
  import { Editor, type EditorOptions } from '@tiptap/core';
  import { untrack } from 'svelte';
  import StarterKit from '@tiptap/starter-kit';
  import TaskList from '@tiptap/extension-task-list';
  import TaskItem from '@tiptap/extension-task-item';
  import Placeholder from '@tiptap/extension-placeholder';
  import Underline from '@tiptap/extension-underline';
  import TextAlign from '@tiptap/extension-text-align';
  import Link from '@tiptap/extension-link';
  import Highlight from '@tiptap/extension-highlight';
  import Typography from '@tiptap/extension-typography';
  import { Color } from '@tiptap/extension-color';
  import { TextStyle } from '@tiptap/extension-text-style';
  import { Subscript } from '@tiptap/extension-subscript';
  import { Superscript } from '@tiptap/extension-superscript';
  import { createZoomableImage, type ImageZoomPayload } from './tiptap-zoomable-image';
  import ImageZoomViewer from '$lib/components/image-zoom-viewer.svelte';
  import TaskEditorToolbar from './TaskEditorToolbar.svelte';
  
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { X } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";
  
  interface Props {
    task?: TMTask | null;
    parentTaskId?: string | null;
    defaultCategoryId?: string | null;
    open: boolean;
    onClose: () => void;
  }
  
  let { task = null, parentTaskId = null, defaultCategoryId = null, open, onClose }: Props = $props();
  
  let editorInstance: Editor | null = $state(null);
  let pendingTimerId: ReturnType<typeof setTimeout> | null = null;
  let title = $state("");
  let selectedCategory = $state("");
  let selectedPriority = $state("");
  let selectedStatus = $state("");
  
  let isBold = $state(false);
  let isItalic = $state(false);
  let isStrike = $state(false);
  let isUnderline = $state(false);
  let isHighlight = $state(false);
  let isBulletList = $state(false);
  let isTaskList = $state(false);
  let isH1 = $state(false);
  let isH2 = $state(false);
  let isH3 = $state(false);
  let isBlockquote = $state(false);
  let isCodeBlock = $state(false);
  let isLink = $state(false);
  let isCode = $state(false);
  let alignLeft = $state(false);
  let alignCenter = $state(false);
  let alignRight = $state(false);
  let alignJustify = $state(false);
  let canUndo = $state(false);
  let canRedo = $state(false);
  let isSubscript = $state(false);
  let isSuperscript = $state(false);
  let isOrderedList = $state(false);
  let currentColor = $state('#000000');
  
  let editorContainer: HTMLElement = $state(undefined as any);
  let fileInput: HTMLInputElement = $state(undefined as any);

  let zoomViewerOpen = $state(false);
  let zoomViewerSrc = $state('');
  let zoomViewerAlt = $state('');

  function openImageZoom({ src, alt }: ImageZoomPayload) {
    zoomViewerSrc = src;
    zoomViewerAlt = alt ?? '';
    zoomViewerOpen = true;
  }

  const ZoomableImage = createZoomableImage(openImageZoom);

  const sortedPriorities = $derived(
    [...taskStore.priorities].sort((a, b) => b.level - a.level)
  );

  const toolbarState = $derived({
    canUndo,
    canRedo,
    isBold,
    isItalic,
    isStrike,
    isUnderline,
    isHighlight,
    isBulletList,
    isTaskList,
    isOrderedList,
    isH1,
    isH2,
    isH3,
    isBlockquote,
    isCode,
    isLink,
    isSubscript,
    isSuperscript,
    alignLeft,
    alignCenter,
    alignRight,
    alignJustify,
    currentColor,
  });
  
  $effect(() => {
    // Only re-run when `open` changes; use untrack() for everything else
    // to avoid the effect re-firing every time taskStore or props update.
    if (open) {
      untrack(() => {
        title = task?.title || "";
        selectedCategory = task?.category_id || defaultCategoryId || "";
        selectedPriority = task?.priority_id || "";
        selectedStatus = task?.status_id || taskStore.statuses.find(s => s.type === 'todo')?.id || "";
        initEditor();
      });
    }
    
    return () => {
      // Cancel any pending setTimeout so we don't create a stale Editor
      if (pendingTimerId !== null) {
        clearTimeout(pendingTimerId);
        pendingTimerId = null;
      }
      if (editorInstance) {
        editorInstance.destroy();
        editorInstance = null;
      }
    };
  });

  async function initEditor() {
    // Cancel any previous pending timer before scheduling a new one
    if (pendingTimerId !== null) {
      clearTimeout(pendingTimerId);
      pendingTimerId = null;
    }
    if (editorInstance) {
      editorInstance.destroy();
      editorInstance = null;
    }
    
    pendingTimerId = setTimeout(() => {
      pendingTimerId = null;
      if (!editorContainer) return;
      
      let initialContent: any = '';
      if (task?.notes_data) {
        try {
          const data = JSON.parse(task.notes_data);
          if (data && data.blocks) {
            initialContent = data.blocks.map((b: any) => {
              if (b.type === 'paragraph') return `<p>${b.data.text}</p>`;
              if (b.type === 'header') return `<h${b.data.level}>${b.data.text}</h${b.data.level}>`;
              if (b.type === 'list') {
                if (b.data.style === 'ordered') return `<ol>${b.data.items.map((i:any) => `<li>${i}</li>`).join('')}</ol>`;
                return `<ul>${b.data.items.map((i:any) => `<li>${i}</li>`).join('')}</ul>`;
              }
              if (b.type === 'checklist') return `<ul data-type="taskList">${b.data.items.map((i:any) => `<li data-type="taskItem" data-checked="${i.checked}">${i.text}</li>`).join('')}</ul>`;
              return '';
            }).join('');
          } else {
            initialContent = data;
          }
        } catch {
          initialContent = task.notes_data;
        }
      }
      
      editorInstance = new Editor({
        element: editorContainer,
        extensions: [
          StarterKit.configure({
            // TipTap v3 StarterKit bundles Link and Underline by default.
            // We register them below with custom options, so disable them here.
            link: false,
            underline: false,
          }),
          TaskList,
          TaskItem.configure({
            nested: true,
          }),
          Placeholder.configure({
            placeholder: 'Add detailed notes...',
          }),
          Underline,
          TextAlign.configure({
            types: ['heading', 'paragraph'],
          }),
          Link.configure({
            openOnClick: false,
          }),
          Highlight,
          Typography,
          ZoomableImage,
          Color,
          TextStyle,
          Subscript,
          Superscript,
        ],
        content: initialContent,
        editorProps: {
          attributes: {
            class: 'prose prose-sm sm:prose-base dark:prose-invert focus:outline-none max-w-none w-full h-full min-h-[200px] sm:min-h-[300px]',
          },
        },
        onTransaction: () => {
          if (editorInstance) {
            isBold = editorInstance.isActive('bold');
            isItalic = editorInstance.isActive('italic');
            isStrike = editorInstance.isActive('strike');
            isUnderline = editorInstance.isActive('underline');
            isHighlight = editorInstance.isActive('highlight');
            isBulletList = editorInstance.isActive('bulletList');
            isTaskList = editorInstance.isActive('taskList');
            isH1 = editorInstance.isActive('heading', { level: 1 });
            isH2 = editorInstance.isActive('heading', { level: 2 });
            isH3 = editorInstance.isActive('heading', { level: 3 });
            isBlockquote = editorInstance.isActive('blockquote');
            isCodeBlock = editorInstance.isActive('codeBlock');
            isCode = editorInstance.isActive('code');
            isLink = editorInstance.isActive('link');
            alignLeft = editorInstance.isActive({ textAlign: 'left' });
            alignCenter = editorInstance.isActive({ textAlign: 'center' });
            alignRight = editorInstance.isActive({ textAlign: 'right' });
            alignJustify = editorInstance.isActive({ textAlign: 'justify' });
            isSubscript = editorInstance.isActive('subscript');
            isSuperscript = editorInstance.isActive('superscript');
            isOrderedList = editorInstance.isActive('orderedList');
            currentColor = editorInstance.getAttributes('textStyle').color || '#000000';
            canUndo = editorInstance.can().undo();
            canRedo = editorInstance.can().redo();
          }
        }
      });
    }, 100);
  }

  
  function setLink() {
    if (!editorInstance) return;
    const previousUrl = editorInstance.getAttributes('link').href || '';
    const url = window.prompt('URL', previousUrl);

    if (url === null) return;
    if (url === '') {
      editorInstance.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editorInstance.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }
  
  function addImage() {
    fileInput?.click();
  }

  function handleImageUpload(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    if (file && editorInstance) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        editorInstance!.chain().focus().setImage({ src: result }).run();
      };
      reader.readAsDataURL(file);
    }
    if (fileInput) fileInput.value = '';
  }

  async function saveTask() {
    if (!title.trim()) return;
    
    let notesData = null;
    if (editorInstance) {
      try {
        const json = editorInstance.getJSON();
        const isEmptyDoc = json.content?.length === 1 && 
                           json.content[0].type === 'paragraph' && 
                           !json.content[0].content;
        
        if (!isEmptyDoc) {
            notesData = JSON.stringify(json);
        }
      } catch (e) {
        console.error('TipTap saving failed:', e);
      }
    }
    
    if (task) {
      await taskStore.taskRepo.update(task.id, {
        title,
        category_id: selectedCategory || null,
        priority_id: selectedPriority || null,
        status_id: selectedStatus || null,
        notes_data: notesData,
        updated_at: new Date().toISOString()
      });
    } else {
      await taskStore.taskRepo.create({
        id: crypto.randomUUID(),
        title,
        parent_id: parentTaskId,
        category_id: selectedCategory || null,
        priority_id: selectedPriority || null,
        status_id: selectedStatus || null,
        notes_data: notesData,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    }
    
    onClose();
  }

  // Editor is cleaned up via $effect cleanup function
</script>

{#if open}
  <div
    class="fixed inset-0 z-50 flex flex-col sm:flex-row sm:justify-end"
    role="dialog"
    aria-modal="true"
    aria-labelledby="task-editor-title"
  >
    <!-- Backdrop -->
    <button
      type="button"
      class="absolute inset-0 bg-black/50 backdrop-blur-sm"
      onclick={onClose}
      aria-label="Close editor"
      tabindex="-1"
    ></button>

    <!-- Panel -->
    <div
      class="relative flex flex-col bg-background h-auto w-full sm:max-w-2xl sm:h-full shadow-2xl animate-in slide-in-from-bottom sm:slide-in-from-right duration-200 mt-auto sm:mt-0 max-h-[96dvh] sm:max-h-full rounded-t-2xl sm:rounded-none overflow-hidden z-10"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <h2 id="task-editor-title" class="text-lg sm:text-xl font-semibold">
          {task ? 'Edit Task' : 'New Task'}
        </h2>
        <Button variant="ghost" size="icon-sm" class="size-9" onclick={onClose} aria-label="Close">
          <X class="size-5" />
        </Button>
      </div>
      
      <div class="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:p-6 space-y-5">
        <div class="space-y-2">
          <Label for="title">Task Title</Label>
          <Input id="title" bind:value={title} placeholder="What needs to be done?" class="text-base sm:text-lg h-11" autofocus />
        </div>
        
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div class="space-y-2">
            <Label>Status</Label>
            <Combobox 
              bind:value={selectedStatus} 
              placeholder="Select status..."
              options={taskStore.statuses.map(s => ({ value: s.id, label: s.name }))}
              class="h-10 w-full"
            />
          </div>
          
          <div class="space-y-2">
            <Label>Priority</Label>
            <Combobox 
              bind:value={selectedPriority} 
              placeholder="No priority"
              options={sortedPriorities.map(p => ({ value: p.id, label: p.name }))}
              class="h-10 w-full"
            />
          </div>

          <div class="space-y-2 sm:col-span-2">
            <Label>Category</Label>
            <Combobox 
              bind:value={selectedCategory} 
              placeholder="No category"
              options={taskStore.categories.map(c => ({ value: c.id, label: c.name }))}
              class="h-10 w-full"
            />
          </div>
        </div>
        
        <div class="space-y-2">
          <Label>Notes</Label>
          <div class="border rounded-lg bg-muted/30 flex flex-col">
            <input
              type="file"
              accept="image/*"
              bind:this={fileInput}
              onchange={handleImageUpload}
              class="hidden"
            />
            <TaskEditorToolbar
              editor={editorInstance}
              state={toolbarState}
              onLink={setLink}
              onImage={addImage}
            />
            
            <!-- Editor Body -->
            <div class="prose prose-sm dark:prose-invert max-w-none p-4 min-h-[300px]">
              <div bind:this={editorContainer} id="tiptap-container"></div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t flex flex-col-reverse sm:flex-row sm:justify-end gap-2 bg-muted/30 shrink-0">
        <Button variant="outline" onclick={onClose} class="w-full sm:w-auto h-11 sm:h-9">Cancel</Button>
        <Button onclick={saveTask} class="w-full sm:w-auto h-11 sm:h-9">Save Task</Button>
      </div>
    </div>
  </div>
{/if}


<ImageZoomViewer
  open={zoomViewerOpen}
  src={zoomViewerSrc}
  alt={zoomViewerAlt}
  onClose={() => (zoomViewerOpen = false)}
/>

<style>
  :global(.ProseMirror ul[data-type="taskList"]) {
    list-style: none !important;
    padding: 0 !important;
  }
  :global(.ProseMirror ul[data-type="taskList"] li) {
    display: flex;
    align-items: flex-start;
    margin: 0 !important;
    padding: 0 !important;
    gap: 0.5rem;
  }
  :global(.ProseMirror ul[data-type="taskList"] li::before) {
    display: none !important;
  }
  :global(.ProseMirror ul[data-type="taskList"] li > label) {
    flex: 0 0 auto;
    margin-top: 0.25rem;
    user-select: none;
  }
  :global(.ProseMirror ul[data-type="taskList"] li > div) {
    flex: 1 1 auto;
    margin: 0 !important;
  }
  :global(.ProseMirror ul[data-type="taskList"] input[type="checkbox"]) {
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 0.25rem;
    border: 1px solid hsl(var(--border));
    accent-color: hsl(var(--primary));
    cursor: pointer;
  }
  :global(.ProseMirror) {
    outline: none !important;
  }
  :global(.ProseMirror p.is-editor-empty:first-child::before) {
    color: hsl(var(--muted-foreground));
    content: attr(data-placeholder);
    float: left;
    height: 0;
    pointer-events: none;
  }
  :global(.ProseMirror mark) {
    background-color: #fef08a;
    color: #854d0e;
    padding: 0.1rem 0.2rem;
    border-radius: 0.2rem;
  }
  :global(.dark .ProseMirror mark) {
    background-color: #ca8a04;
    color: #fef08a;
  }
  :global(.ProseMirror img) {
    max-width: 100%;
    height: auto;
    border-radius: 0.5rem;
    display: block;
  }
  :global(.ProseMirror .tiptap-image-node) {
    position: relative;
    display: block;
    width: fit-content;
    max-width: 100%;
    margin: 1.5rem 0;
    border-radius: 0.5rem;
  }
  :global(.ProseMirror .tiptap-image-node img) {
    margin: 0;
    cursor: zoom-in;
  }
  :global(.ProseMirror .tiptap-image-node:hover .tiptap-image-zoom-btn),
  :global(.ProseMirror .tiptap-image-node.ProseMirror-selectednode .tiptap-image-zoom-btn) {
    opacity: 1;
  }
  :global(.ProseMirror .tiptap-image-zoom-btn) {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.375rem;
    border: none;
    background: hsl(var(--background) / 0.9);
    color: hsl(var(--foreground));
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.2);
    opacity: 0;
    transition: opacity 0.15s ease;
    cursor: pointer;
  }
  :global(.ProseMirror .tiptap-image-zoom-btn:hover) {
    background: hsl(var(--background));
  }
  @media (hover: none) {
    :global(.ProseMirror .tiptap-image-zoom-btn) {
      opacity: 1;
    }
  }
  :global(.ProseMirror .tiptap-image-node.ProseMirror-selectednode) {
    outline: 3px solid hsl(var(--primary));
    outline-offset: 2px;
  }
  :global(.ProseMirror img.ProseMirror-selectednode) {
    outline: 3px solid hsl(var(--primary));
    outline-offset: 2px;
  }
</style>
