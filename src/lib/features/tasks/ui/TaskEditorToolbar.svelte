<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
  import { Button } from '$lib/components/ui/button';
  import {
    Bold,
    Italic,
    Strikethrough,
    List,
    CheckSquare,
    Underline as UnderlineIcon,
    Heading1,
    Heading2,
    Heading3,
    Quote,
    Code,
    Minus,
    Undo,
    Redo,
    Link as LinkIcon,
    Highlighter,
    AlignLeft,
    AlignCenter,
    AlignRight,
    AlignJustify,
    Image as ImageIcon,
    ChevronDown,
    Subscript as SubscriptIcon,
    Superscript as SuperscriptIcon,
    Type,
    ListOrdered,
    MoreHorizontal,
  } from 'lucide-svelte';

  export interface ToolbarState {
    canUndo: boolean;
    canRedo: boolean;
    isBold: boolean;
    isItalic: boolean;
    isStrike: boolean;
    isUnderline: boolean;
    isHighlight: boolean;
    isBulletList: boolean;
    isTaskList: boolean;
    isOrderedList: boolean;
    isH1: boolean;
    isH2: boolean;
    isH3: boolean;
    isBlockquote: boolean;
    isCode: boolean;
    isLink: boolean;
    isSubscript: boolean;
    isSuperscript: boolean;
    alignLeft: boolean;
    alignCenter: boolean;
    alignRight: boolean;
    alignJustify: boolean;
    currentColor: string;
  }

  interface Props {
    editor: Editor | null;
    state: ToolbarState;
    onLink: () => void;
    onImage: () => void;
  }

  let { editor, state, onLink, onImage }: Props = $props();

  const toolbarBtn = (active: boolean) =>
    `h-9 w-9 sm:h-8 sm:w-8 shrink-0 snap-start ${active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`;

  const groupClass = 'flex items-center gap-0.5 shrink-0 snap-start border-r border-border/60 pr-1 mr-1 last:border-r-0 last:pr-0 last:mr-0';

  function run(fn: () => void) {
    return (event: MouseEvent) => {
      event.preventDefault();
      fn();
    };
  }

  function chain() {
    return editor?.chain().focus();
  }
</script>

<div
  class="border-b shrink-0 bg-background rounded-t-lg sticky top-0 z-10"
  role="toolbar"
  tabindex="0"
  aria-label="Text formatting"
  onmousedown={(event) => event.preventDefault()}
