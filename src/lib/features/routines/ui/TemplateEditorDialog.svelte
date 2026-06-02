<script lang="ts">
  import type { RoutineTemplate } from "../models/routine.types";
  import { routineStore } from "../routine.store.svelte";
  import { DAY_LABELS, TEMPLATE_COLORS } from "../routine.utils";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Textarea } from "$lib/components/ui/textarea";
  import { Loader2 } from "lucide-svelte";

  interface Props {
    open?: boolean;
    template?: RoutineTemplate | null;
    onSaved?: () => void;
  }

  let { open = $bindable(false), template = null, onSaved }: Props = $props();

  let name = $state("");
  let description = $state("");
  let color = $state("#6366f1");
  let isDefault = $state(false);
  let scheduleDays = $state<number[]>([0, 1, 2, 3, 4, 5, 6]);
  let saving = $state(false);

  $effect(() => {
    if (open) {
      name = template?.name ?? "";
      description = template?.description ?? "";
      color = template?.color ?? "#6366f1";
      isDefault = template?.is_default === 1;
      const raw = template?.schedule_days;
      if (raw) {
        try {
          scheduleDays = JSON.parse(raw);
        } catch {
          scheduleDays = [0, 1, 2, 3, 4, 5, 6];
        }
      } else {
        scheduleDays = [0, 1, 2, 3, 4, 5, 6];
      }
    }
  });

  function toggleDay(day: number) {
    if (scheduleDays.includes(day)) {
      scheduleDays = scheduleDays.filter((d) => d !== day);
    } else {
      scheduleDays = [...scheduleDays, day].sort((a, b) => a - b);
    }
  }

  async function handleSave() {
    if (!name.trim()) return;
    saving = true;
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        color,
        is_default: isDefault,
        schedule_days: scheduleDays.length === 7 ? null : scheduleDays
      };

      if (template) {
        await routineStore.updateTemplate(template.id, payload);
      } else {
        await routineStore.createTemplate(payload);
      }
      open = false;
      onSaved?.();
    } finally {
      saving = false;
    }
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="sm:max-w-md max-h-[90dvh] overflow-y-auto">
    <Dialog.Header>
      <Dialog.Title>{template ? "Edit template" : "New template"}</Dialog.Title>
      <Dialog.Description>
        Templates define reusable daily schedules. Pick which days each applies.
      </Dialog.Description>
    </Dialog.Header>

    <div class="space-y-4 py-2">
      <div class="space-y-2">
        <Label for="tpl-name">Name</Label>
        <Input id="tpl-name" bind:value={name} placeholder="Weekday focus" />
      </div>

      <div class="space-y-2">
        <Label for="tpl-desc">Description</Label>
        <Textarea id="tpl-desc" bind:value={description} rows={2} placeholder="Optional notes" />
      </div>

      <div class="space-y-2">
        <Label>Color</Label>
        <div class="flex flex-wrap gap-2">
          {#each TEMPLATE_COLORS as c (c)}
            <button
              type="button"
              class="size-8 rounded-full border-2 transition-transform hover:scale-110
                {color === c ? 'border-foreground scale-110' : 'border-transparent'}"
              style="background-color: {c}"
              aria-label="Color {c}"
              onclick={() => (color = c)}
            ></button>
          {/each}
        </div>
      </div>

      <div class="space-y-2">
        <Label>Schedule days</Label>
        <div class="flex flex-wrap gap-1.5">
          {#each DAY_LABELS as label, i (i)}
            <Button
              type="button"
              variant={scheduleDays.includes(i) ? "default" : "outline"}
              size="sm"
              class="h-8 min-w-10 px-2 text-xs"
              onclick={() => toggleDay(i)}
            >
              {label}
            </Button>
          {/each}
        </div>
      </div>

      <label class="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" bind:checked={isDefault} class="rounded border-input" />
        Set as default template
      </label>
    </div>

    <Dialog.Footer class="gap-2 sm:gap-0">
      <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
      <Button disabled={!name.trim() || saving} onclick={handleSave}>
        {#if saving}<Loader2 class="size-4 mr-2 animate-spin" />{/if}
        Save
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
