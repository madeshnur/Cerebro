<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { learnStore } from "$lib/features/learn/learn.store.svelte";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { 
    MessageSquare, 
    BookOpen, 
    Trophy, 
    Sparkles, 
    ArrowRight, 
    LogOut,
    CheckCircle,
    Star,
    Lock,
    Unlock,
    RotateCcw,
    Gamepad2,
    Play,
    Loader2,
    Calendar,
    ChevronDown,
    ChevronUp,
    ShieldAlert,
    BrainCircuit
  } from "lucide-svelte";

  // Form settings for onboarding
  let skillName = $state("");
  let level = $state("beginner");
  let duration = $state(5);
  let selectedModes = $state<string[]>(["chat", "puzzle", "game"]);
  let specialNotes = $state("");

  // Loading and Error states
  let isGenerating = $state(false);
  let generationError = $state("");
  
  // UI states
  let expandedLessonId = $state<string | null>(null);

  // Loading animation messages
  let loadingMessageIndex = $state(0);
  const loadingMessages = [
    "Analyzing profile age, learning stage & interests...",
    "Brainstorming interactive daily lesson concepts...",
    "Generating custom word exercises & challenges...",
    "Weaving choice-based adventure storylines...",
    "Structuring day-by-day learning progression...",
    "Preparing AI grading guidelines & personalized context...",
    "Reviewing and finalizing your custom curriculum..."
  ];

  let intervalId: any;
  $effect(() => {
    if (isGenerating) {
      loadingMessageIndex = 0;
      intervalId = setInterval(() => {
        loadingMessageIndex = (loadingMessageIndex + 1) % loadingMessages.length;
      }, 3000);
    } else {
      if (intervalId) clearInterval(intervalId);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  });

  // Redirect if no profile is active
  onMount(async () => {
    await learnStore.init();
    // Clear selected lesson when returning to the hub
    await learnStore.selectLesson(null);
    if (!learnStore.activeProfile) {
      void goto("/learn");
    }
  });

  async function handleExitProfile() {
    await learnStore.selectProfile(null);
    void goto("/learn");
  }

  async function handleBuildCourse() {
    if (!skillName.trim()) {
      generationError = "Please enter what you want to learn.";
      return;
    }
    if (selectedModes.length === 0) {
      generationError = "Please select at least one learning mode.";
      return;
    }
    if (!learnStore.apiKey) {
      generationError = "API Key is required to construct the course. Please return to the profile selection and enter your API Key.";
      return;
    }

    generationError = "";
    isGenerating = true;
    try {
      await learnStore.generateCourse(
        skillName.trim(),
        level,
        duration,
        selectedModes,
        specialNotes.trim()
      );
    } catch (err: any) {
      console.error(err);
      generationError = err.message || "Failed to generate course. Please verify your OpenRouter key and try again.";
    } finally {
      isGenerating = false;
    }
  }

  async function handleResetCourse() {
    if (confirm("Are you sure you want to delete this course and all its lessons? This cannot be undone.")) {
      const db = await import("$lib/db/index").then(m => m.getDb());
      if (learnStore.activeCourse) {
        await db.learn_courses.delete(learnStore.activeCourse.id);
        await db.learn_lessons.where("course_id").equals(learnStore.activeCourse.id).delete();
      }
      if (learnStore.activeProfile) {
        await learnStore.loadProfileData(learnStore.activeProfile.id);
      }
    }
  }

  async function startLesson(lessonId: string) {
    await learnStore.selectLesson(lessonId);
    void goto("/learn/lesson");
  }

  function toggleFeedback(lessonId: string) {
    if (expandedLessonId === lessonId) {
      expandedLessonId = null;
    } else {
      expandedLessonId = lessonId;
    }
  }

  // Derived progress stats
  const completedLessons = $derived(learnStore.courseLessons.filter(l => l.status === 'completed'));
  const progressPercent = $derived(
    learnStore.courseLessons.length > 0 
      ? Math.round((completedLessons.length / learnStore.courseLessons.length) * 100)
      : 0
  );

  const activeLesson = $derived(
    learnStore.courseLessons.find(l => l.status === 'unlocked') || 
    learnStore.courseLessons.find(l => l.status === 'locked' && l.day_number === completedLessons.length + 1)
  );

  function getModeIcon(mode: string) {
    switch (mode) {
      case 'chat': return MessageSquare;
      case 'puzzle': return Sparkles;
      case 'game':
      case 'story': return Gamepad2;
      case 'video': return Play;
      default: return BookOpen;
    }
  }

  function getModeLabel(mode: string) {
    switch (mode) {
      case 'chat': return 'Interactive Chat';
      case 'puzzle': return 'Phonics & Word Puzzle';
      case 'game':
      case 'story': return 'Story Quest';
      case 'video': return 'Video Lesson';
      default: return mode;
    }
  }
</script>

<svelte:head>
  <title>Learning Hub - Cerebro Learn</title>
</svelte:head>

<Header title="Learning Hub" showBack={true} backUrl="/learn">
  {#snippet customActions()}
    <Button variant="ghost" size="sm" onclick={handleExitProfile} class="gap-1.5 text-muted-foreground hover:text-foreground">
      <LogOut class="size-4" /> <span class="hidden sm:inline">Exit Profile</span>
    </Button>
  {/snippet}
</Header>

{#if learnStore.activeProfile}
  <div class="min-h-[calc(100vh-3.5rem)] bg-gradient-to-b from-primary/5 via-background to-background px-4 py-8">
    <div class="max-w-4xl mx-auto space-y-8">
      
      <!-- Profile Welcome & Stats -->
      <div class="bg-card border rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-center md:justify-between gap-6 relative overflow-hidden">
        <div class="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent pointer-events-none"></div>
        
        <div class="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left relative z-10">
          <div class="size-16 rounded-2xl bg-primary/10 flex items-center justify-center text-4xl shadow-inner animate-pulse">
            {learnStore.activeProfile.avatar}
          </div>
          <div class="space-y-1">
            <div class="flex items-center justify-center sm:justify-start gap-2">
              <h2 class="text-2xl font-bold">{learnStore.activeProfile.name}</h2>
              <Badge variant="outline" class="capitalize">{learnStore.activeProfile.age_group}</Badge>
            </div>
            <p class="text-xs text-muted-foreground">
              Interests: {learnStore.activeProfile.interests.join(", ") || "None selected"}
            </p>
          </div>
        </div>

        <!-- Mini Stats Summary -->
        <div class="flex gap-4 sm:gap-6 relative z-10 w-full sm:w-auto justify-center md:justify-end">
          <div class="bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3 text-center min-w-[80px]">
            <div class="flex justify-center items-center gap-0.5 text-amber-500 font-bold text-lg">
              <Star class="size-4 fill-amber-500" />
              {learnStore.activeProfile.points}
            </div>
            <p class="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Stars Earned</p>
          </div>

          <div class="bg-primary/10 border border-primary/20 rounded-xl px-4 py-3 text-center min-w-[80px]">
            <div class="text-primary font-bold text-lg">
              {learnStore.achievements.length}
            </div>
            <p class="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Badges</p>
          </div>
        </div>
      </div>

      <!-- NO ACTIVE COURSE: SHOW ONBOARDING WIZARD -->
      {#if !learnStore.activeCourse}
        {#if isGenerating}
          <Card class="border-primary/20 shadow-xl overflow-hidden py-16 px-6 text-center space-y-6 bg-card/60 backdrop-blur-md">
            <div class="flex flex-col items-center justify-center space-y-4">
              <div class="relative">
                <div class="size-20 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <BrainCircuit class="size-10 animate-spin" />
                </div>
                <div class="absolute -top-1 -right-1 bg-amber-500 text-white rounded-full p-1.5 animate-bounce">
                  <Sparkles class="size-4" />
                </div>
              </div>
              
              <h3 class="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                Designing your Learning Path
              </h3>
              
              <div class="max-w-md text-sm text-muted-foreground font-medium animate-pulse py-2">
                {loadingMessages[loadingMessageIndex]}
              </div>

              <div class="w-64 bg-secondary h-2.5 rounded-full overflow-hidden">
                <div class="bg-gradient-to-r from-primary to-purple-600 h-full w-2/3 rounded-full animate-[shimmer_2s_infinite] bg-[length:200%_100%]"></div>
              </div>
              
              <p class="text-xs text-muted-foreground pt-4">
                This takes about 10-15 seconds. Hold tight while the AI builds your daily lessons!
              </p>
            </div>
          </Card>
        {:else}
          <Card class="border-2 border-primary/20 shadow-lg overflow-hidden">
            <CardHeader class="bg-gradient-to-r from-primary/10 to-indigo-500/10 border-b pb-6">
              <div class="flex items-center gap-3">
                <div class="p-2.5 rounded-xl bg-primary text-primary-foreground shadow-md">
                  <BrainCircuit class="size-6 animate-pulse" />
                </div>
                <div>
                  <CardTitle class="text-xl sm:text-2xl">AI Course Builder & Syllabus Planner</CardTitle>
                  <CardDescription class="text-xs sm:text-sm">
                    Answer a few basic questions and let AI construct a tailored, day-by-day learning path.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent class="p-6 space-y-6">
              {#if generationError}
                <div class="bg-destructive/10 border border-destructive/20 rounded-xl p-4 flex gap-3 text-destructive items-start">
                  <ShieldAlert class="size-5 shrink-0 mt-0.5" />
                  <div class="space-y-1">
                    <h5 class="font-bold text-sm">Generation Error</h5>
                    <p class="text-xs text-destructive-foreground/90 leading-relaxed">{generationError}</p>
                  </div>
                </div>
              {/if}

              {#if !learnStore.apiKey}
                <div class="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex gap-3 text-amber-700 dark:text-amber-300 items-start">
                  <ShieldAlert class="size-5 shrink-0 mt-0.5" />
                  <div class="space-y-1">
                    <h5 class="font-bold text-sm">OpenRouter Key Required</h5>
                    <p class="text-xs leading-relaxed">
                      Please enter your API Key under <span class="font-semibold">AI Settings</span> on the learner profile select screen first before designing courses.
                    </p>
                  </div>
                </div>
              {/if}

              <!-- Questionnaire Form -->
              <div class="space-y-5">
                <!-- Skill input -->
                <div class="space-y-2">
                  <Label for="skill" class="text-sm font-bold">What skill or subject do you want to master?</Label>
                  <Input
                    id="skill"
                    placeholder="e.g. Basic Math, Phonics and Reading, Introductory French, Logic Puzzles"
                    bind:value={skillName}
                    class="border-primary/20 focus:border-primary text-base"
                    disabled={!learnStore.apiKey}
                  />
                  <p class="text-[10px] text-muted-foreground">
                    Be specific for better results (e.g. "Phonics & 3-5 letter words" instead of just "Reading").
                  </p>
                </div>

                <!-- Level input -->
                <div class="space-y-2">
                  <Label class="text-sm font-bold">What is your current stage/level?</Label>
                  <div class="grid grid-cols-3 gap-3">
                    {#each [
                      { id: 'beginner', title: 'Beginner', desc: 'Starting from level 1 / basics', emoji: '👶' },
                      { id: 'intermediate', title: 'Intermediate', desc: 'Strengthening foundations', emoji: '🧗' },
                      { id: 'advanced', title: 'Advanced', desc: 'Tackling complex challenges', emoji: '🎓' }
                    ] as lvl}
                      <button
                        type="button"
                        onclick={() => level = lvl.id}
                        disabled={!learnStore.apiKey}
                        class="flex flex-col items-center p-3 text-center border-2 rounded-xl transition-all duration-200 {level === lvl.id ? 'border-primary bg-primary/5 text-primary scale-[1.02] shadow-sm' : 'border-muted hover:border-muted-foreground/30 hover:bg-muted/10'} disabled:opacity-50"
                      >
                        <span class="text-2xl mb-1">{lvl.emoji}</span>
                        <span class="font-bold text-xs sm:text-sm">{lvl.title}</span>
                        <span class="text-[9px] text-muted-foreground hidden sm:inline-block mt-0.5 leading-snug">{lvl.desc}</span>
                      </button>
                    {/each}
                  </div>
                </div>

                <div class="grid sm:grid-cols-2 gap-6">
                  <!-- Duration Selection -->
                  <div class="space-y-2">
                    <Label for="duration-select" class="text-sm font-bold flex items-center gap-1.5">
                      <Calendar class="size-4 text-primary" /> Learning Plan Duration
                    </Label>
                    <div class="flex gap-2">
                      {#each [3, 5, 10] as preset}
                        <Button
                          type="button"
                          variant={duration === preset ? 'default' : 'outline'}
                          size="sm"
                          onclick={() => duration = preset}
                          disabled={!learnStore.apiKey}
                          class="flex-1"
                        >
                          {preset} Days
                        </Button>
                      {/each}
                    </div>
                    <div class="flex items-center gap-2 pt-1">
                      <span class="text-xs text-muted-foreground shrink-0">Custom days (1-30):</span>
                      <Input
                        type="number"
                        min="1"
                        max="30"
                        bind:value={duration}
                        disabled={!learnStore.apiKey}
                        class="h-8 w-20 text-center"
                      />
                    </div>
                  </div>

                  <!-- Modes checkbox selector -->
                  <div class="space-y-2">
                    <Label class="text-sm font-bold">Preferred Learning Modes</Label>
                    <div class="grid grid-cols-2 gap-2">
                      {#each [
                        { id: 'chat', label: '💬 Dialogue Chat', desc: 'Talk with AI tutor' },
                        { id: 'puzzle', label: '🧩 Phonics & Puzzles', desc: 'Interact with letters/logic' },
                        { id: 'game', label: '🎮 Choice RPG Story', desc: 'CYOA adventure' },
                        { id: 'video', label: '📺 Video Exploration', desc: 'Learn from curated videos' }
                      ] as mode}
                        <label
                          class="flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer hover:bg-muted/10 transition-colors {selectedModes.includes(mode.id) ? 'bg-primary/5 border-primary/30' : 'bg-card'}"
                        >
                          <input
                            type="checkbox"
                            value={mode.id}
                            disabled={!learnStore.apiKey}
                            checked={selectedModes.includes(mode.id)}
                            onchange={(e) => {
                              if (e.currentTarget.checked) {
                                selectedModes.push(mode.id);
                              } else {
                                selectedModes = selectedModes.filter(m => m !== mode.id);
                              }
                            }}
                            class="mt-1 rounded text-primary focus:ring-primary size-4"
                          />
                          <div class="space-y-0.5">
                            <span class="text-xs font-bold block">{mode.label}</span>
                            <span class="text-[9px] text-muted-foreground block leading-tight">{mode.desc}</span>
                          </div>
                        </label>
                      {/each}
                    </div>
                  </div>
                </div>

                <!-- Special instructions -->
                <div class="space-y-2">
                  <Label for="notes" class="text-sm font-bold">Special Requests / Parent Notes (Optional)</Label>
                  <textarea
                    id="notes"
                    placeholder="e.g. 'Focus heavily on phonics and basic 3-5 letter words for a 5-year-old', 'Emphasize speaking pronunciation', or 'I want to focus on space and ocean vocabulary.'"
                    bind:value={specialNotes}
                    disabled={!learnStore.apiKey}
                    rows="3"
                    class="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 border-primary/20 focus:border-primary"
                  ></textarea>
                </div>
              </div>

              <Button
                onclick={handleBuildCourse}
                disabled={isGenerating || !skillName.trim() || selectedModes.length === 0 || !learnStore.apiKey}
                class="w-full h-11 text-base font-bold gap-2 bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/95 hover:to-indigo-600/95 shadow-md shadow-primary/10 transition-all duration-300"
              >
                Build My Custom Course 🚀
              </Button>
            </CardContent>
          </Card>
        {/if}
      {/if}

      <!-- COURSE ACTIVE: SHOW SYLLABUS & LESSONS TIMELINE -->
      {#if learnStore.activeCourse}
        <!-- Active Course Card -->
        <Card class="border-2 border-primary/20 shadow-md overflow-hidden relative">
          <div class="absolute inset-0 bg-gradient-to-r from-primary/5 to-indigo-500/5 pointer-events-none"></div>
          <CardHeader class="pb-4 relative z-10 flex flex-row items-start justify-between gap-4">
            <div class="space-y-1.5">
              <div class="flex items-center gap-2">
                <Badge variant="default" class="bg-primary hover:bg-primary uppercase tracking-wide text-[10px]">
                  {learnStore.activeCourse.current_level}
                </Badge>
                <Badge variant="secondary" class="text-[10px]">
                  {learnStore.activeCourse.duration_days} Days Plan
                </Badge>
              </div>
              <CardTitle class="text-2xl font-bold bg-gradient-to-r from-primary to-indigo-600 bg-clip-text text-transparent">
                {learnStore.activeCourse.skill_name}
              </CardTitle>
              <CardDescription class="text-xs flex flex-wrap gap-x-2 gap-y-1">
                <span>Learning Modes:</span>
                {#each learnStore.activeCourse.selected_modes as smode}
                  <span class="capitalize text-muted-foreground font-semibold">
                    {getModeLabel(smode)}
                  </span>
                  {#if smode !== learnStore.activeCourse.selected_modes[learnStore.activeCourse.selected_modes.length - 1]}
                    <span class="text-muted-foreground/30">•</span>
                  {/if}
                {/each}
              </CardDescription>
            </div>
            
            <Button
              variant="outline"
              size="sm"
              onclick={handleResetCourse}
              class="border-destructive/30 hover:border-destructive hover:bg-destructive/5 text-destructive shrink-0 gap-1.5"
            >
              <RotateCcw class="size-3.5" /> Reset Course
            </Button>
          </CardHeader>
          
          <CardContent class="pt-2 pb-6 relative z-10 space-y-4 border-t bg-card/40">
            <!-- Progress Bar -->
            <div class="space-y-2">
              <div class="flex items-center justify-between text-xs font-bold">
                <span class="text-muted-foreground">Course Completion</span>
                <span class="text-primary">{progressPercent}% ({completedLessons.length} / {learnStore.courseLessons.length} Days)</span>
              </div>
              <div class="w-full bg-secondary h-3 rounded-full overflow-hidden p-0.5 border border-muted-foreground/10">
                <div 
                  class="bg-gradient-to-r from-primary to-indigo-600 h-full rounded-full transition-all duration-500 ease-out"
                  style="width: {progressPercent}%"
                ></div>
              </div>
            </div>

            <!-- Active / Next lesson spotlight -->
            {#if activeLesson}
              {@const ModeIcon = getModeIcon(activeLesson.learning_mode)}
              <div class="bg-gradient-to-br from-primary/10 to-indigo-500/10 border border-primary/20 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm animate-pulse-subtle">
                <div class="space-y-1.5">
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-bold text-primary uppercase tracking-wide">Today's Lesson (Day {activeLesson.day_number})</span>
                    <Badge variant="outline" class="bg-background text-primary border-primary/20 gap-1 capitalize text-[10px]">
                      <ModeIcon class="size-3" /> {getModeLabel(activeLesson.learning_mode)}
                    </Badge>
                  </div>
                  <h4 class="text-lg font-bold leading-snug">{activeLesson.title}</h4>
                  <p class="text-xs text-muted-foreground max-w-xl leading-relaxed">{activeLesson.concept_brief}</p>
                  {#if activeLesson.addon_prompt_next}
                    <div class="mt-2 text-[10px] italic text-primary bg-primary/5 rounded border border-primary/10 p-1.5 inline-block">
                      💡 Warmup tip from yesterday: "{activeLesson.addon_prompt_next}"
                    </div>
                  {/if}
                </div>
                
                <Button 
                  onclick={() => startLesson(activeLesson.id)}
                  class="gap-1.5 md:self-center font-bold px-5 bg-gradient-to-r from-primary to-indigo-600 shadow-sm transition-all duration-300 transform hover:scale-[1.03]"
                >
                  Start Day {activeLesson.day_number} <ArrowRight class="size-4" />
                </Button>
              </div>
            {:else if progressPercent === 100}
              <div class="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-5 text-center space-y-2">
                <div class="text-3xl">🎓</div>
                <h4 class="text-lg font-bold text-emerald-700 dark:text-emerald-400">Congratulations, Graduate!</h4>
                <p class="text-xs text-muted-foreground max-w-md mx-auto">
                  You have successfully completed all the days of this custom curriculum. You can reset to build a new one anytime.
                </p>
              </div>
            {/if}
          </CardContent>
        </Card>

        <!-- Course Syllabus Day Timeline -->
        <div class="space-y-4">
          <h3 class="text-lg font-bold tracking-tight flex items-center gap-2">
            <Calendar class="size-5 text-primary" /> Daily Syllabus Timeline
          </h3>

          <div class="relative pl-6 space-y-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-muted-foreground/20">
            {#each learnStore.courseLessons as lesson (lesson.id)}
              {@const ModeIcon = getModeIcon(lesson.learning_mode)}
              {@const isCompleted = lesson.status === 'completed'}
              {@const isUnlocked = lesson.status === 'unlocked'}
              {@const isLocked = lesson.status === 'locked'}
              
              <div class="relative group">
                <!-- Timeline Dot Indicator -->
                <div class="absolute -left-[24px] top-1.5 size-6 rounded-full border-2 bg-background flex items-center justify-center transition-all duration-300 z-10
                  {isCompleted ? 'border-emerald-500 text-emerald-500 shadow-sm' : ''}
                  {isUnlocked ? 'border-primary text-primary shadow-sm scale-110 animate-ping-subtle' : ''}
                  {isLocked ? 'border-muted text-muted-foreground bg-muted/40' : ''}
                ">
                  {#if isCompleted}
                    <CheckCircle class="size-4 fill-emerald-50" />
                  {:else if isUnlocked}
                    <div class="size-2 rounded-full bg-primary animate-pulse"></div>
                  {:else}
                    <Lock class="size-3" />
                  {/if}
                </div>

                <!-- Lesson Card -->
                <Card 
                  class="transition-all duration-300 border 
                    {isCompleted ? 'border-emerald-500/20 bg-emerald-500/[0.01]' : ''} 
                    {isUnlocked ? 'border-primary ring-2 ring-primary/10 shadow-md' : ''} 
                    {isLocked ? 'opacity-70 bg-muted/20 border-muted/60' : ''}
                  "
                >
                  <CardContent class="p-4 sm:p-5 space-y-3">
                    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div class="space-y-1">
                        <div class="flex items-center flex-wrap gap-2">
                          <span class="text-xs font-bold text-muted-foreground">Day {lesson.day_number}</span>
                          <Badge variant="outline" class="gap-1 capitalize text-[10px] px-2 py-0.5">
                            <ModeIcon class="size-3" /> {getModeLabel(lesson.learning_mode)}
                          </Badge>
                          {#if isCompleted}
                            <Badge variant="secondary" class="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[9px] gap-0.5">
                              ★ Score: {lesson.evaluation_score}/100
                            </Badge>
                          {/if}
                        </div>
                        <h4 class="text-base font-bold tracking-tight">{lesson.title}</h4>
                      </div>

                      {#if isCompleted}
                        <Button
                          variant="ghost"
                          size="sm"
                          onclick={() => toggleFeedback(lesson.id)}
                          class="h-8 gap-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted self-start"
                        >
                          Review Feedback
                          {#if expandedLessonId === lesson.id}
                            <ChevronUp class="size-3.5" />
                          {:else}
                            <ChevronDown class="size-3.5" />
                          {/if}
                        </Button>
                      {:else if isUnlocked}
                        <Button
                          size="sm"
                          onclick={() => startLesson(lesson.id)}
                          class="h-8 gap-1 text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                        >
                          Start Lesson <ArrowRight class="size-3" />
                        </Button>
                      {/if}
                    </div>

                    <p class="text-xs text-muted-foreground leading-relaxed">
                      {lesson.concept_brief}
                    </p>

                    <!-- Expanded Feedback Section -->
                    {#if isCompleted && expandedLessonId === lesson.id}
                      <div class="pt-3 mt-3 border-t border-dashed border-muted-foreground/20 space-y-2 text-xs bg-muted/20 p-3 rounded-lg animate-[slideDown_0.2s_ease-out]">
                        <div class="space-y-1">
                          <span class="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                            🎓 AI Buddy Feedback
                          </span>
                          <p class="text-muted-foreground italic leading-relaxed">
                            "{lesson.evaluation_feedback}"
                          </p>
                        </div>
                        {#if lesson.addon_prompt_next}
                          <div class="pt-1.5 border-t border-muted/50 space-y-1">
                            <span class="font-bold text-primary flex items-center gap-1">
                              💡 Next Day Warmup Tip
                            </span>
                            <p class="text-muted-foreground">
                              "{lesson.addon_prompt_next}"
                            </p>
                          </div>
                        {/if}
                      </div>
                    {/if}
                  </CardContent>
                </Card>
              </div>
            {/each}
          </div>
        </div>
      {/if}
      
    </div>
  </div>
{/if}

<style>
  /* Shimmer effect for syllabus progress loader */
  @keyframes shimmer {
    0% {
      background-position: -200% 0;
    }
    100% {
      background-position: 200% 0;
    }
  }

  .animate-pulse-subtle {
    animation: pulse-subtle 4s infinite ease-in-out;
  }
  
  @keyframes pulse-subtle {
    0%, 100% {
      border-color: rgba(59, 130, 246, 0.2);
    }
    50% {
      border-color: rgba(59, 130, 246, 0.4);
    }
  }

  .animate-ping-subtle {
    animation: ping-subtle 2s infinite ease-in-out;
  }

  @keyframes ping-subtle {
    0%, 100% {
      box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.4);
    }
    50% {
      box-shadow: 0 0 0 6px rgba(59, 130, 246, 0);
    }
  }
  
  @keyframes slideDown {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
</style>
