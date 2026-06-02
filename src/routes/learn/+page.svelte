<script lang="ts">
  import { goto } from "$app/navigation";
  import { learnStore } from "$lib/features/learn/learn.store.svelte";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Plus, Key, Sparkles, Trash2, Check, BrainCircuit } from "lucide-svelte";

  // Form states
  let isAddOpen = $state(false);
  let newName = $state("");
  let newAgeGroup = $state<"kid" | "adult">("kid");
  let selectedAvatar = $state("🧑‍🎓");
  let interestInput = $state("");
  let interestsList = $state<string[]>([]);

  // API Key Settings state
  let configKey = $state(learnStore.apiKey);
  let configModel = $state(learnStore.selectedModel);
  let showKeyConfig = $state(false);
  let saveSuccess = $state(false);

  const avatars = ["🧑‍🎓", "👾", "🚀", "🦄", "🎨", "🦁", "🦖", "🦊", "🤖", "🧙‍♂️", "👩‍💻", "⚽"];

  function addInterest() {
    const trimmed = interestInput.trim();
    if (trimmed && !interestsList.includes(trimmed)) {
      interestsList.push(trimmed);
      interestInput = "";
    }
  }

  function removeInterest(item: string) {
    interestsList = interestsList.filter(i => i !== item);
  }

  async function handleCreateProfile() {
    if (!newName.trim()) return;
    
    // Add default interest if empty
    let finalInterests = [...interestsList];
    if (finalInterests.length === 0) {
      finalInterests = newAgeGroup === "kid" ? ["science", "cartoons", "puzzles"] : ["languages", "general knowledge"];
    }

    await learnStore.createProfile(
      newName.trim(),
      newAgeGroup,
      finalInterests,
      selectedAvatar
    );

    // Reset fields
    newName = "";
    newAgeGroup = "kid";
    selectedAvatar = "🧑‍🎓";
    interestsList = [];
    isAddOpen = false;

    // Go to hub
    void goto("/learn/hub");
  }

  async function handleSelectProfile(id: string) {
    await learnStore.selectProfile(id);
    void goto("/learn/hub");
  }

  async function handleDeleteProfile(id: string, event: MouseEvent) {
    event.stopPropagation();
    if (confirm("Are you sure you want to delete this profile and all its progress?")) {
      await learnStore.deleteProfile(id);
    }
  }

  async function handleSaveConfig() {
    await learnStore.setAPIConfig(configKey.trim(), configModel);
    saveSuccess = true;
    setTimeout(() => {
      saveSuccess = false;
      showKeyConfig = false;
    }, 1500);
  }
</script>

<svelte:head>
  <title>Cerebro Learn - Choose Learner</title>
</svelte:head>

<Header title="Cerebro Learn" showBack={true} showHome={true} />

