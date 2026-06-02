<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { learnStore } from "$lib/features/learn/learn.store.svelte";
  import { chatCompletion } from "$lib/features/learn/openrouter";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Badge } from "$lib/components/ui/badge";
  import { 
    HelpCircle, 
    Sparkles, 
    Loader2, 
    ChevronRight, 
    Network,
    RefreshCw,
    BookmarkCheck,
    ArrowLeft
  } from "lucide-svelte";

  interface ConceptNode {
    id: string;
    label: string;
    parentId: string | null;
    explanation: string;
    children: string[]; // labels
  }

  let query = $state("");
  let isGenerating = $state(false);
  let errorMsg = $state("");

  // Map of generated nodes
  let nodes = $state<Record<string, ConceptNode>>({});
  let activeNodeId = $state<string | null>(null);
  let explorationPath = $state<string[]>([]); // stack of IDs for breadcrumbs

  onMount(() => {
    if (!learnStore.activeProfile) {
      void goto("/learn");
    }
  });

  function getSystemPrompt(): string {
    const p = learnStore.activeProfile;
    const isKid = p?.age_group === "kid";
    
    return `You are a visual learning assistant designed to build interactive mind maps. 
    Explain concepts in a highly intuitive, simple way (ELI5 style if the student is a kid).
    
    You MUST output your response as a single, valid JSON object matching this schema:
    {
      "concept": "The concept name",
      "explanation": "A simple explanation under 3 sentences using analogies.",
      "subconcepts": ["Subconcept A", "Subconcept B", "Subconcept C", "Subconcept D"]
    }
    
    Do NOT output any markdown wrappers, just the raw JSON object. Keep subconcept labels short (1-3 words).`;
  }

  async function fetchConceptDetails(topic: string, parentId: string | null): Promise<ConceptNode> {
    const userPrompt = `Explain the concept: "${topic}". Provide exactly 4 related sub-topics suitable for further branch exploration.`;
    
    const reply = await chatCompletion([
      { role: "user", content: userPrompt }
    ], getSystemPrompt());

    let cleaned = reply.trim();
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```(json)?/, "").replace(/```$/, "").trim();
    }

    const data = JSON.parse(cleaned);
    return {
      id: crypto.randomUUID(),
      label: data.concept || topic,
      parentId,
      explanation: data.explanation || "No explanation available.",
      children: data.subconcepts || []
    };
  }

  async function handleStartExploration() {
    const topic = query.trim();
    if (!topic || isGenerating) return;

    isGenerating = true;
    errorMsg = "";
    nodes = {};
    explorationPath = [];

    try {
      const rootNode = await fetchConceptDetails(topic, null);
      nodes[rootNode.id] = rootNode;
      activeNodeId = rootNode.id;
      explorationPath.push(rootNode.id);
      
      // Award Stars
      await learnStore.addPoints(10);
    } catch (e: any) {
      console.error(e);
      errorMsg = "The Sandbox couldn't build this map. Try another search query!";
    } finally {
      isGenerating = false;
    }
  }

  async function handleNodeClick(nodeLabel: string) {
    if (isGenerating || !activeNodeId) return;

    // Check if this sub-concept is already fetched
    const existingNode = Object.values(nodes).find(n => n.label.toLowerCase() === nodeLabel.toLowerCase() && n.parentId === activeNodeId);
    if (existingNode) {
      activeNodeId = existingNode.id;
      explorationPath.push(existingNode.id);
      return;
    }

    isGenerating = true;
    errorMsg = "";

    try {
      const childNode = await fetchConceptDetails(nodeLabel, activeNodeId);
      nodes[childNode.id] = childNode;
      activeNodeId = childNode.id;
      explorationPath.push(childNode.id);

      await learnStore.addPoints(5);
    } catch (e: any) {
      console.error(e);
      errorMsg = "Couldn't load further branch details.";
    } finally {
      isGenerating = false;
    }
  }

  function handleNavigateBack(index: number) {
    if (isGenerating) return;
    const newPath = explorationPath.slice(0, index + 1);
    explorationPath = newPath;
    activeNodeId = newPath[newPath.length - 1] || null;
  }

  async function handleResetMap() {
    nodes = {};
    activeNodeId = null;
    explorationPath = [];
    query = "";
  }
</script>

<svelte:head>
  <title>Visual Concept Sandbox - Cerebro Learn</title>
</svelte:head>

