<script lang="ts">
  import { routineStore } from "../routine.store.svelte";
  import { progressPercent, computeStats } from "../routine.utils";
  import {
    Card,
    CardContent,
    CardHeader,
    CardTitle
  } from "$lib/components/ui/card";
  import { Badge } from "$lib/components/ui/badge";

  const history = $derived(
    routineStore.instances
      .filter((i) => i.date !== routineStore.todayDate)
      .slice(0, 14)
  );

  function templateName(id: string): string {
    return routineStore.templates.find((t) => t.id === id)?.name ?? "Unknown";
  }

  function instanceProgress(instanceId: string, templateId: string): number {
    const actions = routineStore.getActionsForTemplate(templateId);
    const completions = routineStore.completions.filter((c) => c.instance_id === instanceId);
    return progressPercent(computeStats(actions, completions));
  }
</script>

<div class="space-y-4">
  <div>
    <h2 class="text-base font-semibold">Recent days</h2>
    <p class="text-xs sm:text-sm text-muted-foreground">Your routine history from the past two weeks.</p>
  </div>

  {#if history.length === 0}
    <Card>
      <CardContent class="py-10 text-center text-sm text-muted-foreground">
        No history yet. Complete a few days to see your streak here.
      </CardContent>
    </Card>
  {:else}
    <div class="space-y-2">
      {#each history as instance (instance.id)}
        {@const pct = instanceProgress(instance.id, instance.template_id)}
        <Card>
          <CardHeader class="py-3 px-4">
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <CardTitle class="text-sm font-medium">
                  {new Date(instance.date + "T12:00:00").toLocaleDateString(undefined, {
                    weekday: "short",
                    month: "short",
                    day: "numeric"
                  })}
                </CardTitle>
                <p class="text-xs text-muted-foreground truncate">
                  {templateName(instance.template_id)}
                </p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="text-sm font-medium">{pct}%</span>
                <Badge
                  variant={instance.status === "completed" ? "secondary" : "outline"}
                  class="text-[10px] capitalize"
                >
                  {instance.status}
                </Badge>
              </div>
            </div>
            <div class="h-1.5 rounded-full bg-muted mt-2 overflow-hidden">
              <div
                class="h-full rounded-full bg-primary/70"
                style="width: {pct}%"
              ></div>
            </div>
          </CardHeader>
        </Card>
      {/each}
    </div>
  {/if}
</div>
