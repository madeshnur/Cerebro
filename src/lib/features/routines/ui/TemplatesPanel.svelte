<script lang="ts">
  import type { RoutineAction, RoutineTemplate } from "../models/routine.types";
  import { routineStore } from "../routine.store.svelte";
  import {
    formatScheduleDays,
    formatTimeRange,
    groupOverlappingActions,
    PRIORITY_OPTIONS
  } from "../routine.utils";
  import TemplateEditorDialog from "./TemplateEditorDialog.svelte";
  import ActionEditorDialog from "./ActionEditorDialog.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle
  } from "$lib/components/ui/card";
  import {
    Plus,
    Pencil,
    Trash2,
    Star,
    Clock,
    ChevronDown,
    ChevronUp,
    Layers
  } from "lucide-svelte";

  let templateDialogOpen = $state(false);
  let actionDialogOpen = $state(false);
  let editingTemplate = $state<RoutineTemplate | null>(null);
  let editingAction = $state<RoutineAction | null>(null);
  let actionTemplateId = $state("");
  let actionPresetStart = $state<string | undefined>(undefined);
  let actionPresetEnd = $state<string | undefined>(undefined);
  let expandedId = $state<string | null>(null);

  function priorityVariant(priority: string) {
    if (priority === "critical") return "destructive";
    if (priority === "high") return "default";
    return "secondary";
  }

  function priorityLabel(priority: string) {
    return PRIORITY_OPTIONS.find((p) => p.value === priority)?.label ?? priority;
  }

  function openNewTemplate() {
    editingTemplate = null;
    templateDialogOpen = true;
  }

  function openEditTemplate(t: RoutineTemplate) {
    editingTemplate = t;
    templateDialogOpen = true;
  }

  function openNewAction(
    templateId: string,
    preset?: { time_start?: string; time_end?: string }
  ) {
    actionTemplateId = templateId;
    editingAction = null;
    actionPresetStart = preset?.time_start;
    actionPresetEnd = preset?.time_end;
    actionDialogOpen = true;
  }

  function openEditAction(templateId: string, action: RoutineAction) {
    actionTemplateId = templateId;
    editingAction = action;
    actionPresetStart = undefined;
    actionPresetEnd = undefined;
    actionDialogOpen = true;
  }

  async function deleteTemplate(id: string) {
    if (!confirm("Delete this template and all its actions?")) return;
    await routineStore.deleteTemplate(id);
    if (expandedId === id) expandedId = null;
  }

  async function deleteAction(id: string) {
    if (!confirm("Delete this action?")) return;
    await routineStore.deleteAction(id);
  }

  function toggleExpand(id: string) {
    expandedId = expandedId === id ? null : id;
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between gap-3">
    <div>
      <h2 class="text-base font-semibold">Routine templates</h2>
      <p class="text-xs sm:text-sm text-muted-foreground">
        Schedule actions with time ranges and priorities. Overlapping windows are supported.
      </p>
    </div>
    <Button size="sm" onclick={openNewTemplate}>
      <Plus class="size-4 mr-1" />
      New
    </Button>
  </div>

  {#if routineStore.templates.length === 0}
    <Card>
      <CardContent class="py-10 text-center text-sm text-muted-foreground">
        No templates yet. Create your first routine schedule.
      </CardContent>
    </Card>
  {:else}
    <div class="space-y-3">
      {#each routineStore.templates as template (template.id)}
        {@const actions = routineStore.getActionsForTemplate(template.id)}
        {@const groups = groupOverlappingActions(actions)}
        <Card class="overflow-hidden {template.active === 0 ? 'opacity-60' : ''}">
          <CardHeader class="pb-2 cursor-pointer" onclick={() => toggleExpand(template.id)}>
            <div class="flex items-start gap-3">
              <div
                class="size-10 rounded-xl shrink-0 flex items-center justify-center"
                style="background-color: {template.color}20"
              >
                <div class="size-4 rounded-full" style="background-color: {template.color}"></div>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <CardTitle class="text-base">{template.name}</CardTitle>
                  {#if template.is_default === 1}
                    <Badge variant="secondary" class="text-[10px] gap-0.5">
                      <Star class="size-3" />
                      Default
                    </Badge>
                  {/if}
                  {#if template.active === 0}
                    <Badge variant="outline" class="text-[10px]">Inactive</Badge>
                  {/if}
                </div>
                <CardDescription class="mt-0.5">
                  {formatScheduleDays(template.schedule_days)} · {actions.length} actions · {groups.length} time blocks
                </CardDescription>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  class="size-8"
                  onclick={(e: MouseEvent) => {
                    e.stopPropagation();
                    openEditTemplate(template);
                  }}
                >
                  <Pencil class="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  class="size-8 text-destructive"
                  onclick={(e: MouseEvent) => {
                    e.stopPropagation();
                    deleteTemplate(template.id);
                  }}
                >
                  <Trash2 class="size-4" />
                </Button>
                {#if expandedId === template.id}
                  <ChevronUp class="size-4 text-muted-foreground" />
                {:else}
                  <ChevronDown class="size-4 text-muted-foreground" />
                {/if}
              </div>
            </div>
          </CardHeader>

          {#if expandedId === template.id}
            <CardContent class="pt-0 space-y-3 border-t">
              {#if template.description}
                <p class="text-sm text-muted-foreground pt-3">{template.description}</p>
              {/if}

              <div class="flex justify-end">
                <Button variant="outline" size="sm" onclick={() => openNewAction(template.id)}>
                  <Plus class="size-3.5 mr-1" />
                  Add action
                </Button>
              </div>

              {#if actions.length === 0}
                <p class="text-sm text-muted-foreground text-center py-4">No actions yet.</p>
              {:else}
                <div class="space-y-3">
                  {#each groups as group (group.key)}
                    {@const isMulti = group.actions.length > 1}
                    <div class="rounded-lg border bg-muted/20 overflow-hidden">
                      <div class="flex items-center justify-between gap-2 px-3 py-2 border-b bg-muted/40">
                        <div class="flex items-center gap-2 min-w-0">
                          <Clock class="size-3.5 text-muted-foreground shrink-0" />
                          <span class="text-xs font-medium truncate">
                            {formatTimeRange({
                              time_start: group.rangeStart,
                              time_end: group.rangeEnd,
                              duration_minutes: null
                            })}
                          </span>
                          {#if isMulti}
                            <Badge variant="outline" class="text-[10px] gap-0.5 shrink-0">
                              <Layers class="size-3" />
                              {group.actions.length}
                            </Badge>
                          {/if}
                        </div>
                        {#if isMulti}
                          <Button
                            variant="ghost"
                            size="sm"
                            class="h-7 text-xs shrink-0"
                            onclick={() =>
                              openNewAction(template.id, {
                                time_start: group.rangeStart,
                                time_end: group.rangeEnd
                              })}
                          >
                            <Plus class="size-3 mr-1" />
                            Add here
                          </Button>
                        {/if}
                      </div>
                      <ul class="divide-y">
                        {#each group.actions as action (action.id)}
                          <li class="flex items-center gap-3 px-3 py-2.5 text-sm bg-background/50">
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center gap-2 flex-wrap">
                                <p class="font-medium truncate">{action.title}</p>
                                <Badge
                                  variant={priorityVariant(action.priority)}
                                  class="text-[10px] capitalize shrink-0"
                                >
                                  {priorityLabel(action.priority)}
                                </Badge>
                                {#if action.required === 0}
                                  <Badge variant="outline" class="text-[10px]">Optional</Badge>
                                {/if}
                              </div>
                              <p class="text-xs text-muted-foreground mt-0.5">
                                {formatTimeRange(action)}
                                · <span class="capitalize">{action.action_type}</span>
                              </p>
                            </div>
                            <div class="flex gap-1 shrink-0">
                              <Button
                                variant="ghost"
                                size="icon"
                                class="size-7"
                                onclick={() => openEditAction(template.id, action)}
                              >
                                <Pencil class="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                class="size-7 text-destructive"
                                onclick={() => deleteAction(action.id)}
                              >
                                <Trash2 class="size-3.5" />
                              </Button>
                            </div>
                          </li>
                        {/each}
                      </ul>
                    </div>
                  {/each}
                </div>
              {/if}
            </CardContent>
          {/if}
        </Card>
      {/each}
    </div>
  {/if}
</div>

<TemplateEditorDialog bind:open={templateDialogOpen} template={editingTemplate} />
<ActionEditorDialog
  bind:open={actionDialogOpen}
  templateId={actionTemplateId}
  action={editingAction}
  presetTimeStart={actionPresetStart}
  presetTimeEnd={actionPresetEnd}
/>
