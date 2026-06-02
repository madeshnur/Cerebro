<script lang="ts">
  import type { RoutineAction } from "../models/routine.types";
  import { routineStore } from "../routine.store.svelte";
  import {
    ACTION_TYPE_OPTIONS,
    PRIORITY_OPTIONS,
    computeDurationMinutes,
    isOvernightTimeRange,
    isValidTimeRange,
    resolveActionEndTime,
    formatMinutesDuration
  } from "../routine.utils";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Textarea } from "$lib/components/ui/textarea";
  import { Loader2 } from "lucide-svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";

  interface Props {
    open?: boolean;
    templateId: string;
    action?: RoutineAction | null;
    presetTimeStart?: string;
    presetTimeEnd?: string;
    onSaved?: () => void;
  }

  let {
    open = $bindable(false),
    templateId,
    action = null,
    presetTimeStart,
    presetTimeEnd,
    onSaved
  }: Props = $props();

  let title = $state("");
  let description = $state("");
  let timeStart = $state("09:00");
  let timeEnd = $state("09:30");
  let actionType = $state("custom");
  let priority = $state("medium");
  let required = $state(true);
  let targetQty = $state<number | "">("");
  let saving = $state(false);
  let rangeError = $state<string | null>(null);

  const durationPreview = $derived.by(() => {
    if (!isValidTimeRange(timeStart, timeEnd)) return null;
    return computeDurationMinutes(timeStart, timeEnd);
  });

  const isOvernight = $derived(isOvernightTimeRange(timeStart, timeEnd) && isValidTimeRange(timeStart, timeEnd));

  $effect(() => {
    if (open) {
      title = action?.title ?? "";
      description = action?.description ?? "";
      timeStart = action?.time_start ?? presetTimeStart ?? "09:00";
      timeEnd =
        action?.time_end ??
        (action ? resolveActionEndTime(action) : presetTimeEnd ?? "09:30");
      actionType = action?.action_type ?? "custom";
      priority = action?.priority ?? "medium";
      required = action ? action.required === 1 : true;
      targetQty = action?.target_qty ?? "";
      rangeError = null;
    }
  });

  function validateRange(): boolean {
    if (!isValidTimeRange(timeStart, timeEnd)) {
      rangeError = "Start and end time cannot be the same";
      return false;
    }
    rangeError = null;
    return true;
  }

  async function handleSave() {
    if (!title.trim() || !validateRange()) return;
    saving = true;
    try {
      const duration = computeDurationMinutes(timeStart, timeEnd);
      const payload = {
        template_id: templateId,
        title: title.trim(),
        description: description.trim() || null,
        time_start: timeStart,
        time_end: timeEnd,
        duration_minutes: duration,
        action_type: actionType,
        priority,
        required,
        target_qty: targetQty === "" ? null : Number(targetQty),
        sort_order: action?.sort_order ?? routineStore.getActionsForTemplate(templateId).length
      };

      if (action) {
        await routineStore.updateAction(action.id, payload);
      } else {
        await routineStore.createAction(payload);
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
      <Dialog.Title>{action ? "Edit action" : "Add action"}</Dialog.Title>
      <Dialog.Description>
        Set a time range and priority. Use an end time earlier than start for overnight blocks (e.g. sleep 9 PM – 6 AM).
      </Dialog.Description>
    </Dialog.Header>

    <div class="space-y-4 py-2">
      <div class="space-y-2">
        <Label for="act-title">Title</Label>
        <Input id="act-title" bind:value={title} placeholder="Deep focus block" />
      </div>

      <div class="space-y-2">
        <Label>Time range</Label>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label for="act-start" class="text-xs text-muted-foreground">Start</Label>
            <Input
              id="act-start"
              type="time"
              bind:value={timeStart}
              onchange={() => validateRange()}
            />
          </div>
          <div class="space-y-1.5">
            <Label for="act-end" class="text-xs text-muted-foreground">End</Label>
            <Input
              id="act-end"
              type="time"
              bind:value={timeEnd}
              onchange={() => validateRange()}
            />
          </div>
        </div>
        {#if rangeError}
          <p class="text-xs text-destructive">{rangeError}</p>
        {:else if durationPreview}
          <p class="text-xs text-muted-foreground">
            {#if isOvernight}
              Overnight · {formatMinutesDuration(durationPreview)} · ends next day
            {:else}
              {durationPreview} min block
            {/if}
          </p>
        {/if}
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="space-y-2">
          <Label for="act-type">Type</Label>
          <Combobox 
            bind:value={actionType} 
            options={ACTION_TYPE_OPTIONS}
            class="h-9 w-full"
          />
        </div>
        <div class="space-y-2">
          <Label for="act-priority">Priority</Label>
          <Combobox 
            bind:value={priority} 
            options={PRIORITY_OPTIONS}
            class="h-9 w-full"
          />
        </div>
      </div>

      <div class="space-y-2">
        <Label for="act-desc">Description</Label>
        <Textarea id="act-desc" bind:value={description} rows={2} />
      </div>

      <div class="space-y-2">
        <Label for="act-qty">Target quantity (optional)</Label>
        <Input id="act-qty" type="number" min="0" bind:value={targetQty} placeholder="e.g. 4 pomodoros" />
      </div>

      <label class="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" bind:checked={required} class="rounded border-input" />
        Required for day completion
      </label>
    </div>

    <Dialog.Footer class="gap-2 sm:gap-0">
      <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
      <Button disabled={!title.trim() || saving || !!rangeError} onclick={handleSave}>
        {#if saving}<Loader2 class="size-4 mr-2 animate-spin" />{/if}
        Save
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
