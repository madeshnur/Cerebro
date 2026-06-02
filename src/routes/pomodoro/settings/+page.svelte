<script lang="ts">
  import { pomodoroStore } from "$lib/features/pomodoro/pomodoro.store.svelte";
  import { SOUND_OPTIONS } from "$lib/features/pomodoro/notification-sounds";
  import { TIMER_ANIMATION_OPTIONS } from "$lib/features/pomodoro/pomodoro.utils";
  import type { SoundType } from "$lib/features/pomodoro/notification-sounds";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Separator } from "$lib/components/ui/separator";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle
  } from "$lib/components/ui/card";
  import { Play, Volume2 } from "lucide-svelte";
  import Header from "$lib/components/Header.svelte";
  import { Combobox } from "$lib/components/ui/combobox/index.js";

  const notifyOptions = [
    { value: 0, label: "Disabled" },
    { value: 30, label: "30 sec before" },
    { value: 60, label: "1 min before" },
    { value: 120, label: "2 min before" },
    { value: 300, label: "5 min before" }
  ];
</script>

<div class="flex flex-col min-h-dvh bg-background">
  <Header title="Pomodoro Settings" showBack={true} />

  <main class="flex-1 overflow-y-auto p-3 sm:p-4 pb-10">
    <div class="max-w-3xl mx-auto w-full space-y-4 sm:space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Durations</CardTitle>
          <CardDescription>Work and break lengths in minutes.</CardDescription>
        </CardHeader>
        <CardContent class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="space-y-2">
            <Label for="work">Work (min)</Label>
            <Input
              id="work"
              type="number"
              min="1"
              max="120"
              value={pomodoroStore.workDuration / 60}
              onchange={(e: Event & { currentTarget: HTMLInputElement }) =>
                pomodoroStore.setWorkDuration(parseInt(e.currentTarget.value) || 25)}
            />
          </div>
          <div class="space-y-2">
            <Label for="short">Short break</Label>
            <Input
              id="short"
              type="number"
              min="1"
              max="60"
              value={pomodoroStore.shortBreakDuration / 60}
              onchange={(e: Event & { currentTarget: HTMLInputElement }) =>
                pomodoroStore.setShortBreakDuration(parseInt(e.currentTarget.value) || 5)}
            />
          </div>
          <div class="space-y-2">
            <Label for="long">Long break</Label>
            <Input
              id="long"
              type="number"
              min="1"
              max="60"
              value={pomodoroStore.longBreakDuration / 60}
              onchange={(e: Event & { currentTarget: HTMLInputElement }) =>
                pomodoroStore.setLongBreakDuration(parseInt(e.currentTarget.value) || 15)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Behavior</CardTitle>
          <CardDescription>Session flow and daily targets.</CardDescription>
        </CardHeader>
        <CardContent class="space-y-4">
          <div class="flex items-center justify-between gap-4">
            <div>
              <Label>Auto-start next timer</Label>
              <p class="text-xs text-muted-foreground">Start break/work automatically after completion.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Auto-start next timer"
              aria-checked={pomodoroStore.autoStart}
              onclick={() => pomodoroStore.toggleAutoStart()}
              class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors
                {pomodoroStore.autoStart ? 'bg-primary' : 'bg-muted'}"
            >
              <span
                class="pointer-events-none block size-5 rounded-full bg-background shadow-lg transition-transform
                  {pomodoroStore.autoStart ? 'translate-x-5' : 'translate-x-0'}"
              ></span>
            </button>
          </div>

          <Separator />

          <div class="flex items-center justify-between gap-4">
            <Label for="goal">Daily goal (sessions)</Label>
            <Input
              id="goal"
              type="number"
              min="1"
              max="24"
              class="w-20"
              value={pomodoroStore.dailyGoal}
              onchange={(e: Event & { currentTarget: HTMLInputElement }) =>
                pomodoroStore.setDailyGoal(parseInt(e.currentTarget.value) || 8)}
            />
          </div>

          <div class="flex items-center justify-between gap-4">
            <Label for="animation">Timer animation</Label>
            <Combobox
              value={pomodoroStore.timerAnimation}
              onValueChange={(val) => pomodoroStore.setTimerAnimation(val as 'classic' | 'wave')}
              options={TIMER_ANIMATION_OPTIONS}
              class="h-9 w-40"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle class="flex items-center gap-2">
            <Volume2 class="size-4" /> Sounds & notifications
          </CardTitle>
        </CardHeader>
        <CardContent class="space-y-4">
          <div class="flex items-center justify-between gap-4">
            <Label>Sound enabled</Label>
            <button
              type="button"
              role="switch"
              aria-label="Sound enabled"
              aria-checked={pomodoroStore.soundEnabled}
              onclick={() => pomodoroStore.setSoundEnabled(!pomodoroStore.soundEnabled)}
              class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors
                {pomodoroStore.soundEnabled ? 'bg-primary' : 'bg-muted'}"
            >
              <span
                class="pointer-events-none block size-5 rounded-full bg-background shadow-lg transition-transform
                  {pomodoroStore.soundEnabled ? 'translate-x-5' : 'translate-x-0'}"
              ></span>
            </button>
          </div>

          {#if pomodoroStore.soundEnabled}
            <div class="flex items-center gap-3">
              <Label class="shrink-0 w-24">Volume</Label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={pomodoroStore.soundVolume}
                onchange={(e: Event & { currentTarget: HTMLInputElement }) =>
                  pomodoroStore.setSoundVolume(parseFloat(e.currentTarget.value))}
                class="flex-1 h-2 accent-primary"
              />
              <span class="text-xs tabular-nums w-10 text-right">{Math.round(pomodoroStore.soundVolume * 100)}%</span>
            </div>

            <div class="flex items-center justify-between gap-2">
              <Label>Complete sound</Label>
              <div class="flex items-center gap-2">
                <Combobox
                  value={pomodoroStore.soundComplete}
                  onValueChange={(val) => pomodoroStore.setSoundComplete(val as SoundType)}
                  options={SOUND_OPTIONS.map(s => ({ value: s.id, label: s.name }))}
                  class="h-9 w-40"
                />
                <Button
                  variant="outline"
                  size="icon-sm"
                  class="size-9"
                  disabled={pomodoroStore.soundComplete === "none"}
                  onclick={() => pomodoroStore.previewSound(pomodoroStore.soundComplete)}
                  aria-label="Preview complete sound"
                >
                  <Play class="size-4" />
                </Button>
              </div>
            </div>

            <div class="flex items-center justify-between gap-2">
              <Label>Warning sound</Label>
              <div class="flex items-center gap-2">
                <Combobox
                  value={pomodoroStore.soundWarning}
                  onValueChange={(val) => pomodoroStore.setSoundWarning(val as SoundType)}
                  options={SOUND_OPTIONS.map(s => ({ value: s.id, label: s.name }))}
                  class="h-9 w-40"
                />
                <Button
                  variant="outline"
                  size="icon-sm"
                  class="size-9"
                  disabled={pomodoroStore.soundWarning === "none"}
                  onclick={() => pomodoroStore.previewSound(pomodoroStore.soundWarning)}
                  aria-label="Preview warning sound"
                >
                  <Play class="size-4" />
                </Button>
              </div>
            </div>
          {/if}

          <Separator />

          <div class="flex items-center justify-between gap-4">
            <Label>Notify on complete</Label>
            <button
              type="button"
              role="switch"
              aria-label="Notify on complete"
              aria-checked={pomodoroStore.notifyOnComplete}
              onclick={() => pomodoroStore.setNotifyOnComplete(!pomodoroStore.notifyOnComplete)}
              class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors
                {pomodoroStore.notifyOnComplete ? 'bg-primary' : 'bg-muted'}"
            >
              <span
                class="pointer-events-none block size-5 rounded-full bg-background shadow-lg transition-transform
                  {pomodoroStore.notifyOnComplete ? 'translate-x-5' : 'translate-x-0'}"
              ></span>
            </button>
          </div>

          <div class="flex items-center justify-between gap-4">
            <Label for="notify-before">Notify before end</Label>
            <Combobox
              value={pomodoroStore.notifyBefore?.toString() ?? "0"}
              onValueChange={(val) => pomodoroStore.setNotifyBefore(parseInt(val))}
              options={notifyOptions.map(o => ({ value: o.value.toString(), label: o.label }))}
              class="h-9 w-40"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  </main>
</div>
