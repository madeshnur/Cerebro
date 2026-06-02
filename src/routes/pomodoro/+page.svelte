<script lang="ts">
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import { resolve } from "$app/paths";
  import FocusWidget from "$lib/features/pomodoro/ui/FocusWidget.svelte";
  import { pomodoroStore } from "$lib/features/pomodoro/pomodoro.store.svelte";
  import { taskStore } from "$lib/features/tasks/task.store.svelte";
  import { selectFocusTask, startFocusForTask } from "$lib/features/pomodoro/pomodoro-task.actions";
  import { Settings } from "lucide-svelte";
  import Header from "$lib/components/Header.svelte";

  let handledTaskParam = $state(false);

  async function applyTaskFromUrl(taskId: string, autoStart: boolean) {
    const task = taskStore.tasks.find((t) => t.id === taskId);
    if (!task || task.status_type === "done") return;

    if (autoStart) {
      await startFocusForTask(taskId);
    } else {
      await selectFocusTask(taskId);
    }
  }

  $effect(() => {
    // Only init if we haven't handled it yet.
    if (!handledTaskParam && page.url.searchParams.has("task")) {
      const taskId = page.url.searchParams.get("task");
      const autoStart = page.url.searchParams.get("start") === "1";
      
      if (taskId) {
        // Wait for store initialization
        if (taskStore.tasks.length > 0) {
          applyTaskFromUrl(taskId, autoStart);
          handledTaskParam = true;
          // Clean up URL
          const newUrl = new URL(page.url);
          newUrl.searchParams.delete("task");
          newUrl.searchParams.delete("start");
          replaceState(newUrl, {});
        }
      }
    }
  });

  $effect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
  });
</script>

<div class="flex flex-col h-dvh max-h-dvh bg-background">
  <Header 
    title="Focus Timer" 
    showBack={true} 
    showHome={true}
    dropdownActions={[
      { label: "Settings", icon: Settings, href: "/pomodoro/settings" }
    ]}
  />

  <main class="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
    <div class="max-w-5xl mx-auto w-full h-full min-h-[min(100%,580px)]">
      <FocusWidget />
    </div>
  </main>
</div>
