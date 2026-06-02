<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { learnStore } from "$lib/features/learn/learn.store.svelte";
  import { chatCompletion, type OpenRouterMessage } from "$lib/features/learn/openrouter";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardHeader, CardTitle, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { 
    BookOpen, 
    Sparkles, 
    Compass,
    ArrowRight, 
    Loader2,
    Star,
    RefreshCw,
    Heart,
    Backpack,
    History,
    Menu,
    ChevronDown
  } from "lucide-svelte";

  let storyContent = $state("");
  let choices = $state<string[]>([]);
  let isGenerating = $state(false);
  let errorMsg = $state("");

  // RPG states
  let stamina = $state(100);
  let inventory = $state<string[]>([]);
  let chapterHistory = $state<{ text: string; choice: string }[]>([]);
  let showHistoryDrawer = $state(false);

  onMount(async () => {
    if (!learnStore.activeProfile) {
      void goto("/learn");
      return;
    }

    if (!learnStore.activeSession || learnStore.activeSession.skill_id !== "story") {
      const interests = learnStore.activeProfile.interests.join(" and ") || "magic and discovery";
      await learnStore.startSession("story", `RPG Quest in the Land of ${interests}`);
    }

    if (learnStore.activeMessages.length === 0) {
      await generateNextChapter("Start the story");
    } else {
      parseLastMessage();
    }
  });

  function parseLastMessage() {
    const lastMsg = learnStore.activeMessages[learnStore.activeMessages.length - 1];
    if (!lastMsg || lastMsg.role !== "assistant") return;
    
    const text = lastMsg.content;
    
    // Format expected:
    // [Story Text]
    // ***
    // stamina: [delta]
    // item: [item name]
    // ***
    // 1. Choice A
    // 2. Choice B
    // 3. Choice C
    
    const parts = text.split("***");
    storyContent = parts[0].trim();
    
    // Parse metadata (part 1)
    if (parts.length > 2) {
      const metadata = parts[1].trim();
      const staminaMatch = metadata.match(/stamina:\s*(-?\d+)/i);
      const itemMatch = metadata.match(/item:\s*(.+)/i);

      if (staminaMatch) {
        const delta = parseInt(staminaMatch[1]);
        stamina = Math.max(0, Math.min(100, stamina + delta));
      }

      if (itemMatch) {
        const itemName = itemMatch[1].trim();
        if (itemName.toLowerCase() !== "none" && !inventory.includes(itemName)) {
          inventory.push(itemName);
        }
      }

      // Options will be in part 2
      const optionsText = parts[2] || "";
      const optionLines = optionsText.match(/^\d\..*$/gm) || optionsText.match(/-\s*.*$/gm) || [];
      choices = optionLines.map((line: string) => line.replace(/^(\d\.|\-)\s*/, "").trim());
    } else {
      // Fallback parse if only one divider is present
      const optionsText = parts[1] || "";
      const optionLines = optionsText.match(/^\d\..*$/gm) || optionsText.match(/-\s*.*$/gm) || [];
      choices = optionLines.map((line: string) => line.replace(/^(\d\.|\-)\s*/, "").trim());
    }

    if (choices.length === 0) {
      choices = ["Continue the adventure"];
    }
  }

  function getStorySystemPrompt(): string {
    const p = learnStore.activeProfile;
    const interests = p?.interests.join(", ") || "mystery";

    return `You are the AI Dungeon Master for a Choose-Your-Own-Adventure RPG book tailored for a ${p?.age_group} learner named ${p?.name || 'Explorer'}.
    The child's interests are: ${interests}. You must run a text adventure RPG.
    
    Response format is strictly:
    [Story description text. Mention how their choices resolved, what happens next, and set the scene in 1-2 paragraphs.]
    ***
    stamina: [stamina delta, e.g., -15 if they took physical action, +20 if they ate/rested, or 0. Use integers.]
    item: [optional single item name they acquired, e.g. "Shiny Key", "Shield", "Torch". If nothing was gained, output "None"]
    ***
    1. [First choice card option]
    2. [Second choice card option]
    3. [Third choice card option]
    
    Ensure choices consume or add stamina based on risk. Do not output any markdown text outside this layout.`;
  }

  async function generateNextChapter(choice: string) {
    if (stamina <= 0 && choice !== "Take a rest") {
      alert("You have run out of stamina! Take a rest to restore energy.");
      return;
    }

    isGenerating = true;
    errorMsg = "";

    // Save choice to history
    if (storyContent && choice) {
      chapterHistory.push({
        text: storyContent,
        choice
      });
    }

    if (learnStore.activeMessages.length > 0) {
      await learnStore.addMessage("user", `I choose: ${choice}`);
    } else {
      await learnStore.addMessage("user", choice);
    }

    const history: OpenRouterMessage[] = learnStore.activeMessages.map((m: any) => ({
      role: m.role,
      content: m.content
    }));

    try {
      const reply = await chatCompletion(history, getStorySystemPrompt());
      await learnStore.addMessage("assistant", reply);
      parseLastMessage();
      await learnStore.addPoints(10);
    } catch (err: any) {
      console.error(err);
      errorMsg = err.message || "Connection failure. Click retry.";
      if (learnStore.activeMessages.length > 0) {
        learnStore.activeMessages.pop();
      }
    } finally {
      isGenerating = false;
    }
  }

  async function handleRest() {
    // Consume 10 stars to gain 40 stamina
    if (learnStore.activeProfile && learnStore.activeProfile.points >= 10) {
      isGenerating = true;
      await learnStore.addPoints(-10);
      stamina = Math.min(100, stamina + 40);
      isGenerating = false;
    } else {
      alert("You need at least 10 Stars to take a rest!");
    }
  }

  async function handleRestartStory() {
    const confirmed = confirm("Are you sure you want to restart this story adventure from the beginning? Your inventory will be cleared.");
    if (confirmed) {
      stamina = 100;
      inventory = [];
      chapterHistory = [];
      const interests = learnStore.activeProfile?.interests.join(" and ") || "adventure";
      await learnStore.startSession("story", `RPG Quest in the Land of ${interests}`);
      await generateNextChapter("Start the story");
    }
  }
