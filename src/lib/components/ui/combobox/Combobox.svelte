<script lang="ts">
  import { Check, ChevronsUpDown } from "lucide-svelte";
  import * as Command from "$lib/components/ui/command/index.js";
  import * as Popover from "$lib/components/ui/popover/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { cn } from "$lib/utils.js";
  import { tick } from "svelte";

  let {
    value = $bindable(""),
    options = [],
    placeholder = "Select an option...",
    class: className = "",
    disabled = false,
    onValueChange
  }: {
    value: string;
    options: { value: string; label: string }[];
    placeholder?: string;
    class?: string;
    disabled?: boolean;
    onValueChange?: (value: string) => void;
  } = $props();

  let open = $state(false);
  let triggerRef = $state<HTMLButtonElement>(null!);

  // Find the selected label
  let selectedValue = $derived(
    options.find((f) => f.value === value)?.label ?? placeholder
  );
  
  function closeAndFocusTrigger(triggerId: string) {
    open = false;
    tick().then(() => {
      document.getElementById(triggerId)?.focus();
    });
  }
</script>

<Popover.Root bind:open>
  <Popover.Trigger bind:ref={triggerRef}>
    {#snippet child({ props })}
      <Button
        variant="outline"
        class={cn("justify-between px-3 w-full font-normal", className)}
        {...props}
        role="combobox"
        aria-expanded={open}
        {disabled}
      >
        <span class="truncate">{selectedValue}</span>
        <ChevronsUpDown class="ml-2 h-4 w-4 shrink-0 opacity-50" />
      </Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content class="min-w-[var(--bits-popover-anchor-width)] w-max max-w-xs p-0" align="start">
    <Command.Root>
      <Command.Input {placeholder} />
      <Command.List class="max-h-48 overflow-y-auto">
        <Command.Empty>No results found.</Command.Empty>
        <Command.Group>
          {#each options as option (option.value)}
            <Command.Item
              value={option.label}
              onSelect={() => {
                const newValue = option.value === value ? "" : option.value;
                value = newValue;
                if (onValueChange) onValueChange(newValue);
                closeAndFocusTrigger(triggerRef.id);
              }}
            >
              <Check
                class={cn(
                  "mr-2 h-4 w-4",
                  value === option.value ? "opacity-100" : "opacity-0"
                )}
              />
              <span class="whitespace-nowrap">{option.label}</span>
            </Command.Item>
          {/each}
        </Command.Group>
      </Command.List>
    </Command.Root>
  </Popover.Content>
</Popover.Root>
