<script lang="ts">
  import type { ActiveActionView } from "../models/routine.types";
  import { groupOverlappingActions, formatTimeRange } from "../routine.utils";
  import RoutineActionCard from "./RoutineActionCard.svelte";
  import { Badge } from "$lib/components/ui/badge";
  import { Clock, Layers } from "lucide-svelte";

  interface Props {
    actions: ActiveActionView[];
    onComplete: (actionId: string) => void;
    onSkip: (actionId: string) => void;
    onUndo: (actionId: string) => void;
  }

  let { actions, onComplete, onSkip, onUndo }: Props = $props();

  const groups = $derived(groupOverlappingActions(actions));
</script>

<div class="relative space-y-4">
  {#if actions.length === 0}
    <p class="text-sm text-muted-foreground text-center py-8">
      No actions in this routine yet. Add some from the Templates tab.
    </p>
  {:else}
    <div class="absolute left-[1.125rem] top-2 bottom-2 w-px bg-border hidden sm:block"></div>
    {#each groups as group (group.key)}
      {@const isMulti = group.actions.length > 1}
      {@const anyActive = group.actions.some((a) => a.isActive)}
      <div class="relative sm:pl-10">
        <div
          class="absolute left-3 top-5 size-2.5 rounded-full border-2 border-background hidden sm:block
            {anyActive
            ? 'bg-primary ring-4 ring-primary/20'
            : group.actions.every((a) => a.isCompleted)
              ? 'bg-green-500'
              : group.actions.every((a) => a.isSkipped)
                ? 'bg-muted-foreground/40'
                : 'bg-muted-foreground/20'}"
        ></div>

        <div class="space-y-2">
          <div class="flex items-center gap-2 px-0.5">
            <Clock class="size-3.5 text-muted-foreground shrink-0" />
            <span class="text-xs font-medium text-muted-foreground">
              {formatTimeRange({
                time_start: group.rangeStart,
                time_end: group.rangeEnd,
                duration_minutes: null
              })}
            </span>
            {#if isMulti}
              <Badge variant="outline" class="text-[10px] gap-0.5">
                <Layers class="size-3" />
                {group.actions.length} parallel
              </Badge>
            {/if}
          </div>

          <div
            class={isMulti
              ? "grid gap-2 sm:grid-cols-2"
              : "space-y-0"}
          >
            {#each group.actions as action (action.id)}
              <RoutineActionCard
                {action}
                compact={isMulti}
                onComplete={() => onComplete(action.id)}
                onSkip={() => onSkip(action.id)}
                onUndo={() => onUndo(action.id)}
              />
            {/each}
          </div>
        </div>
      </div>
    {/each}
  {/if}
</div>