>
  <div class="relative">
    <div
      class="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-linear-to-r from-background to-transparent md:hidden"
      aria-hidden="true"
    ></div>
    <div
      class="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-linear-to-l from-background to-transparent md:hidden"
      aria-hidden="true"
    ></div>

    <div
      class="editor-toolbar-scroll flex items-center gap-0.5 overflow-x-auto p-1.5 sm:p-2 scroll-smooth snap-x snap-mandatory"
    >
      <!-- History -->
      <div class={groupClass}>
        <Button
          variant="ghost"
          size="icon"
          class={toolbarBtn(false)}
          onclick={run(() => chain()?.undo().run())}
          aria-label="Undo"
          disabled={!state.canUndo}
        >
          <Undo class="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class={toolbarBtn(false)}
          onclick={run(() => chain()?.redo().run())}
          aria-label="Redo"
          disabled={!state.canRedo}
        >
          <Redo class="h-4 w-4" />
        </Button>
      </div>

      <!-- Block type & lists -->
      <div class={groupClass}>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            {#snippet child({ props })}
              <Button
                {...props}
                variant="ghost"
                class="h-9 shrink-0 snap-start gap-1 px-2 font-normal text-muted-foreground hover:text-foreground sm:h-8"
              >
                <span class="sm:hidden">
                  {#if state.isH1}
                    <Heading1 class="h-4 w-4" />
                  {:else if state.isH2}
                    <Heading2 class="h-4 w-4" />
                  {:else if state.isH3}
                    <Heading3 class="h-4 w-4" />
                  {:else}
                    <Type class="h-4 w-4" />
                  {/if}
                </span>
                <span class="hidden sm:inline">
                  {#if state.isH1}Heading 1
                  {:else if state.isH2}Heading 2
                  {:else if state.isH3}Heading 3
                  {:else}Paragraph{/if}
                </span>
                <ChevronDown class="hidden h-3 w-3 opacity-50 sm:block" />
              </Button>
            {/snippet}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="start">
            <DropdownMenu.Item onclick={() => chain()?.setParagraph().run()}>Paragraph</DropdownMenu.Item>
            <DropdownMenu.Item onclick={() => chain()?.toggleHeading({ level: 1 }).run()}>Heading 1</DropdownMenu.Item>
            <DropdownMenu.Item onclick={() => chain()?.toggleHeading({ level: 2 }).run()}>Heading 2</DropdownMenu.Item>
            <DropdownMenu.Item onclick={() => chain()?.toggleHeading({ level: 3 }).run()}>Heading 3</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            {#snippet child({ props })}
              <Button
                {...props}
                variant="ghost"
                size="icon"
                class="{toolbarBtn(false)} relative"
                aria-label="Lists"
              >
                {#if state.isTaskList}
                  <CheckSquare class="h-4 w-4" />
                {:else if state.isOrderedList}
                  <ListOrdered class="h-4 w-4" />
                {:else}
                  <List class="h-4 w-4" />
                {/if}
                <ChevronDown class="absolute bottom-0.5 right-0 h-2.5 w-2.5 opacity-50" />
              </Button>
            {/snippet}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="start">
            <DropdownMenu.Item onclick={() => chain()?.toggleBulletList().run()}>
              <List class="mr-2 h-4 w-4" /> Bullet List
            </DropdownMenu.Item>
            <DropdownMenu.Item onclick={() => chain()?.toggleOrderedList().run()}>
              <ListOrdered class="mr-2 h-4 w-4" /> Ordered List
            </DropdownMenu.Item>
            <DropdownMenu.Item onclick={() => chain()?.toggleTaskList().run()}>
              <CheckSquare class="mr-2 h-4 w-4" /> Task List
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>

      <!-- Primary marks -->
      <div class={groupClass}>
        <Button
          variant={state.isBold ? 'secondary' : 'ghost'}
          size="icon"
          class={toolbarBtn(state.isBold)}
          onclick={run(() => chain()?.toggleBold().run())}
          aria-label="Bold"
          aria-pressed={state.isBold}
        >
          <Bold class="h-4 w-4" />
        </Button>
        <Button
          variant={state.isItalic ? 'secondary' : 'ghost'}
          size="icon"
          class={toolbarBtn(state.isItalic)}
          onclick={run(() => chain()?.toggleItalic().run())}
          aria-label="Italic"
          aria-pressed={state.isItalic}
        >
          <Italic class="h-4 w-4" />
        </Button>
        <Button
          variant={state.isUnderline ? 'secondary' : 'ghost'}
          size="icon"
          class={toolbarBtn(state.isUnderline)}
          onclick={run(() => chain()?.toggleUnderline().run())}
          aria-label="Underline"
          aria-pressed={state.isUnderline}
        >
          <UnderlineIcon class="h-4 w-4" />
        </Button>

        <!-- Secondary marks: tablet+ -->
        <Button
          variant={state.isStrike ? 'secondary' : 'ghost'}
          size="icon"
          class="{toolbarBtn(state.isStrike)} hidden sm:inline-flex"
          onclick={run(() => chain()?.toggleStrike().run())}
          aria-label="Strikethrough"
          aria-pressed={state.isStrike}
        >
          <Strikethrough class="h-4 w-4" />
        </Button>
        <Button
          variant={state.isCode ? 'secondary' : 'ghost'}
          size="icon"
          class="{toolbarBtn(state.isCode)} hidden md:inline-flex"
          onclick={run(() => chain()?.toggleCode().run())}
          aria-label="Code"
          aria-pressed={state.isCode}
        >
          <Code class="h-4 w-4" />
        </Button>
        <Button
          variant={state.isHighlight ? 'secondary' : 'ghost'}
          size="icon"
          class="{toolbarBtn(state.isHighlight)} hidden md:inline-flex"
          onclick={run(() => chain()?.toggleHighlight().run())}
          aria-label="Highlight"
          aria-pressed={state.isHighlight}
        >
          <Highlighter class="h-4 w-4" />
        </Button>
        <div class="relative ml-0.5 hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-muted md:flex sm:h-8 sm:w-8">
          <input
            type="color"
            class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            value={state.currentColor}
            aria-label="Text color"
            oninput={(event) => {
              const color = (event.currentTarget as HTMLInputElement).value;
              chain()?.setColor(color).run();
            }}
          />
          <div
            class="h-4 w-4 rounded-full border border-border shadow-sm"
            style="background-color: {state.currentColor}"
          ></div>
        </div>
      </div>

      <!-- Extra formatting: desktop -->
      <div class="{groupClass} hidden lg:flex">
        <Button
          variant={state.isSubscript ? 'secondary' : 'ghost'}
          size="icon"
          class={toolbarBtn(state.isSubscript)}
          onclick={run(() => chain()?.toggleSubscript().run())}
          aria-label="Subscript"
          aria-pressed={state.isSubscript}
        >
          <SubscriptIcon class="h-4 w-4" />
        </Button>
        <Button
          variant={state.isSuperscript ? 'secondary' : 'ghost'}
          size="icon"
          class={toolbarBtn(state.isSuperscript)}
          onclick={run(() => chain()?.toggleSuperscript().run())}
          aria-label="Superscript"
          aria-pressed={state.isSuperscript}
        >
          <SuperscriptIcon class="h-4 w-4" />
        </Button>
        <Button
          variant={state.isLink ? 'secondary' : 'ghost'}
          size="icon"
          class={toolbarBtn(state.isLink)}
          onclick={run(onLink)}
          aria-label="Link"
          aria-pressed={state.isLink}
        >
          <LinkIcon class="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class={toolbarBtn(false)}
          onclick={run(onImage)}
          aria-label="Insert image"
        >
          <ImageIcon class="h-4 w-4" />
        </Button>
        <Button
          variant={state.isBlockquote ? 'secondary' : 'ghost'}
          size="icon"
          class={toolbarBtn(state.isBlockquote)}
          onclick={run(() => chain()?.toggleBlockquote().run())}
          aria-label="Quote"
          aria-pressed={state.isBlockquote}
        >
          <Quote class="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class={toolbarBtn(false)}
          onclick={run(() => chain()?.setHorizontalRule().run())}
          aria-label="Horizontal rule"
        >
          <Minus class="h-4 w-4" />
        </Button>
      </div>

      <!-- Alignment: desktop -->
      <div class="hidden shrink-0 snap-start lg:flex">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            {#snippet child({ props })}
              <Button
                {...props}
                variant="ghost"
                size="icon"
                class="{toolbarBtn(false)} relative"
                aria-label="Text alignment"
              >
                {#if state.alignCenter}
                  <AlignCenter class="h-4 w-4" />
                {:else if state.alignRight}
                  <AlignRight class="h-4 w-4" />
                {:else if state.alignJustify}
                  <AlignJustify class="h-4 w-4" />
                {:else}
                  <AlignLeft class="h-4 w-4" />
                {/if}
                <ChevronDown class="absolute bottom-0.5 right-0 h-2.5 w-2.5 opacity-50" />
              </Button>
            {/snippet}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="start">
            <DropdownMenu.Item onclick={() => chain()?.setTextAlign('left').run()}>
              <AlignLeft class="mr-2 h-4 w-4" /> Left
            </DropdownMenu.Item>
            <DropdownMenu.Item onclick={() => chain()?.setTextAlign('center').run()}>
              <AlignCenter class="mr-2 h-4 w-4" /> Center
            </DropdownMenu.Item>
            <DropdownMenu.Item onclick={() => chain()?.setTextAlign('right').run()}>
              <AlignRight class="mr-2 h-4 w-4" /> Right
            </DropdownMenu.Item>
            <DropdownMenu.Item onclick={() => chain()?.setTextAlign('justify').run()}>
              <AlignJustify class="mr-2 h-4 w-4" /> Justify
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>

      <!-- Medium screens: quick insert -->
      <div class="hidden shrink-0 snap-start gap-0.5 border-l border-border/60 pl-1 sm:flex lg:hidden">
        <Button
          variant={state.isLink ? 'secondary' : 'ghost'}
          size="icon"
          class={toolbarBtn(state.isLink)}
          onclick={run(onLink)}
          aria-label="Link"
          aria-pressed={state.isLink}
        >
          <LinkIcon class="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          class={toolbarBtn(false)}
          onclick={run(onImage)}
          aria-label="Insert image"
        >
          <ImageIcon class="h-4 w-4" />
        </Button>
      </div>

      <!-- Mobile & tablet overflow menu -->
      <div class="shrink-0 snap-start lg:hidden">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            {#snippet child({ props })}
              <Button
                {...props}
                variant="ghost"
                size="icon"
                class={toolbarBtn(false)}
                aria-label="More formatting options"
              >
                <MoreHorizontal class="h-4 w-4" />
              </Button>
            {/snippet}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end" class="w-52">
            <DropdownMenu.Item
              class="sm:hidden"
              onclick={() => chain()?.toggleStrike().run()}
            >
              <Strikethrough class="mr-2 h-4 w-4" /> Strikethrough
            </DropdownMenu.Item>
            <DropdownMenu.Item class="md:hidden" onclick={() => chain()?.toggleCode().run()}>
              <Code class="mr-2 h-4 w-4" /> Inline code
            </DropdownMenu.Item>
            <DropdownMenu.Item class="md:hidden" onclick={() => chain()?.toggleHighlight().run()}>
              <Highlighter class="mr-2 h-4 w-4" /> Highlight
            </DropdownMenu.Item>
            <DropdownMenu.Item class="md:hidden" onSelect={(event) => event.preventDefault()}>
              <label class="flex w-full cursor-pointer items-center gap-2">
                <span
                  class="h-4 w-4 shrink-0 rounded-full border border-border"
                  style="background-color: {state.currentColor}"
                ></span>
                Text color
                <input
                  type="color"
                  class="ml-auto h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                  value={state.currentColor}
                  oninput={(event) => {
                    const color = (event.currentTarget as HTMLInputElement).value;
                    chain()?.setColor(color).run();
                  }}
                />
              </label>
            </DropdownMenu.Item>
            <DropdownMenu.Separator class="sm:hidden" />
            <DropdownMenu.Item class="lg:hidden" onclick={() => chain()?.toggleSubscript().run()}>
              <SubscriptIcon class="mr-2 h-4 w-4" /> Subscript
            </DropdownMenu.Item>
            <DropdownMenu.Item class="lg:hidden" onclick={() => chain()?.toggleSuperscript().run()}>
              <SuperscriptIcon class="mr-2 h-4 w-4" /> Superscript
            </DropdownMenu.Item>
            <DropdownMenu.Item class="sm:hidden" onclick={run(onLink)}>
              <LinkIcon class="mr-2 h-4 w-4" /> Link
            </DropdownMenu.Item>
            <DropdownMenu.Item class="sm:hidden" onclick={run(onImage)}>
              <ImageIcon class="mr-2 h-4 w-4" /> Image
            </DropdownMenu.Item>
            <DropdownMenu.Item class="lg:hidden" onclick={() => chain()?.toggleBlockquote().run()}>
              <Quote class="mr-2 h-4 w-4" /> Quote
            </DropdownMenu.Item>
            <DropdownMenu.Item class="lg:hidden" onclick={() => chain()?.setHorizontalRule().run()}>
              <Minus class="mr-2 h-4 w-4" /> Divider
            </DropdownMenu.Item>
            <DropdownMenu.Separator class="lg:hidden" />
            <DropdownMenu.Item class="lg:hidden" onclick={() => chain()?.setTextAlign('left').run()}>
              <AlignLeft class="mr-2 h-4 w-4" /> Align left
            </DropdownMenu.Item>
            <DropdownMenu.Item class="lg:hidden" onclick={() => chain()?.setTextAlign('center').run()}>
              <AlignCenter class="mr-2 h-4 w-4" /> Align center
            </DropdownMenu.Item>
            <DropdownMenu.Item class="lg:hidden" onclick={() => chain()?.setTextAlign('right').run()}>
              <AlignRight class="mr-2 h-4 w-4" /> Align right
            </DropdownMenu.Item>
            <DropdownMenu.Item class="lg:hidden" onclick={() => chain()?.setTextAlign('justify').run()}>
              <AlignJustify class="mr-2 h-4 w-4" /> Justify
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>
    </div>
  </div>
</div>

<style>
  .editor-toolbar-scroll {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
  .editor-toolbar-scroll::-webkit-scrollbar {
    display: none;
  }
</style>
