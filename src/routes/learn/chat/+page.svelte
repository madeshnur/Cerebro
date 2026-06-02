<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { learnStore } from "$lib/features/learn/learn.store.svelte";
  import { chatCompletion, type OpenRouterMessage } from "$lib/features/learn/openrouter";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Badge } from "$lib/components/ui/badge";
  import { 
    Send, 
    Mic, 
    MicOff, 
    Volume2, 
    VolumeX, 
    Sparkles, 
    Loader2,
    Activity,
    Award,
    CheckCircle,
    XCircle,
    UserCheck,
    MessageCircle
  } from "lucide-svelte";

  const skill = $derived(page.url.searchParams.get("skill") || "english");
  
  let userText = $state("");
  let isSending = $state(false);
  let showTextInput = $state(false);
  let messagesContainer = $state<HTMLElement | null>(null);

  // Voice/Speech Synthesis and Recognition states
  let isTtsActive = $state(true);
  let isListening = $state(false);
  let recognition: any = null;
  let synth: SpeechSynthesis | null = null;
  let speakingUtterance: SpeechSynthesisUtterance | null = null;

  // Analysis state (extracted from AI response)
  let grammarTips = $state<{ user: string; tip: string }[]>([]);

  // Avatar facial state: "happy" | "speaking" | "thinking" | "idle"
  let avatarState = $state<"happy" | "speaking" | "thinking" | "idle">("idle");

  const avatarExpressions = {
    idle: "💬",
    speaking: "🗣️",
    thinking: "🤔",
    happy: "🎉"
  };

  onMount(async () => {
    if (!learnStore.activeProfile) {
      void goto("/learn");
      return;
    }

    if (!learnStore.activeSession || learnStore.activeSession.skill_id !== skill) {
      await learnStore.startSession(skill, "English Oral Roleplay");
    }

    if (typeof window !== "undefined") {
      synth = window.speechSynthesis;
      
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = "en-US";

        recognition.onresult = (event: any) => {
          const result = event.results[0][0].transcript;
          userText = result;
          isListening = false;
          void handleSendMessage();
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

    if (learnStore.activeMessages.length === 0) {
      await sendSystemGreeting();
    } else {
      parseExistingGrammarTips();
      scrollToBottom();
    }
  });

  onDestroy(() => {
    stopSpeech();
    if (recognition) {
      recognition.abort();
    }
  });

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

    const cleanText = text.replace(/[*#`_\-]/g, "").replace(/Grammar Tip:[\s\S]*/gi, "");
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

  function parseExistingGrammarTips() {
    const tips: { user: string; tip: string }[] = [];
    const messages = learnStore.activeMessages;
    for (let i = 0; i < messages.length; i++) {
      if (messages[i].role === "assistant") {
        const text = messages[i].content;
        const match = text.match(/Grammar Tip:\s*(.*)/i);
        if (match && i > 0 && messages[i - 1].role === "user") {
          tips.push({
            user: messages[i - 1].content,
            tip: match[1].trim()
          });
        }
      }
    }
    grammarTips = tips;
  }

  function toggleListening() {
    if (!recognition) {
      alert("Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.");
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

  function scrollToBottom() {
    setTimeout(() => {
      if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }
    }, 100);
  }

  function getSystemPrompt(): string {
    const p = learnStore.activeProfile;
    const isKid = p?.age_group === "kid";
    const interests = p?.interests.join(", ") || "daily talk";

    if (isKid) {
      return `You are a playful cartoon English partner named Sparky for a kid named ${p?.name || 'child'} who likes ${interests}.
      Keep your responses extremely short (1-2 sentences) and include emojis. Actively ask very simple questions to help them practice basic sentences.
      If they make a simple English mistake, gently model the correct way (e.g. "I see! You say: 'I have a ball', awesome!").`;
    } else {
      return `You are a supportive, high-level English oral dialog tutor for an adult named ${p?.name || 'Learner'}. 
      Engage in active roleplay (e.g. travel, business, coffee shop). Keep responses clean, natural, and under 2 short paragraphs.
      At the very end of your response, evaluate the user's latest input. If they had a grammar or vocabulary mistake, add a new line starting EXACTLY with "Grammar Tip: " followed by the corrections. If perfect, do not add the tip.`;
    }
  }

  async function sendSystemGreeting() {
    isSending = true;
    avatarState = "thinking";
    const greetingPrompt = `Greet ${learnStore.activeProfile?.name || 'learner'} warmly and start an English oral practice session. Suggest a topic they like: ${learnStore.activeProfile?.interests[0] || 'daily life'}.`;
    
    try {
      const completion = await chatCompletion(
        [{ role: "user", content: greetingPrompt }],
        getSystemPrompt()
      );
      await learnStore.addMessage("assistant", completion);
      speakText(completion);
    } catch (e) {
      console.error(e);
      const fallback = "Hello! I am your AI English Speech Partner. Tap the microphone and say hello to start practicing!";
      await learnStore.addMessage("assistant", fallback);
      speakText(fallback);
    } finally {
      isSending = false;
      scrollToBottom();
    }
  }

  async function handleSendMessage() {
    const text = userText.trim();
    if (!text || isSending) return;

    userText = "";
    isSending = true;
    avatarState = "thinking";
    stopSpeech();

    // 1. Add user speech
    await learnStore.addMessage("user", text);
    scrollToBottom();

    // 2. Build history
    const history: OpenRouterMessage[] = learnStore.activeMessages.map((m: any) => ({
      role: m.role,
      content: m.content
    }));

    try {
      // 3. AI Completion
      const reply = await chatCompletion(history, getSystemPrompt());
      
      // 4. Save reply
      await learnStore.addMessage("assistant", reply);
      
      // 5. Check if it contains a grammar tip
      const match = reply.match(/Grammar Tip:\s*(.*)/i);
      if (match) {
        grammarTips.push({ user: text, tip: match[1].trim() });
      }
      
      avatarState = "happy";
      speakText(reply);
      await learnStore.addPoints(5);
    } catch (e: any) {
      console.error(e);
      await learnStore.addMessage("assistant", `I missed that. Let's try again!`);
      avatarState = "idle";
    } finally {
      isSending = false;
      scrollToBottom();
    }
  }
</script>

<svelte:head>
  <title>English Speech Arena - Cerebro Learn</title>
</svelte:head>

<Header title="English Speech Arena" showBack={true} backUrl="/learn/hub">
  {#snippet customActions()}
    <Button 
      variant="ghost" 
      size="icon" 
      onclick={() => isTtsActive = !isTtsActive} 
      class="rounded-full size-10 text-muted-foreground hover:text-foreground"
    >
      {#if isTtsActive}
        <Volume2 class="size-5 text-primary" />
      {:else}
        <VolumeX class="size-5" />
      {/if}
    </Button>
  {/snippet}
</Header>

<div class="min-h-[calc(100vh-3.5rem)] bg-gradient-to-b from-primary/5 via-background to-background px-4 py-8">
  <div class="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
    
    <!-- Left Column: Audio Speech Console (Main UI) -->
    <div class="lg:col-span-2 space-y-6 flex flex-col justify-between">
      
      <!-- Interactive Speech Console Card -->
      <Card class="border-2 shadow-xl flex-1 flex flex-col justify-between overflow-hidden min-h-[450px]">
        <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-indigo-600"></div>
        
        <!-- Live Dialogue Panel -->
        <CardContent class="p-6 flex flex-col justify-between flex-1 space-y-6">
          
          <!-- Avatar Panel -->
          <div class="flex flex-col items-center text-center space-y-3 py-4">
            <div class="size-28 rounded-full bg-primary/5 border-2 border-primary/20 flex items-center justify-center text-6xl shadow-inner relative transition-transform transform duration-300 hover:scale-105">
              <span class="animate-bounce delay-100">{avatarExpressions[avatarState]}</span>
              
              <!-- Floating speaking rings -->
              {#if avatarState === "speaking"}
                <span class="absolute inset-0 rounded-full border-2 border-primary/40 animate-ping"></span>
              {/if}
            </div>
            
            <div>
              <Badge variant="outline" class="uppercase text-[9px] tracking-widest font-bold">Speech Tutor</Badge>
              <h3 class="font-bold text-lg mt-0.5">
                {#if avatarState === "thinking"}Tutor is listening/thinking...
                {:else if avatarState === "speaking"}Tutor is speaking...
                {:else}Sparky is waiting for you!
                {/if}
              </h3>
            </div>
          </div>

          <!-- Waves Visualizer Panel -->
          <div class="flex-1 flex items-center justify-center min-h-[80px]">
            {#if isListening}
              <div class="flex items-center gap-1.5 h-12">
                <span class="w-1.5 bg-blue-500 rounded-full animate-pulse h-6"></span>
                <span class="w-1.5 bg-blue-500 rounded-full animate-pulse h-12 delay-75"></span>
                <span class="w-1.5 bg-blue-500 rounded-full animate-pulse h-8 delay-150"></span>
                <span class="w-1.5 bg-blue-500 rounded-full animate-pulse h-10 delay-200"></span>
                <span class="w-1.5 bg-blue-500 rounded-full animate-pulse h-5 delay-300"></span>
              </div>
            {:else if isSending}
              <div class="flex items-center gap-2 text-xs text-muted-foreground bg-secondary/40 py-2 px-4 rounded-full">
                <Loader2 class="size-3.5 animate-spin text-primary" />
                <span>AI evaluating your pronunciation...</span>
              </div>
            {:else}
              <div class="h-0.5 w-32 bg-muted/60 rounded-full"></div>
            {/if}
          </div>

          <!-- Core Speech Activator -->
          <div class="flex flex-col items-center justify-center space-y-4">
            <div class="flex gap-4 items-center">
              <Button
                variant={isListening ? "destructive" : "default"}
                onclick={toggleListening}
                disabled={isSending}
                class="size-20 rounded-full shadow-lg transform hover:scale-105 active:scale-95 transition-all"
              >
                {#if isListening}
                  <MicOff class="size-8" />
                {:else}
                  <Mic class="size-8" />
                {/if}
              </Button>
            </div>
            
            <p class="text-xs text-muted-foreground text-center max-w-xs">
              {isListening ? "Listening... Speak now and tap to finish." : "Tap the microphone to speak, or toggle text input below."}
            </p>
          </div>
        </CardContent>

        <!-- Toggleable text chat drawer -->
        <div class="bg-muted/30 border-t p-4 space-y-3">
          <div class="flex justify-between items-center">
            <span class="text-xs font-semibold text-muted-foreground">Text Input Backup</span>
            <Button variant="ghost" size="sm" onclick={() => showTextInput = !showTextInput} class="text-xs">
              {showTextInput ? 'Hide Input' : 'Show Input'}
            </Button>
          </div>

          {#if showTextInput}
            <div class="flex gap-2">
              <Input
                type="text"
                placeholder="Type fallback message..."
                bind:value={userText}
                onkeydown={(e) => e.key === 'Enter' && handleSendMessage()}
                disabled={isSending || isListening}
                class="flex-1 h-10 rounded-xl"
              />
              <Button onclick={handleSendMessage} disabled={isSending || !userText.trim()} size="icon" class="rounded-xl">
                <Send class="size-4" />
              </Button>
            </div>
          {/if}
        </div>
      </Card>

    </div>

    <!-- Right Column: Live Grammar Feedback & Dialogue Logs -->
    <div class="space-y-6">
      
      <!-- Grammar Analysis Card -->
      <Card class="border-2 shadow-md h-full flex flex-col">
        <CardHeader class="border-b pb-4 bg-muted/20">
          <CardTitle class="text-base flex items-center gap-2">
            <Activity class="size-4 text-blue-500" /> Live Grammar Analysis
          </CardTitle>
          <CardDescription class="text-[11px]">
            AI analyzes your spoken syntax and offers real-time corrections here.
          </CardDescription>
        </CardHeader>
        <CardContent class="p-4 flex-1 overflow-y-auto max-h-[400px] space-y-4">
          {#if grammarTips.length === 0}
            <div class="h-44 flex flex-col items-center justify-center text-center text-muted-foreground space-y-2">
              <UserCheck class="size-8 opacity-40" />
              <p class="text-xs">No errors detected yet. Speak clearly to check your grammar!</p>
            </div>
          {:else}
            {#each grammarTips as item}
              <div class="p-3 border rounded-xl bg-card space-y-2 text-xs shadow-inner">
                <div>
                  <span class="text-[9px] uppercase font-bold text-destructive flex items-center gap-1">
                    <XCircle class="size-3" /> What you said:
                  </span>
                  <p class="italic text-muted-foreground mt-0.5">"{item.user}"</p>
                </div>
                
                <div class="pt-1.5 border-t border-muted/50">
                  <span class="text-[9px] uppercase font-bold text-emerald-600 flex items-center gap-1">
                    <CheckCircle class="size-3" /> Teacher suggestion:
                  </span>
                  <p class="font-semibold text-foreground mt-0.5">{item.tip}</p>
                </div>
              </div>
            {/each}
          {/if}
        </CardContent>
      </Card>
      
    </div>

  </div>
</div>