</script>

<svelte:head>
  <title>Adventure RPG - Cerebro Learn</title>
</svelte:head>

<Header title="Adventure RPG" showBack={true} backUrl="/learn/hub">
  {#snippet customActions()}
    <div class="flex items-center gap-1">
      <Button 
        variant="ghost" 
        size="icon" 
        onclick={() => showHistoryDrawer = !showHistoryDrawer}
        class="rounded-full size-10 text-muted-foreground hover:text-foreground"
      >
        <History class="size-4.5" />
      </Button>
      <Button 
        variant="ghost" 
        size="icon" 
        onclick={handleRestartStory} 
        class="rounded-full size-10 text-muted-foreground hover:text-foreground"
      >
        <RefreshCw class="size-4.5" />
      </Button>
    </div>
  {/snippet}
</Header>

<div class="min-h-[calc(100vh-3.5rem)] bg-gradient-to-b from-primary/5 via-background to-background px-4 py-8">
  <div class="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
    
    <!-- Left Column: Story Book & Choices -->
    <div class="lg:col-span-2 space-y-6">
      
      <!-- RPG Book Card -->
      <Card class="border-2 shadow-lg relative overflow-hidden bg-card min-h-[400px]">
        <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-teal-500"></div>
        
        <CardContent class="p-6 sm:p-8 space-y-6">
          {#if isGenerating && storyContent === ""}
            <div class="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <Loader2 class="size-8 text-primary animate-spin" />
              <div>
                <h3 class="font-bold">Opening the Magic Book...</h3>
                <p class="text-xs text-muted-foreground">Writing a custom RPG campaign based on your profile.</p>
              </div>
            </div>
          {:else}
            <!-- Story Description -->
            <div class="prose dark:prose-invert max-w-none">
              <p class="text-base sm:text-lg leading-relaxed whitespace-pre-wrap font-serif first-letter:text-3xl first-letter:font-bold first-letter:text-primary">
                {storyContent}
              </p>
            </div>

            <!-- Loading overlay for next decisions -->
            {#if isGenerating}
              <div class="pt-4 border-t flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 class="size-3.5 animate-spin text-primary" />
                <span>The Dungeon Master is typing...</span>
              </div>
            {/if}

            <!-- Error -->
            {#if errorMsg}
              <div class="p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-sm flex items-center justify-between gap-4">
                <span>{errorMsg}</span>
                <Button size="sm" variant="outline" onclick={() => generateNextChapter("Continue")}>Retry</Button>
              </div>
            {/if}
          {/if}
        </CardContent>
      </Card>

      <!-- Decision list -->
      {#if !isGenerating && choices.length > 0 && stamina > 0}
        <div class="space-y-3">
          <h3 class="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1 flex items-center gap-1.5">
            <Compass class="size-4 text-emerald-500" /> Choose your action
          </h3>
          
          <div class="grid gap-3">
            {#each choices as choice, index}
              <button
                onclick={() => generateNextChapter(choice)}
                class="flex items-center justify-between text-left p-4 bg-card border-2 hover:border-primary/50 hover:bg-primary/5 rounded-2xl shadow-sm hover:shadow transition-all duration-200 group transform active:scale-[0.99]"
              >
                <div class="flex items-center gap-3">
                  <span class="size-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span class="text-sm sm:text-base font-semibold text-card-foreground leading-snug">
                    {choice}
                  </span>
                </div>
                <ArrowRight class="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0 ml-4" />
              </button>
            {/each}
          </div>
        </div>
      {/if}

      <!-- Low Stamina Alert -->
      {#if stamina <= 0 && !isGenerating}
        <Card class="border-destructive/20 bg-destructive/5">
          <CardContent class="p-6 text-center space-y-4">
            <div class="text-destructive font-bold text-sm">⚠️ You have run out of stamina! Take a rest.</div>
            <p class="text-xs text-muted-foreground">Take a rest to recover 40 energy. This costs 10 Star Points.</p>
            <Button variant="default" onclick={handleRest} disabled={learnStore.activeProfile && learnStore.activeProfile.points < 10}>
              Take a Rest (-10 Stars)
            </Button>
          </CardContent>
        </Card>
      {/if}

    </div>

    <!-- Right Column: RPG Stats & Inventory Drawer -->
    <div class="space-y-6">
      
      <!-- Stats Board -->
      <Card class="border-2 shadow-md">
        <CardHeader class="pb-3 border-b bg-muted/20">
          <CardTitle class="text-sm flex items-center gap-2">
            <Heart class="size-4 text-rose-500 fill-rose-500" /> RPG Stats
          </CardTitle>
        </CardHeader>
        <CardContent class="p-4 space-y-4">
          <!-- Stamina bar -->
          <div class="space-y-1.5">
            <div class="flex justify-between text-xs font-semibold">
              <span>Stamina / Energy</span>
              <span class={stamina < 30 ? 'text-destructive font-bold' : ''}>{stamina} / 100</span>
            </div>
            <div class="w-full bg-secondary h-3 rounded-full overflow-hidden">
              <div 
                class="h-full transition-all duration-300 {stamina < 30 ? 'bg-destructive' : 'bg-rose-500'}"
                style="width: {stamina}%"
              ></div>
            </div>
          </div>

          <!-- Total points stars -->
          <div class="flex justify-between items-center pt-2 text-xs">
            <span class="text-muted-foreground font-medium">Stash stars:</span>
            <div class="flex items-center gap-1 font-bold text-amber-500">
              <Star class="size-3.5 fill-amber-500" /> {learnStore.activeProfile?.points || 0} Stars
            </div>
          </div>
        </CardContent>
      </Card>

      <!-- Inventory Cabinet -->
      <Card class="border-2 shadow-md">
        <CardHeader class="pb-3 border-b bg-muted/20">
          <CardTitle class="text-sm flex items-center gap-2">
            <Backpack class="size-4 text-emerald-500" /> Backpack Inventory
          </CardTitle>
        </CardHeader>
        <CardContent class="p-4">
          {#if inventory.length === 0}
            <div class="h-28 flex flex-col items-center justify-center text-center text-muted-foreground space-y-1 text-xs">
              <Backpack class="size-8 opacity-30" />
              <span>Backpack is empty. Explore and find items!</span>
            </div>
          {:else}
            <div class="grid grid-cols-2 gap-2">
              {#each inventory as item}
                <div class="p-2 border rounded-xl bg-card text-center text-xs font-semibold shadow-inner border-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                  🎒 {item}
                </div>
              {/each}
            </div>
          {/if}
        </CardContent>
      </Card>

      <!-- Campaign Chapter history -->
      {#if showHistoryDrawer}
        <Card class="border-2 shadow-md animate-fadeIn">
          <CardHeader class="pb-2 border-b bg-muted/20 flex flex-row items-center justify-between">
            <CardTitle class="text-xs font-bold uppercase tracking-wider text-muted-foreground">Adventure Log</CardTitle>
            <Button size="icon" variant="ghost" class="size-6" onclick={() => showHistoryDrawer = false}>×</Button>
          </CardHeader>
          <CardContent class="p-3 max-h-[300px] overflow-y-auto space-y-3 text-xs">
            {#if chapterHistory.length === 0}
              <p class="text-muted-foreground text-center py-4">No logged logs.</p>
            {:else}
              {#each chapterHistory as log, idx}
                <div class="border-b pb-2 space-y-1">
                  <span class="font-bold text-[10px] text-primary">Chapter {idx + 1} choice:</span>
                  <p class="font-semibold text-muted-foreground">"{log.choice}"</p>
                </div>
              {/each}
            {/if}
          </CardContent>
        </Card>
      {/if}

    </div>

  </div>
</div>
