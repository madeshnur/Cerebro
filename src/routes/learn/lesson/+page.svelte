<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { goto } from "$app/navigation";
  import { learnStore } from "$lib/features/learn/learn.store.svelte";
  import { chatCompletion } from "$lib/features/learn/openrouter";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Badge } from "$lib/components/ui/badge";
  import { Label } from "$lib/components/ui/label";
  import { 
    Send, 
    Mic, 
    MicOff, 
    Volume2, 
    VolumeX, 
    Sparkles, 
    Loader2,
    Award,
    CheckCircle,
    CheckCircle2,
    ArrowRight,
    ChevronRight,
    RotateCcw,
    Gamepad2,
    Play,
    Star,
    BookOpen,
    MessageCircle,
    ThumbsUp,
    ExternalLink,
    HelpCircle
  } from "lucide-svelte";

  // Redirect if no profile/lesson is active
  let isLoadingActivity = $state(false);
  let activityError = $state("");

  onMount(async () => {
    await learnStore.init();
    if (!learnStore.activeProfile || !learnStore.activeLesson) {
      void goto("/learn/hub");
      return;
    }

    if (typeof window !== "undefined") {
      synth = window.speechSynthesis;
      setupSpeechRecognition();
    }

    // Load/Generate detailed activity content dynamically on demand
    const currentActivity = learnStore.activeLesson.activity_content;
    if (!currentActivity || currentActivity === '{}' || currentActivity === '""') {
      isLoadingActivity = true;
      try {
        await learnStore.generateLessonActivity(learnStore.activeLesson.id);
      } catch (err: any) {
        console.error(err);
        activityError = err.message || "Failed to load lesson challenges. Please try again.";
      } finally {
        isLoadingActivity = false;
      }
    }
  });

  onDestroy(() => {
    stopSpeech();
    if (recognition) {
      recognition.abort();
    }
  });

  // Base state
  let isSubmitting = $state(false);
  let errorMsg = $state(false);
  let showIntro = $state(true);

  // Derived content
  const activeProfile = $derived(learnStore.activeProfile);
  const activeLesson = $derived(learnStore.activeLesson);
  const activityContent = $derived.by(() => {
    if (!learnStore.activeLesson?.activity_content) return {};
    try {
      return JSON.parse(learnStore.activeLesson.activity_content);
    } catch (e) {
      console.error("Failed to parse activity content:", e);
      return {};
    }
  });

  // Voice/Speech synthesis and recognition state
  let isTtsActive = $state(true);
  let isListening = $state(false);
  let recognition: any = null;
  let synth: SpeechSynthesis | null = null;
  let speakingUtterance: SpeechSynthesisUtterance | null = null;
  let avatarState = $state<"idle" | "speaking" | "thinking" | "happy">("idle");

  const avatarExpressions = {
    idle: "💬",
    speaking: "🗣️",
    thinking: "🤔",
    happy: "🎉"
  };

  function setupSpeechRecognition() {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onresult = (event: any) => {
        const result = event.results[0][0].transcript;
        if (activeLesson?.learning_mode === 'chat') {
          chatInput = result;
          isListening = false;
          void handleSendChatMessage();
        }
      };

      recognition.onerror = (e: any) => {
        console.error("Speech Recognition Error:", e);
        isListening = false;
        avatarState = "idle";
      };

      recognition.onend = () => {
        isListening = false;
        if (avatarState === "speaking") avatarState = "idle";
      };
    }
  }

  function stopSpeech() {
    if (synth) {
      synth.cancel();
    }
    if (typeof document !== "undefined") {
      const audio = document.getElementById("tts-audio-element") as HTMLAudioElement;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    }
    avatarState = "idle";
  }

  function speakText(text: string) {
    if (!isTtsActive) return;
    stopSpeech();

    // Strip markdown formatting symbols
    const cleanText = text.replace(/[*#`_\-]/g, "");
    avatarState = "speaking";

    if (typeof window !== "undefined") {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=en&client=tw-ob&q=${encodeURIComponent(cleanText)}`;
      let audio = document.getElementById("tts-audio-element") as HTMLAudioElement;
      if (!audio) {
        audio = document.createElement("audio");
        audio.id = "tts-audio-element";
        document.body.appendChild(audio);
      }
      audio.src = url;
      audio.onended = () => {
        avatarState = "idle";
      };
      audio.play().catch(err => {
        console.warn("[TTS] Cloud voice failed, falling back to local SpeechSynthesis:", err);
        fallbackSpeak(cleanText);
      });
    } else {
      fallbackSpeak(cleanText);
    }
  }

  function fallbackSpeak(cleanText: string) {
    if (!synth) return;
    speakingUtterance = new SpeechSynthesisUtterance(cleanText);
    speakingUtterance.lang = "en-US";
    speakingUtterance.rate = 0.85;
    
    speakingUtterance.onend = () => {
      avatarState = "idle";
    };

    const voices = synth.getVoices();
    const bestVoice = voices.find(v => v.lang.startsWith("en-") && v.name.toLowerCase().includes("natural"))
                   || voices.find(v => v.lang.startsWith("en-") && v.name.toLowerCase().includes("google"))
                   || voices.find(v => v.lang.startsWith("en-"));

    if (bestVoice) {
      speakingUtterance.voice = bestVoice;
    }
    synth.speak(speakingUtterance);
  }

  function toggleListening() {
    if (!recognition) {
      alert("Speech recognition is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    if (isListening) {
      recognition.stop();
      avatarState = "idle";
    } else {
      stopSpeech();
      isListening = true;
      avatarState = "speaking";
      recognition.start();
    }
  }

  // MODE 1: CHAT STATE
  let chatMessages = $state<{ role: 'user' | 'assistant'; content: string }[]>([]);
  let chatInput = $state("");
  let isChatLoading = $state(false);
  let messagesContainer = $state<HTMLElement | null>(null);

  async function startChatModule() {
    showIntro = false;
    isChatLoading = true;
    avatarState = "thinking";

    try {
      const systemPrompt = `You are a warm, encouraging AI tutor. Your role is: "${activityContent.tutor_role}".
      The topic of discussion is: "${activityContent.discussion_topic}".
      The student is a ${activeProfile?.age_group} interested in ${activeProfile?.interests.join(", ") || "learning"}.
      
      Start by giving a friendly, 1-2 sentence introduction welcoming the student to the topic, then ask them a simple question to get them talking.
      Keep your responses extremely short, encouraging, and clear.`;

      const response = await chatCompletion([
        { role: 'user', content: "Hello! I am ready to start today's lesson." }
      ], systemPrompt);

      chatMessages.push({ role: 'assistant', content: response });
      speakText(response);
    } catch (e) {
      console.error(e);
      chatMessages.push({ role: 'assistant', content: "Hi there! I am ready to chat. Let's discuss: " + activityContent.discussion_topic });
    } finally {
      isChatLoading = false;
      avatarState = "idle";
    }
  }

  async function handleSendChatMessage() {
    if (!chatInput.trim() || isChatLoading) return;
    const msg = chatInput.trim();
    chatInput = "";
    
    chatMessages.push({ role: 'user', content: msg });
    scrollToBottom();

    isChatLoading = true;
    avatarState = "thinking";

    try {
      const systemPrompt = `You are an encouraging AI tutor. Your role is: "${activityContent.tutor_role}".
      The topic of discussion is: "${activityContent.discussion_topic}".
      The student is a ${activeProfile?.age_group} interested in ${activeProfile?.interests.join(", ") || "learning"}.
      
      Always stay in character. Review the user's input, correct grammar gently if needed, respond to the comment, and ask a single simple follow-up question.
      Keep it very short (max 3 sentences) and fun!`;

      const history = chatMessages.map(m => ({ role: m.role, content: m.content }));
      const reply = await chatCompletion(history, systemPrompt);

      chatMessages.push({ role: 'assistant', content: reply });
      speakText(reply);
      scrollToBottom();
    } catch (e) {
      console.error(e);
      chatMessages.push({ role: 'assistant', content: "That is interesting! Tell me more about it." });
    } finally {
      isChatLoading = false;
      avatarState = "idle";
    }
  }

  function scrollToBottom() {
    setTimeout(() => {
      if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }
    }, 100);
  }

  async function submitChatLesson() {
    if (chatMessages.length < 2) {
      alert("Please exchange at least a few messages with the tutor before submitting.");
      return;
    }
    const studentWork = chatMessages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join("\n");
    await handleEvaluation(studentWork);
  }

  // MODE 2: PUZZLE STATE
  let selectedOption = $state("");
  let puzzleAnswered = $state(false);
  let puzzleCorrect = $state(false);
  let puzzleMessage = $state("");

  function selectPuzzleOption(opt: string) {
    if (puzzleAnswered) return;
    selectedOption = opt;
    puzzleAnswered = true;
    
    const correctOption = activityContent.correct;
    if (opt.toLowerCase().trim() === correctOption.toLowerCase().trim()) {
      puzzleCorrect = true;
      avatarState = "happy";
      puzzleMessage = `🎉 Excellent job! ${activityContent.explanation || "That is correct."}`;
      speakText(puzzleMessage);
    } else {
      puzzleCorrect = false;
      avatarState = "thinking";
      puzzleMessage = `💫 Not quite, but a great try! Let's examine: ${activityContent.explanation || "The correct choice is " + correctOption}`;
      speakText(puzzleMessage);
    }
  }

  async function submitPuzzleLesson() {
    const studentWork = `Student completed the Day ${activeLesson?.day_number} Puzzle.
    Question: ${activityContent.question}
    Student Selection: "${selectedOption}"
    Correct Answer: "${activityContent.correct}"
    Outcome: ${puzzleCorrect ? 'SUCCESS' : 'FAILED'}
    AI explanation shown: "${activityContent.explanation}"`;

    await handleEvaluation(studentWork);
  }

  // MODE 3: STORY / GAME STATE
  let selectedChoiceIndex = $state<number | null>(null);
  let storyOutcomeVisible = $state(false);

  function selectStoryChoice(idx: number) {
    selectedChoiceIndex = idx;
    storyOutcomeVisible = true;
    avatarState = "happy";
    const outcomeText = activityContent.consequences?.[idx] || "Your choice has set your adventure on a new track!";
    speakText(outcomeText);
  }

  async function submitStoryLesson() {
    if (selectedChoiceIndex === null) return;
    const choiceText = activityContent.options?.[selectedChoiceIndex] || "";
    const consequenceText = activityContent.consequences?.[selectedChoiceIndex] || "";

    const studentWork = `Student embarked on the Day ${activeLesson?.day_number} Story Quest.
    Scenario: "${activityContent.scenario}"
    Selected Choice: "${choiceText}"
    Consequence Outcome: "${consequenceText}"`;

    await handleEvaluation(studentWork);
  }

  // MODE 4: VIDEO STATE
  let videoSummary = $state("");
  let videoWatched = $state(false);

  function openVideoQuery() {
    videoWatched = true;
    const query = activityContent.video_search_query || activeLesson?.title || "educational video";
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    window.open(url, "_blank");
  }

  async function submitVideoLesson() {
    if (!videoSummary.trim()) {
      alert("Please write a sentence about what you learned from the video.");
      return;
    }
    const studentWork = `Student completed the Video Lesson.
    Search topic: "${activityContent.video_search_query}"
    Student's lesson summary: "${videoSummary.trim()}"`;

    await handleEvaluation(studentWork);
  }

  // SUBMIT EVALUATION WRAPPER
  async function handleEvaluation(studentWork: string) {
    if (!activeLesson) return;
    isSubmitting = true;
    try {
      stopSpeech();
      await learnStore.evaluateLessonWork(activeLesson.id, studentWork);
      avatarState = "happy";
    } catch (e) {
      console.error(e);
      alert("Failed to grade the lesson. Make sure your internet connection and API config are working.");
    } finally {
      isSubmitting = false;
    }
  }

  async function handleFinishLesson() {
    await learnStore.selectLesson(null);
    void goto("/learn/hub");
  }
</script>

<Header title="Lesson Console" showBack={true} backUrl="/learn/hub">
  {#snippet customActions()}
    {#if activeLesson && activeLesson.status !== 'completed'}
      <div class="flex items-center gap-1.5">
        <Button 
          variant="ghost" 
          size="icon" 
          onclick={() => isTtsActive = !isTtsActive} 
          title={isTtsActive ? "Mute audio" : "Unmute audio"}
          class="size-8 rounded-full"
        >
          {#if isTtsActive}
            <Volume2 class="size-4.5 text-primary" />
          {:else}
            <VolumeX class="size-4.5 text-muted-foreground" />
          {/if}
        </Button>
      </div>
    {/if}
  {/snippet}
</Header>

{#if activeProfile && activeLesson}
  <div class="min-h-[calc(100vh-3.5rem)] bg-gradient-to-b from-primary/5 via-background to-background px-4 py-8">
    <div class="max-w-2xl mx-auto space-y-6">

      <!-- ==================== LOADING DYNAMIC CHALLENGES VIEW ==================== -->
      {#if isLoadingActivity}
        <Card class="border-2 border-primary/20 shadow-xl overflow-hidden py-16 px-6 text-center space-y-6 bg-card/60 backdrop-blur-md animate-[pulse_2s_infinite]">
          <div class="flex flex-col items-center justify-center space-y-4">
            <div class="size-16 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <Loader2 class="size-8 animate-spin" />
            </div>
            <h3 class="text-xl font-bold tracking-tight bg-gradient-to-r from-primary to-indigo-600 bg-clip-text text-transparent">
              Preparing Interactive Challenges...
            </h3>
            <p class="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed font-medium">
              Your AI buddy is cooking up specific puzzles, chats, or storylines matching today's focus concept.
            </p>
          </div>
        </Card>

      <!-- ==================== ACTIVITY ERROR VIEW ==================== -->
      {:else if activityError}
        <Card class="border-destructive/20 bg-destructive/5 text-center p-8 space-y-4 shadow-md animate-[slideUp_0.2s_ease-out]">
          <div class="text-3xl">⚠️</div>
          <h4 class="text-lg font-bold text-destructive">Failed to Load Challenges</h4>
          <p class="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
            {activityError}
          </p>
          <Button 
            onclick={async () => {
              activityError = "";
              isLoadingActivity = true;
              try {
                await learnStore.generateLessonActivity(activeLesson.id);
              } catch (err: any) {
                activityError = err.message || "Failed to load lesson challenges. Please try again.";
              } finally {
                isLoadingActivity = false;
              }
            }}
            class="h-9 px-6 bg-destructive hover:bg-destructive/90 text-white font-bold"
          >
            Retry Loading <RotateCcw class="size-4 ml-1.5" />
          </Button>
        </Card>

      <!-- ==================== EVALUATION VIEW (IF LESSON IS COMPLETED) ==================== -->
      {:else if activeLesson.status === 'completed'}
        <Card class="border-2 border-emerald-500/20 shadow-xl overflow-hidden animate-[slideUp_0.3s_ease-out]">
          <div class="bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border-b p-6 text-center space-y-3">
            <div class="inline-flex size-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 shadow-inner">
              <Award class="size-10 animate-bounce" />
            </div>
            <h3 class="text-2xl font-bold text-emerald-800 dark:text-emerald-400">Day {activeLesson.day_number} Completed!</h3>
            <p class="text-xs text-muted-foreground max-w-sm mx-auto">
              Sensational job. Your learning buddy evaluated your work and awarded you points.
            </p>
          </div>

          <CardContent class="p-6 space-y-6">
            <!-- Score Gauge -->
            <div class="flex flex-col items-center justify-center space-y-1">
              <div class="text-xs font-bold text-muted-foreground uppercase tracking-wider">Lesson Score</div>
              <div class="flex items-baseline gap-1">
                <span class="text-5xl font-black text-emerald-600">{activeLesson.evaluation_score}</span>
                <span class="text-xl font-bold text-muted-foreground">/100</span>
              </div>
              
              <!-- Stars Awarded display -->
              <div class="flex gap-0.5 pt-1.5">
                {#each Array(5) as _, i}
                  {@const scoreThreshold = (i + 1) * 20}
                  <Star 
                    class="size-5 {activeLesson.evaluation_score >= scoreThreshold ? 'fill-amber-500 text-amber-500' : 'text-muted'}" 
                  />
                {/each}
              </div>
              <span class="text-[10px] text-amber-600 dark:text-amber-400 font-bold bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full mt-2">
                +{Math.max(5, Math.floor(activeLesson.evaluation_score / 5))} Stars Added!
              </span>
            </div>

            <!-- Feedback bubble -->
            <div class="bg-muted/40 border rounded-2xl p-5 relative space-y-2">
              <div class="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 class="size-4" /> AI Buddy Review
              </div>
              <p class="text-sm leading-relaxed text-foreground italic">
                "{activeLesson.evaluation_feedback}"
              </p>
            </div>

            <!-- Addon prompt warmup unlocked -->
            {#if activeLesson.addon_prompt_next}
              <div class="bg-primary/5 border border-primary/20 rounded-2xl p-5 space-y-1.5">
                <div class="flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Sparkles class="size-4 animate-pulse" /> Addon Warmup for Tomorrow
                </div>
                <p class="text-xs leading-relaxed text-muted-foreground font-medium">
                  "{activeLesson.addon_prompt_next}"
                </p>
              </div>
            {/if}

            <Button 
              onclick={handleFinishLesson}
              class="w-full font-bold h-11 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-500/95 hover:to-teal-600/95 text-white shadow-md shadow-emerald-500/10"
            >
              Done & Return to Hub
            </Button>
          </CardContent>
        </Card>

      <!-- ==================== INTRODUCTORY CARD ==================== -->
      {:else if showIntro}
        <Card class="border-2 border-primary/20 shadow-lg overflow-hidden animate-[slideUp_0.2s_ease-out]">
          <div class="bg-gradient-to-r from-primary/10 to-indigo-500/10 border-b p-6 flex items-center justify-between">
            <div class="space-y-1">
              <Badge variant="outline" class="bg-background text-primary border-primary/20 capitalize text-[10px]">
                Day {activeLesson.day_number} • {activeLesson.learning_mode}
              </Badge>
              <CardTitle class="text-xl sm:text-2xl font-bold">{activeLesson.title}</CardTitle>
            </div>
            <div class="text-4xl filter drop-shadow">
              {activeProfile.avatar}
            </div>
          </div>
          
          <CardContent class="p-6 space-y-6">
            <div class="space-y-2">
              <h4 class="text-sm font-bold text-muted-foreground uppercase tracking-wider">Concept Focus</h4>
              <p class="text-base leading-relaxed font-medium">
                {activeLesson.concept_brief}
              </p>
            </div>

            {#if activeLesson.addon_prompt_next}
              <div class="bg-primary/5 border border-primary/15 rounded-xl p-4 space-y-1">
                <h5 class="text-xs font-bold text-primary flex items-center gap-1.5">
                  <Sparkles class="size-3.5" /> Context Warmup Activated
                </h5>
                <p class="text-xs text-muted-foreground leading-relaxed italic">
                  "{activeLesson.addon_prompt_next}"
                </p>
              </div>
            {/if}

            <div class="pt-4 flex flex-col gap-2">
              {#if activeLesson.learning_mode === 'chat'}
                <Button 
                  onclick={startChatModule} 
                  class="w-full font-bold h-11 bg-primary text-primary-foreground gap-2"
                >
                  Join Chat with Tutor <ArrowRight class="size-4" />
                </Button>
              {:else}
                <Button 
                  onclick={() => { showIntro = false; speakText(activityContent.question || activityContent.scenario || "Let's start the challenge!"); }} 
                  class="w-full font-bold h-11 bg-primary text-primary-foreground gap-2"
                >
                  Enter Lesson Workspace <ArrowRight class="size-4" />
                </Button>
              {/if}
              
              <Button 
                variant="ghost" 
                onclick={() => goto("/learn/hub")} 
                class="w-full text-xs text-muted-foreground hover:text-foreground"
              >
                Go Back to Hub
              </Button>
            </div>
          </CardContent>
        </Card>

      <!-- ==================== DYNAMIC INTERACTIVE WORKSPACES ==================== -->
      {:else}

        <!-- ────────────────── MODE: CHAT WORKSPACE ────────────────── -->
        {#if activeLesson.learning_mode === 'chat'}
          <div class="flex flex-col h-[calc(100vh-8.5rem)] max-h-[600px] border-2 border-primary/20 rounded-2xl bg-card overflow-hidden shadow-lg animate-[slideUp_0.2s_ease-out]">
            <!-- Chat Partner Title Header -->
            <div class="border-b bg-muted/40 p-4 flex items-center justify-between shrink-0">
              <div class="flex items-center gap-3">
                <!-- Glowing Avatar Circle -->
                <div class="size-10 rounded-full bg-primary/10 flex items-center justify-center text-2xl relative">
                  {avatarExpressions[avatarState]}
                  {#if isListening || isChatLoading}
                    <span class="absolute inset-0 rounded-full border border-primary/40 animate-ping"></span>
                  {/if}
                </div>
                <div>
                  <h4 class="font-bold text-sm">AI Learning Partner</h4>
                  <Badge variant="outline" class="text-[9px] h-4 capitalize">Role: {activityContent.tutor_role}</Badge>
                </div>
              </div>

              <div class="flex items-center gap-1">
                {#if isListening}
                  <Badge class="bg-red-500 hover:bg-red-500 animate-pulse text-[9px] gap-1 h-5 text-white">
                    <Mic class="size-2.5" /> Listening
                  </Badge>
                {/if}
                {#if isChatLoading}
                  <Badge variant="secondary" class="animate-pulse text-[9px] gap-1 h-5">
                    <Loader2 class="size-2.5 animate-spin" /> Thinking
                  </Badge>
                {/if}
              </div>
            </div>

            <!-- Messages Log -->
            <div 
              bind:this={messagesContainer}
              class="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/5 scrollbar-thin"
            >
              {#each chatMessages as message}
                {@const isUser = message.role === 'user'}
                <div class="flex {isUser ? 'justify-end' : 'justify-start'} w-full">
                  <div class="flex flex-col max-w-[85%] space-y-1">
                    <div 
                      class="px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm
                        {isUser 
                          ? 'bg-primary text-primary-foreground rounded-tr-none' 
                          : 'bg-card border border-muted-foreground/15 rounded-tl-none text-foreground'
                        }"
                    >
                      {message.content}
                    </div>
                    <span class="text-[9px] text-muted-foreground px-1 {isUser ? 'text-right' : 'text-left'}">
                      {isUser ? activeProfile.name : 'AI Tutor'}
                    </span>
                  </div>
                </div>
              {/each}

              {#if chatMessages.length === 0}
                <div class="h-full flex flex-col items-center justify-center text-center space-y-2 p-8 text-muted-foreground">
                  <Loader2 class="size-8 animate-spin text-primary" />
                  <p class="text-xs">Waking up your AI learning buddy...</p>
                </div>
              {/if}
            </div>

            <!-- Chat Inputs Drawer -->
            <div class="border-t bg-muted/20 p-3 flex gap-2 items-center shrink-0">
              <Button
                variant={isListening ? 'destructive' : 'outline'}
                size="icon"
                onclick={toggleListening}
                disabled={isChatLoading}
                class="size-10 rounded-full shrink-0 relative"
                title={isListening ? "Stop voice listening" : "Speak your message"}
              >
                <Mic class="size-5" />
              </Button>

              <form 
                onsubmit={(e) => { e.preventDefault(); void handleSendChatMessage(); }}
                class="flex-1 flex gap-2"
              >
                <Input
                  bind:value={chatInput}
                  disabled={isChatLoading}
                  placeholder="Type a message or tap Mic..."
                  class="h-10 bg-background border-primary/10 focus:border-primary text-sm rounded-full px-4"
                />
                
                <Button 
                  type="submit" 
                  disabled={!chatInput.trim() || isChatLoading}
                  size="icon" 
                  class="size-10 rounded-full shrink-0 bg-primary text-primary-foreground hover:bg-primary/95"
                >
                  <Send class="size-4" />
                </Button>
              </form>
            </div>

            <!-- Complete Submission Panel -->
            <div class="border-t p-2 bg-muted/40 flex justify-between items-center shrink-0 px-4">
              <span class="text-[10px] text-muted-foreground font-semibold">
                Exchange {chatMessages.filter(m => m.role === 'user').length} messages
              </span>
              <Button
                variant="default"
                size="sm"
                onclick={submitChatLesson}
                disabled={isSubmitting || chatMessages.length < 2}
                class="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-500/95 hover:to-teal-600/95 text-white font-bold gap-1 text-xs px-4"
              >
                {#if isSubmitting}
                  <Loader2 class="size-3 animate-spin" /> Evaluating
                {:else}
                  Finish & Get Grade <Award class="size-3.5" />
                {/if}
              </Button>
            </div>
          </div>

        <!-- ────────────────── MODE: PUZZLE WORKSPACE ────────────────── -->
        {:else if activeLesson.learning_mode === 'puzzle'}
          <Card class="border-2 border-amber-500/20 shadow-lg overflow-hidden animate-[slideUp_0.2s_ease-out]">
            <div class="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-b p-5 flex items-center justify-between">
              <h4 class="font-bold flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <Sparkles class="size-5 animate-pulse" /> Phonics / Logic Puzzle
              </h4>
              <Button 
                variant="ghost" 
                size="sm" 
                onclick={() => speakText(activityContent.question)} 
                class="h-8 gap-1 text-xs text-amber-700 hover:bg-amber-500/10"
              >
                <Volume2 class="size-4" /> Speak Sound
              </Button>
            </div>

            <CardContent class="p-6 space-y-6">
              <!-- Question -->
              <div class="text-center py-4 space-y-3">
                <div class="text-3xl filter drop-shadow">🧩</div>
                <h3 class="text-xl sm:text-2xl font-extrabold tracking-tight px-2 leading-snug">
                  {activityContent.question}
                </h3>
              </div>

              <!-- Options Grid -->
              <div class="grid grid-cols-2 gap-4">
                {#each activityContent.options || [] as opt}
                  {@const isSelected = selectedOption === opt}
                  {@const isCorrect = opt.toLowerCase().trim() === activityContent.correct.toLowerCase().trim()}
                  
                  <button
                    onclick={() => selectPuzzleOption(opt)}
                    disabled={puzzleAnswered}
                    class="p-4 border-2 rounded-2xl font-bold text-sm sm:text-base text-center transition-all duration-300 transform active:scale-95 flex flex-col justify-center items-center min-h-[90px]
                      {puzzleAnswered 
                        ? (isCorrect 
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 scale-[1.02]' 
                          : (isSelected 
                            ? 'border-red-500 bg-red-500/10 text-red-800 dark:text-red-400' 
                            : 'border-muted opacity-50'
                          )
                        )
                        : 'border-muted hover:border-primary/40 hover:bg-muted/10'
                      }
                    "
                  >
                    <span class="block">{opt}</span>
                    
                    {#if puzzleAnswered}
                      {#if isCorrect}
                        <Badge class="mt-2 bg-emerald-500 hover:bg-emerald-500 text-[10px] h-5">Correct! 🎉</Badge>
                      {:else if isSelected}
                        <Badge class="mt-2 bg-red-500 hover:bg-red-500 text-[10px] h-5">Try Again 💫</Badge>
                      {/if}
                    {/if}
                  </button>
                {/each}
              </div>

              <!-- Answer Feedback Bubble -->
              {#if puzzleAnswered}
                <div class="bg-muted/50 border rounded-2xl p-4 text-xs sm:text-sm space-y-2 animate-[slideDown_0.2s_ease-out]">
                  <div class="font-bold flex items-center gap-1.5 {puzzleCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}">
                    {puzzleCorrect ? '🎉 Great Job!' : '💡 Let\'s Learn!'}
                  </div>
                  <p class="text-muted-foreground leading-relaxed">
                    {puzzleMessage}
                  </p>
                </div>

                <div class="pt-4">
                  <Button 
                    onclick={submitPuzzleLesson}
                    disabled={isSubmitting}
                    class="w-full font-bold h-11 bg-primary text-primary-foreground gap-2 shadow-md shadow-primary/10"
                  >
                    {#if isSubmitting}
                      <Loader2 class="size-4 animate-spin" /> Evaluating...
                    {:else}
                      Submit Lesson & Get Stars <ArrowRight class="size-4" />
                    {/if}
                  </Button>
                </div>
              {/if}

            </CardContent>
          </Card>

        <!-- ────────────────── MODE: STORIES / GAMES WORKSPACE ────────────────── -->
        {:else if activeLesson.learning_mode === 'game' || activeLesson.learning_mode === 'story'}
          <Card class="border-2 border-purple-500/20 shadow-lg overflow-hidden animate-[slideUp_0.2s_ease-out]">
            <div class="bg-gradient-to-r from-purple-500/10 to-pink-500/10 border-b p-5 flex items-center justify-between">
              <h4 class="font-bold flex items-center gap-1.5 text-purple-700 dark:text-purple-400">
                <Gamepad2 class="size-5 animate-pulse" /> Story Quest (CYOA)
              </h4>
              <Button 
                variant="ghost" 
                size="sm" 
                onclick={() => speakText(activityContent.scenario)} 
                class="h-8 gap-1 text-xs text-purple-700 hover:bg-purple-500/10"
              >
                <Volume2 class="size-4" /> Read Story
              </Button>
            </div>

            <CardContent class="p-6 space-y-6">
              <!-- RPG Scenario block -->
              <div class="bg-muted/40 border border-purple-500/10 rounded-2xl p-5 relative overflow-hidden shadow-inner">
                <div class="absolute -top-10 -right-10 text-8xl opacity-5 pointer-events-none rotate-12 select-none">📖</div>
                <p class="text-base leading-relaxed text-foreground font-medium first-letter:text-3xl first-letter:font-bold first-letter:text-primary">
                  {activityContent.scenario}
                </p>
              </div>

              <!-- Action selection list -->
              <div class="space-y-3">
                <Label class="text-xs uppercase tracking-wider font-bold text-muted-foreground px-1">What will you do?</Label>
                
                {#each activityContent.options || [] as option, idx}
                  {@const isSelected = selectedChoiceIndex === idx}
                  
                  <button
                    onclick={() => selectStoryChoice(idx)}
                    disabled={storyOutcomeVisible}
                    class="w-full text-left p-4 border-2 rounded-2xl font-bold text-sm sm:text-base transition-all duration-300 transform active:scale-95 flex items-start gap-3
                      {storyOutcomeVisible
                        ? (isSelected 
                          ? 'border-purple-500 bg-purple-500/10 text-purple-800 dark:text-purple-300 scale-[1.01]' 
                          : 'border-muted opacity-45'
                        )
                        : 'border-muted hover:border-primary/40 hover:bg-muted/10'
                      }
                    "
                  >
                    <span class="size-6 rounded-full bg-secondary flex items-center justify-center text-xs shrink-0 mt-0.5">{idx + 1}</span>
                    <span class="leading-normal">{option}</span>
                  </button>
                {/each}
              </div>

              <!-- Consequence story reveal -->
              {#if storyOutcomeVisible && selectedChoiceIndex !== null}
                <div class="bg-muted/60 border border-purple-500/20 rounded-2xl p-4 text-xs sm:text-sm space-y-2 animate-[slideDown_0.2s_ease-out]">
                  <div class="font-bold flex items-center gap-1 text-purple-700 dark:text-purple-400">
                    <Sparkles class="size-4 animate-pulse" /> The Adventure Continues...
                  </div>
                  <p class="text-muted-foreground leading-relaxed italic">
                    "{activityContent.consequences?.[selectedChoiceIndex]}"
                  </p>
                </div>

                <div class="pt-4">
                  <Button 
                    onclick={submitStoryLesson}
                    disabled={isSubmitting}
                    class="w-full font-bold h-11 bg-gradient-to-r from-purple-500 to-pink-600 text-white gap-2 shadow-md shadow-purple-500/10"
                  >
                    {#if isSubmitting}
                      <Loader2 class="size-4 animate-spin" /> Evaluating Adventure...
                    {:else}
                      Complete Quest & Get Graded <ArrowRight class="size-4" />
                    {/if}
                  </Button>
                </div>
              {/if}
            </CardContent>
          </Card>

        <!-- ────────────────── MODE: VIDEO SEARCH WORKSPACE ────────────────── -->
        {:else if activeLesson.learning_mode === 'video'}
          <Card class="border-2 border-red-500/20 shadow-lg overflow-hidden animate-[slideUp_0.2s_ease-out]">
            <div class="bg-gradient-to-r from-red-500/10 to-pink-500/10 border-b p-5">
              <h4 class="font-bold flex items-center gap-1.5 text-red-700 dark:text-red-400">
                <Play class="size-5 fill-red-500 text-red-500" /> Video Exploration Lesson
              </h4>
            </div>

            <CardContent class="p-6 space-y-6">
              <div class="text-center py-2 space-y-2">
                <div class="text-4xl filter drop-shadow">📺</div>
                <h3 class="text-lg font-bold leading-snug">Let's find a short video challenge!</h3>
                <p class="text-xs text-muted-foreground max-w-sm mx-auto">
                  Watch a short video about today's concept, then write a sentence about what you learned.
                </p>
              </div>

              <!-- Recommendation card -->
              <div class="border rounded-2xl p-4 bg-muted/40 space-y-3">
                <div class="text-xs font-semibold text-muted-foreground">RECOMMENDED YOUTUBE SEARCH:</div>
                <div class="bg-background border rounded-lg p-3 font-mono text-sm text-primary flex items-center justify-between select-all shadow-inner">
                  "{activityContent.video_search_query || activeLesson?.title}"
                </div>
                
                <Button
                  onclick={openVideoQuery}
                  class="w-full gap-2 bg-red-600 hover:bg-red-700 text-white font-bold h-10 text-xs shadow-sm"
                >
                  Search on YouTube <ExternalLink class="size-4" />
                </Button>
              </div>

              <!-- Textarea summary submission -->
              {#if videoWatched}
                <div class="space-y-2 animate-[slideDown_0.2s_ease-out]">
                  <Label for="summary" class="text-xs uppercase tracking-wider font-bold text-muted-foreground px-1">What did you learn from the video?</Label>
                  <textarea
                    id="summary"
                    placeholder="e.g. 'I learned that letters blend together' or 'I learned how the volcano erupts because of hot magma...'"
                    bind:value={videoSummary}
                    rows="3"
                    class="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring border-primary/20 focus:border-primary"
                  ></textarea>
                  <p class="text-[10px] text-muted-foreground">Write a few words to complete today's lesson.</p>
                </div>

                <div class="pt-2">
                  <Button 
                    onclick={submitVideoLesson}
                    disabled={isSubmitting || !videoSummary.trim()}
                    class="w-full font-bold h-11 bg-primary text-primary-foreground gap-2 shadow-md shadow-primary/10"
                  >
                    {#if isSubmitting}
                      <Loader2 class="size-4 animate-spin" /> Submitting...
                    {:else}
                      Submit Summary & Get Graded <ArrowRight class="size-4" />
                    {/if}
                  </Button>
                </div>
              {/if}
            </CardContent>
          </Card>
        {/if}

      {/if}

    </div>
  </div>
{/if}

<style>
  @keyframes slideUp {
    from {
      opacity: 0;
      transform: translateY(12px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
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