<div class="min-h-[calc(100vh-3.5rem)] bg-gradient-to-b from-primary/5 via-background to-background px-4 py-8">
  <div class="max-w-4xl mx-auto space-y-8">
    
    <!-- Hero Header -->
    <div class="text-center space-y-2 py-4">
      <div class="inline-flex p-3 bg-primary/10 rounded-2xl text-primary mb-2 animate-bounce">
        <BrainCircuit class="size-10" />
      </div>
      <h2 class="text-3xl font-extrabold tracking-tight sm:text-4xl bg-gradient-to-r from-primary to-indigo-600 bg-clip-text text-transparent">
        Who is learning today?
      </h2>
      <p class="text-muted-foreground text-sm sm:text-base max-w-md mx-auto">
        Step into your personalized AI learning sandbox. Pick a profile below to continue.
      </p>
    </div>

    <!-- API Key Notice Banner -->
    {#if !learnStore.apiKey}
      <Card class="border-amber-500/20 bg-amber-500/5 max-w-2xl mx-auto">
        <CardContent class="p-5 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left justify-between">
          <div class="space-y-1">
            <h4 class="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 justify-center sm:justify-start">
              <Key class="size-4" /> OpenRouter Key Required
            </h4>
            <p class="text-xs text-muted-foreground">
              To chat with AI and generate interactive stories, setup your OpenRouter API key first.
            </p>
          </div>
          <Button variant="outline" size="sm" onclick={() => showKeyConfig = true} class="border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 shrink-0">
            Setup API Key
          </Button>
        </CardContent>
      </Card>
    {/if}

    <!-- Profiles Grid -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6 justify-center">
      {#each learnStore.profiles as profile (profile.id)}
        <button
          onclick={() => handleSelectProfile(profile.id)}
          class="group relative flex flex-col items-center justify-between p-6 bg-card border rounded-2xl shadow-sm hover:shadow-md hover:border-primary/50 transition-all duration-300 transform hover:-translate-y-1 text-center"
        >
          <div class="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <Button
              variant="ghost"
              size="icon"
              class="size-8 text-muted-foreground hover:text-destructive rounded-full"
              onclick={(e) => handleDeleteProfile(profile.id, e)}
            >
              <Trash2 class="size-4" />
            </Button>
          </div>

          <div class="space-y-3">
            <!-- Animated Avatar Ring -->
            <div class="size-20 rounded-2xl bg-primary/10 group-hover:bg-primary/20 flex items-center justify-center text-4xl shadow-inner transition-colors duration-300">
              {profile.avatar}
            </div>
            
            <div class="space-y-1">
              <h3 class="font-bold text-lg leading-tight group-hover:text-primary transition-colors">
                {profile.name}
              </h3>
              <span class="inline-block text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground">
                {profile.age_group}
              </span>
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-muted/50 w-full flex items-center justify-center gap-1 text-xs text-muted-foreground">
            <span class="text-amber-500 font-semibold">★</span>
            <span>{profile.points} Stars</span>
          </div>
        </button>
      {/each}

      <!-- Add Profile Button -->
      <button
        onclick={() => isAddOpen = true}
        class="flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-2xl hover:border-primary/50 hover:bg-primary/5 transition-all duration-300 min-h-[190px]"
      >
        <div class="size-14 rounded-full bg-secondary flex items-center justify-center text-muted-foreground mb-3 group-hover:scale-110 transition-transform">
          <Plus class="size-6" />
        </div>
        <span class="font-semibold text-sm">Add Profile</span>
      </button>
    </div>

    <!-- Extra Action Row -->
    <div class="flex justify-center pt-4">
      <Button variant="outline" onclick={() => showKeyConfig = !showKeyConfig} class="gap-2">
        <Key class="size-4" />
        {showKeyConfig ? 'Hide Settings' : 'AI Settings'}
      </Button>
    </div>

    <!-- API Config Panel -->
    {#if showKeyConfig}
      <Card class="max-w-md mx-auto border-primary/20 shadow-md">
        <CardHeader>
          <CardTitle class="text-lg flex items-center gap-2">
            <BrainCircuit class="size-5 text-primary" /> OpenRouter Settings
          </CardTitle>
          <CardDescription>
            Configure OpenRouter credentials. API Keys are saved only inside your browser.
          </CardDescription>
        </CardHeader>
        <CardContent class="space-y-4">
          <div class="space-y-2">
            <Label for="api-key">API Key</Label>
            <Input
              id="api-key"
              type="password"
              placeholder="sk-or-v1-..."
              bind:value={configKey}
            />
            <p class="text-[10px] text-muted-foreground">
              Get your key from <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">openrouter.ai/keys</a>.
            </p>
          </div>

          <div class="space-y-2">
            <Label for="model-select">AI Learning Model</Label>
            <select
              id="model-select"
              bind:value={configModel}
              class="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <optgroup label="Recommended Models">
                <option value="google/gemini-2.5-flash">Gemini 2.5 Flash (Fast & Creative)</option>
                <option value="anthropic/claude-3.5-sonnet">Claude 3.5 Sonnet (Advanced)</option>
                <option value="deepseek/deepseek-chat">DeepSeek Chat</option>
              </optgroup>
              <optgroup label="Free AI Models">
                <option value="openrouter/free">Auto Free Model Router (Recommended) [FREE]</option>
                <option value="meta-llama/llama-3.3-70b-instruct:free">Llama 3.3 70B Instruct [FREE]</option>
                <option value="google/gemma-2-9b-it:free">Gemma 2 9B IT [FREE]</option>
                <option value="qwen/qwen-2-7b-instruct:free">Qwen 2 7B Instruct [FREE]</option>
                <option value="mistralai/mistral-7b-instruct:free">Mistral 7B Instruct [FREE]</option>
              </optgroup>
            </select>
          </div>

          <Button onclick={handleSaveConfig} class="w-full gap-2">
            {#if saveSuccess}
              <Check class="size-4" /> Config Saved!
            {:else}
              Save Configuration
            {/if}
          </Button>
        </CardContent>
      </Card>
    {/if}

  </div>
</div>

<!-- Add Profile Dialog -->
<Dialog.Root bind:open={isAddOpen}>
  <Dialog.Content class="sm:max-w-[425px]">
    <Dialog.Header>
      <Dialog.Title>Create Learner Profile</Dialog.Title>
      <Dialog.Description>
        Add a new profile to personalize the AI tutoring experience.
      </Dialog.Description>
    </Dialog.Header>

    <div class="space-y-4 py-4">
      <!-- Name -->
      <div class="space-y-1">
        <Label for="name">Name</Label>
        <Input id="name" placeholder="e.g. Liam or Alex" bind:value={newName} />
      </div>

      <!-- Age group -->
      <div class="space-y-2">
        <Label>Age Group</Label>
        <div class="grid grid-cols-2 gap-4">
          <button
            type="button"
            onclick={() => newAgeGroup = "kid"}
            class="flex items-center justify-center py-2 px-3 border rounded-lg text-sm font-medium transition-all {newAgeGroup === 'kid' ? 'border-primary bg-primary/10 text-primary ring-2 ring-primary/20' : 'hover:bg-muted'}"
          >
            🧒 Kid (Fun/Activities)
          </button>
          <button
            type="button"
            onclick={() => newAgeGroup = "adult"}
            class="flex items-center justify-center py-2 px-3 border rounded-lg text-sm font-medium transition-all {newAgeGroup === 'adult' ? 'border-primary bg-primary/10 text-primary ring-2 ring-primary/20' : 'hover:bg-muted'}"
          >
            🧑‍🎓 Adult (Guided/Skills)
          </button>
        </div>
      </div>

      <!-- Avatar Selector -->
      <div class="space-y-1.5">
        <Label>Choose Avatar</Label>
        <div class="grid grid-cols-6 gap-2 p-2 bg-muted/40 rounded-xl">
          {#each avatars as av}
            <button
              type="button"
              onclick={() => selectedAvatar = av}
              class="size-10 flex items-center justify-center rounded-lg text-xl hover:bg-card hover:shadow-sm border border-transparent transition-all {selectedAvatar === av ? 'bg-background shadow border-primary/50 text-2xl scale-110' : ''}"
            >
              {av}
            </button>
          {/each}
        </div>
      </div>

      <!-- Interests tags -->
      <div class="space-y-1.5">
        <Label for="interests">Interests (Optional)</Label>
        <div class="flex gap-2">
          <Input
            id="interests"
            placeholder="e.g. English, science, space"
            bind:value={interestInput}
            onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), addInterest())}
          />
          <Button type="button" variant="secondary" onclick={addInterest}>Add</Button>
        </div>
        
        {#if interestsList.length > 0}
          <div class="flex flex-wrap gap-1.5 pt-2">
            {#each interestsList as tag}
              <span class="inline-flex items-center gap-1 bg-primary/5 text-primary border text-xs px-2.5 py-0.5 rounded-full font-medium">
                {tag}
                <button type="button" onclick={() => removeInterest(tag)} class="hover:text-destructive font-bold text-[10px] ml-0.5">×</button>
              </span>
            {/each}
          </div>
        {/if}
      </div>
    </div>

    <Dialog.Footer>
      <Button variant="outline" onclick={() => isAddOpen = false}>Cancel</Button>
      <Button onclick={handleCreateProfile} disabled={!newName.trim()} class="gap-2">
        <Sparkles class="size-4" /> Create Profile
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