<Header title="Concept Sandbox" showBack={true} backUrl="/learn/hub">
  {#snippet customActions()}
    {#if activeNodeId}
      <Button variant="ghost" size="sm" onclick={handleResetMap} class="gap-1.5 text-muted-foreground hover:text-foreground">
        <RefreshCw class="size-4" /> Reset Map
      </Button>
    {/if}
  {/snippet}
</Header>

<div class="min-h-[calc(100vh-3.5rem)] bg-gradient-to-b from-primary/5 via-background to-background px-4 py-8">
  <div class="max-w-4xl mx-auto space-y-8">
    
    <!-- Title -->
    {#if !activeNodeId}
      <div class="text-center space-y-3 py-6">
        <div class="inline-flex p-4 bg-primary/10 rounded-2xl text-primary animate-pulse">
          <Network class="size-10" />
        </div>
        <h2 class="text-2xl font-extrabold sm:text-3xl">Visual Concept Explorer</h2>
        <p class="text-muted-foreground text-sm max-w-md mx-auto">
          Type any curiosity topic (like "Black Holes" or "Rain") to build an interactive branching mind-map!
        </p>
      </div>
    {/if}

    <!-- Search Query Bar -->
    {#if !activeNodeId}
      <Card class="max-w-md mx-auto border-2 shadow-md">
        <CardContent class="p-6 space-y-4">
          <div class="space-y-2">
            <label for="concept-query" class="text-xs font-semibold text-muted-foreground uppercase tracking-wider">What do you want to explore?</label>
            <Input 
              id="concept-query"
              type="text" 
              placeholder="e.g. Gravity, Rainbows, Rome" 
              bind:value={query}
              onkeydown={(e) => e.key === "Enter" && handleStartExploration()}
            />
          </div>
          
          <Button onclick={handleStartExploration} disabled={isGenerating || !query.trim()} class="w-full gap-2">
            {#if isGenerating}
              <Loader2 class="size-4 animate-spin" /> Generating Map...
            {:else}
              <Sparkles class="size-4" /> Build Mind Map
            {/if}
          </Button>
        </CardContent>
      </Card>
    {/if}

    <!-- Visual Mind Map Arena -->
    {#if activeNodeId && nodes[activeNodeId]}
      {@const currentNode = nodes[activeNodeId]}
      
      <div class="space-y-6">
        
        <!-- Breadcrumbs Navigation -->
        <div class="flex items-center gap-1 overflow-x-auto py-1 px-1 bg-muted/30 border rounded-xl scrollbar-none text-xs">
          <Button variant="ghost" size="sm" onclick={handleResetMap} class="p-1 h-6">
            Sandbox
          </Button>
          {#each explorationPath as pathId, index}
            <ChevronRight class="size-3 text-muted-foreground" />
            <button
              onclick={() => handleNavigateBack(index)}
              class="font-semibold px-2 py-0.5 rounded hover:bg-secondary transition-colors {index === explorationPath.length - 1 ? 'text-primary' : 'text-muted-foreground'}"
            >
              {nodes[pathId].label}
            </button>
          {/each}
        </div>

        <!-- Mind Map Node Tree -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          
          <!-- Central Concept Focus Card -->
          <div class="md:col-span-2 space-y-4">
            <Card class="border-2 shadow-lg h-full flex flex-col justify-between overflow-hidden relative">
              <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-indigo-600"></div>
              
              <CardContent class="p-6 sm:p-8 space-y-6 flex-1 flex flex-col justify-between min-h-[300px]">
                <div class="space-y-3">
                  <div class="flex items-center gap-2">
                    <span class="p-1 bg-blue-500/10 rounded text-blue-500 font-bold uppercase text-[9px] tracking-wider">Concept Focus</span>
                  </div>
                  <h3 class="text-2xl font-black tracking-tight">{currentNode.label}</h3>
                  <p class="text-base sm:text-lg leading-relaxed text-muted-foreground font-serif">
                    {currentNode.explanation}
                  </p>
                </div>

                {#if isGenerating}
                  <div class="flex items-center gap-2 text-xs text-muted-foreground pt-4 border-t">
                    <Loader2 class="size-3.5 animate-spin text-primary" />
                    <span>Expanding the mind map...</span>
                  </div>
                {/if}
                
                {#if errorMsg}
                  <p class="text-xs text-destructive pt-2">{errorMsg}</p>
                {/if}
              </CardContent>
            </Card>
          </div>

          <!-- Branching Child Nodes list -->
          <div class="space-y-4">
            <div class="p-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 rounded-xl px-3 py-2 text-xs font-bold uppercase tracking-wider text-center">
              Explore Branches Below
            </div>
            
            <div class="grid gap-3">
              {#each currentNode.children as child}
                <button
                  onclick={() => handleNodeClick(child)}
                  disabled={isGenerating}
                  class="flex items-center justify-between text-left p-4 bg-card border-2 hover:border-primary/50 hover:bg-primary/5 rounded-2xl shadow-sm hover:shadow transition-all duration-200 group transform active:scale-[0.99] disabled:opacity-50"
                >
                  <div>
                    <h4 class="font-bold text-sm leading-snug group-hover:text-primary transition-colors">{child}</h4>
                    <p class="text-[10px] text-muted-foreground mt-0.5">Click to expand branch</p>
                  </div>
                  <ChevronRight class="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                </button>
              {/each}
            </div>
          </div>

        </div>

      </div>
    {/if}

  </div>
</div>
