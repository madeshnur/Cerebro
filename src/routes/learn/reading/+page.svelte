<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { goto } from "$app/navigation";
  import { learnStore } from "$lib/features/learn/learn.store.svelte";
  import { chatCompletion } from "$lib/features/learn/openrouter";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { 
    BookOpen, 
    Sparkles, 
    Mic, 
    MicOff, 
    Volume2, 
    VolumeX, 
    Loader2, 
    ArrowRight, 
    Star, 
    RefreshCw,
    Award,
    CheckCircle,
    Play
  } from "lucide-svelte";

  // Game/Practice Mode states
  type Mode = "select" | "evaluation" | "practice" | "results";
  let mode = $state<Mode>("select");

  // Selected Level state
  let currentLevel = $state<1 | 2 | 3 | 4 | 5>(1);

  // Target text & transcription states
  let targetText = $state("");
  let targetWords = $derived(targetText.split(/\s+/).filter(Boolean));
  let spokenText = $state("");
  let isListening = $state(false);
  let isGenerating = $state(false);
  let errorMsg = $state("");

  // Pronunciation check results (matched indices of targetWords)
  let matchedIndices = $state<number[]>([]);
  let hasAttempted = $state(false);

  // Evaluation states
  let evalStep = $state(0);
  let evalSentences = $state<string[]>([
    "The fat cat sat on the red mat.",
    "A cute little puppy runs in the bright sun.",
    "The brave astronaut traveled in a rocket to explore the giant moon."
  ]);
  let evalScores = $state<number[]>([]);

  // Speech APIs
  let recognition: any = null;
  let synth: SpeechSynthesis | null = null;
  let isTtsActive = $state(true);

  onMount(() => {
    if (!learnStore.activeProfile) {
      void goto("/learn");
      return;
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
          spokenText = result;
          isListening = false;
          gradePronunciation(result);
        };

        recognition.onerror = (e: any) => {
          console.error("Speech Recognition Error:", e);
          isListening = false;
        };

        recognition.onend = () => {
          isListening = false;
        };
      }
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
  }

  function speakText(text: string) {
    if (!isTtsActive) return;
    stopSpeech();

    // Clean text of markdown/emojis for cleaner speech
    const cleanText = text.replace(/[*#`_\-]/g, "").replace(/Grammar Tip:[\s\S]*/gi, "");

    // 1. Try Google Translate TTS for highly natural cloud voice
    if (typeof window !== "undefined") {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=en&client=tw-ob&q=${encodeURIComponent(cleanText)}`;
      let audio = document.getElementById("tts-audio-element") as HTMLAudioElement;
      if (!audio) {
        audio = document.createElement("audio");
        audio.id = "tts-audio-element";
        document.body.appendChild(audio);
      }
      audio.src = url;
      audio.play().catch(err => {
        console.warn("[TTS] Google Cloud TTS play failed, falling back to local voice engine:", err);
        fallbackSpeak(cleanText);
      });
    } else {
      fallbackSpeak(cleanText);
    }
  }

  function fallbackSpeak(cleanText: string) {
    if (!synth) return;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = "en-US";
    utterance.rate = 0.82;
    utterance.pitch = 1.05;

    const voices = synth.getVoices();
    const bestVoice = voices.find(v => v.lang.startsWith("en-") && v.name.toLowerCase().includes("natural"))
                   || voices.find(v => v.lang.startsWith("en-") && v.name.toLowerCase().includes("google"))
                   || voices.find(v => v.lang.startsWith("en-") && v.name.toLowerCase().includes("aria"))
                   || voices.find(v => v.lang.startsWith("en-") && v.name.toLowerCase().includes("zira"))
                   || voices.find(v => v.lang.startsWith("en-"));

    if (bestVoice) {
      utterance.voice = bestVoice;
    }
    synth.speak(utterance);
  }

  function toggleSpeech() {
    isTtsActive = !isTtsActive;
    if (!isTtsActive) stopSpeech();
  }

  function startListening() {
    if (!recognition) {
      alert("Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.");
      return;
    }
    stopSpeech();
    spokenText = "";
    hasAttempted = false;
    matchedIndices = [];
    isListening = true;
    recognition.start();
  }

  function stopListening() {
    if (recognition && isListening) {
      recognition.stop();
    }
  }

  // Normalize and compare spoken text to target text word-by-word
  function gradePronunciation(spoken: string) {
    const cleanWord = (w: string) => w.toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g, "").trim();
    
    const targetClean = targetWords.map(cleanWord);
    const spokenClean = spoken.toLowerCase().split(/\s+/).map(cleanWord).filter(Boolean);

    const matches: number[] = [];
    let spokenPtr = 0;

    for (let i = 0; i < targetClean.length; i++) {
      const tw = targetClean[i];
      // Search for the target word in spoken list starting from current pointer
      const index = spokenClean.indexOf(tw, spokenPtr);
      if (index !== -1) {
        matches.push(i);
        spokenPtr = index + 1;
      } else {
        // Fallback: search anywhere in spoken words to handle skipped words
        const anyIndex = spokenClean.indexOf(tw);
        if (anyIndex !== -1) {
          matches.push(i);
        }
      }
    }

    matchedIndices = matches;
    hasAttempted = true;

    const score = targetWords.length > 0 ? (matches.length / targetWords.length) : 0;

    // Direct feedback
    if (mode === "evaluation") {
      evalScores.push(score);
      speakText(score >= 0.8 ? "Great reading!" : "Nice try!");
    } else {
      // Practice flow scoring
      if (score === 1) {
        speakText("Perfect! You read every word correctly! Star bonus unlocked.");
        void learnStore.addPoints(15);
      } else if (score >= 0.6) {
        speakText("Awesome job! You read most of the words correctly.");
        void learnStore.addPoints(8);
      } else {
        speakText("Good try! Let's practice it once more.");
        void learnStore.addPoints(3);
      }
    }
  }

  // Request next sentence from AI based on Level and Profile Interests
  async function generateSentence() {
    isGenerating = true;
    errorMsg = "";
    hasAttempted = false;
    matchedIndices = [];
    spokenText = "";
    targetText = "";

    const p = learnStore.activeProfile;
    const interests = p?.interests.join(", ") || "animals, space";

    let prompt = "";
    if (currentLevel === 1) {
      prompt = `Generate a phonics sound challenge for a single letter (Level 1 Phonics). Example format: "Letter A says /æ/ as in Apple" or "Letter S says /s/ as in Sun". Choose a letter that relates to ${interests}. Output ONLY the phonics challenge text, do not add quotes or markdown.`;
    } else if (currentLevel === 2) {
      prompt = `Generate a single 3-letter CVC word (Level 2). Keep it simple (e.g. cat, dog, sun, pig, hat, box). Make it relate to ${interests} if possible. Output ONLY the 3-letter word, do not add quotes.`;
    } else if (currentLevel === 3) {
      prompt = `Generate a single simple 4-letter word for reading practice (Level 3). E.g. frog, star, blue, jump, tree, fish, wind. Relate it to ${interests}. Output ONLY the 4-letter word, do not add quotes.`;
    } else if (currentLevel === 4) {
      prompt = `Generate a single simple 5-letter word for reading practice (Level 4). E.g. happy, green, house, grass, cloud, water. Relate it to ${interests}. Output ONLY the 5-letter word, do not add quotes.`;
    } else {
      // Level 5
      prompt = `Generate a single simple sentence of 5 to 7 words for a young reader (Level 5). Make it about ${interests}. Generate only the sentence text, do not add quotes.`;
    }

    try {
      const reply = await chatCompletion([
        { role: "system", content: "You are a reading teacher generator. Output ONLY the raw word or phonics challenge or sentence text. Do not include quotes, greetings, or headers." },
        { role: "user", content: prompt }
      ]);
      targetText = reply.trim().replace(/^"/, "").replace(/"$/, "");
    } catch (e: any) {
      console.error(e);
      // Fallbacks
      if (currentLevel === 1) targetText = "Letter A says /æ/ as in Apple";
      else if (currentLevel === 2) targetText = "cat";
      else if (currentLevel === 3) targetText = "star";
      else if (currentLevel === 4) targetText = "green";
      else targetText = "The fat cat sat on the red mat.";
    } finally {
      isGenerating = false;
    }
  }

  async function generateEvaluationCurriculum() {
    isGenerating = true;
    errorMsg = "";
    
    const p = learnStore.activeProfile;
    const interests = p?.interests.join(", ") || "animals, toys";
    
    const prompt = `Generate exactly 3 progressive reading test sentences for a ${p?.age_group} learner named ${p?.name || 'Explorer'} who is interested in ${interests}.
    - Sentence 1: Very easy, short (4-6 words) using simple CVC phonics words.
    - Sentence 2: Medium difficulty (6-9 words) using simple 4-5 letter words.
    - Sentence 3: Harder difficulty (10-15 words) using descriptive sentences.
    
    You MUST output the result as a single valid JSON array of 3 strings. Example format:
    ["Sentence one here", "Sentence two here", "Sentence three here"]
    
    Do NOT include any code blocks, markdown formatting, or introductory text. Output ONLY the raw JSON array.`;

    try {
      const reply = await chatCompletion([
        { role: "system", content: "You are a reading curriculum designer. Output ONLY the raw JSON array of 3 strings." },
        { role: "user", content: prompt }
      ]);
      
      let cleaned = reply.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(json)?/, "").replace(/```$/, "").trim();
      }
      
      const arr = JSON.parse(cleaned);
      if (Array.isArray(arr) && arr.length === 3) {
        evalSentences = arr;
      }
    } catch (e) {
      console.warn("Failed to generate custom evaluation sentences, using default curriculum:", e);
      // Fallback defaults:
      evalSentences = [
        "The fat cat sat on the red mat.",
        "A cute little puppy runs in the bright sun.",
        "The brave astronaut traveled in a rocket to explore the giant moon."
      ];
    } finally {
      isGenerating = false;
    }
  }

  async function handleStartPractice(level: 1 | 2 | 3 | 4 | 5) {
    currentLevel = level;
    mode = "practice";
    await generateSentence();
  }

  async function handleStartEvaluation() {
    mode = "evaluation";
    evalStep = 0;
    evalScores = [];
    await generateEvaluationCurriculum();
    targetText = evalSentences[evalStep];
    speakText("Let's read some sentences together. Read this first sentence out loud.");
  }

  async function handleNextEvalStep() {
    if (evalStep < evalSentences.length - 1) {
      evalStep++;
      targetText = evalSentences[evalStep];
      hasAttempted = false;
      matchedIndices = [];
      spokenText = "";
      speakText("Good. Now read this next sentence.");
    } else {
      // Complete evaluation
      const totalScore = evalScores.reduce((a, b) => a + b, 0) / evalSentences.length;
      if (totalScore >= 0.85) {
        currentLevel = 5;
      } else if (totalScore >= 0.65) {
        currentLevel = 4;
      } else if (totalScore >= 0.45) {
        currentLevel = 3;
      } else if (totalScore >= 0.25) {
        currentLevel = 2;
      } else {
        currentLevel = 1;
      }

      mode = "results";
      // Unlock badge for evaluation
      await learnStore.unlockBadge("reading_level", "Pronunciation Star", "Completed the reading level evaluation!", "🗣️");
      speakText(`Evaluation finished! I have placed you in Level ${currentLevel}. Let's start practicing!`);
    }
  }
</script>

<svelte:head>
  <title>Reading Quest - Cerebro Learn</title>
</svelte:head>

<Header title="Reading Quest" showBack={true} backUrl="/learn/hub">
  {#snippet customActions()}
    <Button 
      variant="ghost" 
      size="icon" 
      onclick={toggleSpeech} 
      class="rounded-full size-10 text-muted-foreground hover:text-foreground"
      aria-label="Toggle voice feedback"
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
  <div class="max-w-2xl mx-auto space-y-6">

    <!-- Active Profile & Stats Header -->
    {#if learnStore.activeProfile}
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="text-2xl">{learnStore.activeProfile.avatar}</span>
          <span class="font-bold text-sm">{learnStore.activeProfile.name}'s Reading Quest</span>
        </div>
        <div class="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full text-xs text-amber-500 font-semibold">
          <Star class="size-3 fill-amber-500" />
          {learnStore.activeProfile.points} Stars
        </div>
      </div>
    {/if}

    <!-- ─── SELECT MODE ─── -->
    {#if mode === "select"}
      <Card class="border-2 shadow-lg">
        <CardContent class="p-6 sm:p-8 text-center space-y-6">
          <div class="inline-flex p-4 bg-primary/10 rounded-2xl text-primary animate-pulse">
            <BookOpen class="size-10" />
          </div>

          <div class="space-y-2">
            <h2 class="text-2xl font-extrabold tracking-tight">AI Reading Buddy</h2>
            <p class="text-muted-foreground text-sm max-w-sm mx-auto">
              Read aloud and get instant feedback from your AI buddy! Speak clearly into your mic.
            </p>
          </div>

          <!-- Action Buttons -->
          <div class="space-y-4 pt-2">
            <Button onclick={handleStartEvaluation} size="lg" class="w-full gap-2 bg-gradient-to-r from-primary to-indigo-600">
              <Sparkles class="size-5" /> Evaluate My Level
            </Button>
            
            <div class="relative flex py-2 items-center justify-center">
              <div class="flex-grow border-t border-muted"></div>
              <span class="flex-shrink mx-4 text-xs uppercase tracking-wider text-muted-foreground font-bold">Or Pick Level</span>
              <div class="flex-grow border-t border-muted"></div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <Button onclick={() => handleStartPractice(1)} variant="outline" class="h-16 flex-col p-1 hover:border-blue-500/50">
                <span class="font-bold text-xs">Level 1</span>
                <span class="text-[9px] text-muted-foreground text-center">Letter Phonics</span>
              </Button>
              <Button onclick={() => handleStartPractice(2)} variant="outline" class="h-16 flex-col p-1 hover:border-emerald-500/50">
                <span class="font-bold text-xs">Level 2</span>
                <span class="text-[9px] text-muted-foreground text-center">3-Letter Words</span>
              </Button>
              <Button onclick={() => handleStartPractice(3)} variant="outline" class="h-16 flex-col p-1 hover:border-purple-500/50">
                <span class="font-bold text-xs">Level 3</span>
                <span class="text-[9px] text-muted-foreground text-center">4-Letter Words</span>
              </Button>
              <Button onclick={() => handleStartPractice(4)} variant="outline" class="h-16 flex-col p-1 hover:border-amber-500/50">
                <span class="font-bold text-xs">Level 4</span>
                <span class="text-[9px] text-muted-foreground text-center">5-Letter Words</span>
              </Button>
              <Button onclick={() => handleStartPractice(5)} variant="outline" class="h-16 flex-col p-1 hover:border-rose-500/50">
                <span class="font-bold text-xs">Level 5</span>
                <span class="text-[9px] text-muted-foreground text-center">Full Sentences</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    {/if}

    <!-- ─── EVALUATION MODE ─── -->
    {#if mode === "evaluation"}
      <Card class="border-2 shadow-lg">
        <CardContent class="p-6 sm:p-8 space-y-6">
          {#if isGenerating}
            <div class="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <Loader2 class="size-8 text-primary animate-spin" />
              <div>
                <h3 class="font-bold">Crafting your personal reading quest...</h3>
                <p class="text-xs text-muted-foreground font-serif">Weaving test sentences from your interests.</p>
              </div>
            </div>
          {:else}
            <div class="flex justify-between items-center">
              <Badge variant="outline">Evaluation Sentence {evalStep + 1} of {evalSentences.length}</Badge>
              <Button onclick={() => speakText(targetText)} variant="outline" size="sm" class="gap-1.5 text-xs">
                <Volume2 class="size-3.5 text-primary" /> Listen
              </Button>
            </div>

            <!-- Sentence Display -->
            <div class="bg-muted/40 border rounded-2xl p-6 text-center shadow-inner">
              <p class="text-xl sm:text-2xl font-bold font-serif leading-relaxed text-foreground select-none">
                {targetText}
              </p>
            </div>

            <!-- Interaction buttons -->
            <div class="flex flex-col items-center justify-center space-y-4 pt-2">
              {#if isListening}
                <Button onclick={stopListening} variant="destructive" class="size-16 rounded-full shadow-lg animate-pulse">
                  <MicOff class="size-7" />
                </Button>
                <span class="text-xs text-destructive animate-pulse font-bold tracking-wider uppercase">Listening... Read the sentence now!</span>
              {:else}
                <Button onclick={startListening} class="size-16 rounded-full shadow-lg bg-primary hover:bg-primary/95 text-primary-foreground transform hover:scale-105 active:scale-95 transition-all">
                  <Mic class="size-7" />
                </Button>
                <span class="text-xs text-muted-foreground">Tap the microphone to read out loud</span>
              {/if}
            </div>

            {#if hasAttempted}
              <div class="p-4 bg-muted/40 border rounded-xl space-y-2">
                <span class="text-xs font-bold text-muted-foreground uppercase tracking-wide">Heard transcript:</span>
                <p class="text-sm font-semibold italic text-foreground">"{spokenText}"</p>
                <div class="flex justify-end pt-2">
                  <Button onclick={handleNextEvalStep} class="gap-1.5">
                    Continue <ArrowRight class="size-4" />
                  </Button>
                </div>
              </div>
            {/if}
          {/if}
        </CardContent>
      </Card>
    {/if}

    <!-- ─── EVALUATION RESULTS MODE ─── -->
    {#if mode === "results"}
      <Card class="border-2 shadow-lg text-center">
        <CardContent class="p-6 sm:p-8 space-y-6">
          <div class="inline-flex p-4 bg-emerald-500/10 rounded-full text-emerald-500 animate-bounce">
            <Award class="size-12" />
          </div>

          <div class="space-y-1">
            <h2 class="text-2xl font-extrabold">Evaluation Completed!</h2>
            <p class="text-xs text-muted-foreground">Based on your reading accuracy, you have been placed in:</p>
          </div>

          <div class="bg-primary/10 border border-primary/20 rounded-2xl py-4 px-6 inline-block">
            <span class="text-lg text-muted-foreground font-semibold">Recommended level</span>
            <h3 class="text-3xl font-black text-primary mt-1">Level {currentLevel}</h3>
            <p class="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mt-1">
              {#if currentLevel === 1}Letter Phonics{:else if currentLevel === 2}3-Letter Words{:else if currentLevel === 3}4-Letter Words{:else if currentLevel === 4}5-Letter Words{:else}Full Sentences{/if}
            </p>
          </div>

          <div class="flex gap-3 justify-center pt-2">
            <Button onclick={() => mode = "select"} variant="outline">Change Level</Button>
            <Button onclick={() => handleStartPractice(currentLevel)} class="gap-1.5">
              Start Practice <Play class="size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    {/if}

    <!-- ─── PRACTICE MODE ─── -->
    {#if mode === "practice"}
      <Card class="border-2 shadow-lg">
        <CardContent class="p-6 sm:p-8 space-y-6 relative">
          
          <div class="flex justify-between items-center">
            <Badge variant="secondary" class="capitalize">
              {#if currentLevel === 1}Level 1: Phonics{:else if currentLevel === 2}Level 2: 3-Letter Words{:else if currentLevel === 3}Level 3: 4-Letter Words{:else if currentLevel === 4}Level 4: 5-Letter Words{:else}Level 5: Sentences{/if}
            </Badge>
            <div class="flex gap-2">
              <Button onclick={() => speakText(targetText)} disabled={isGenerating || !targetText} variant="outline" size="sm" class="gap-1.5 text-xs">
                <Volume2 class="size-3.5 text-primary" /> Listen
              </Button>
              <Button onclick={generateSentence} disabled={isGenerating} variant="ghost" size="sm" class="gap-1 text-xs text-muted-foreground hover:text-foreground">
                <RefreshCw class="size-3.5 {isGenerating ? 'animate-spin' : ''}" /> Skip
              </Button>
            </div>
          </div>

          {#if isGenerating}
            <div class="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <Loader2 class="size-8 text-primary animate-spin" />
              <div>
                <h3 class="font-bold">Generating Reading Quest...</h3>
                <p class="text-xs text-muted-foreground font-serif">Tailoring words using your interests.</p>
              </div>
            </div>
          {:else}
            <!-- Sentence Display Word-by-Word Grading -->
            <div class="bg-card border rounded-2xl p-6 sm:p-8 text-center shadow-inner select-none">
              <div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-3 font-serif text-2xl sm:text-3xl font-bold leading-relaxed">
                {#each targetWords as word, idx}
                  {@const isAttemptedWord = hasAttempted}
                  {@const isMatched = matchedIndices.includes(idx)}
                  
                  <span 
                    class="rounded-lg px-1.5 py-0.5 transition-colors duration-300 {
                      isAttemptedWord
                        ? isMatched
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                          : 'bg-destructive/10 text-destructive border border-destructive/20 line-through decoration-wavy'
                        : 'text-foreground'
                    }"
                  >
                    {word}
                  </span>
                {/each}
              </div>
            </div>

            <!-- Speech input triggers -->
            <div class="flex flex-col items-center justify-center space-y-4 pt-2">
              {#if isListening}
                <Button onclick={stopListening} variant="destructive" class="size-16 rounded-full shadow-lg animate-pulse">
                  <MicOff class="size-7" />
                </Button>
                <span class="text-xs text-destructive animate-pulse font-bold tracking-wider uppercase">Listening... Speak now!</span>
              {:else}
                <Button onclick={startListening} class="size-16 rounded-full shadow-lg bg-primary hover:bg-primary/95 text-primary-foreground transform hover:scale-105 active:scale-95 transition-all">
                  <Mic class="size-7" />
                </Button>
                <span class="text-xs text-muted-foreground">Tap microphone and read sentence out loud</span>
              {/if}
            </div>

            {#if hasAttempted}
              <div class="p-4 bg-muted/30 border rounded-2xl space-y-3 animate-fadeIn">
                <div>
                  <span class="text-xs font-bold text-muted-foreground uppercase tracking-wide">Transcript heard:</span>
                  <p class="text-sm font-semibold italic text-foreground mt-1">"{spokenText}"</p>
                </div>
                
                <div class="flex justify-between items-center pt-2 border-t">
                  <span class="text-xs text-muted-foreground">
                    Pronounced: <strong class="text-emerald-600 dark:text-emerald-400">{matchedIndices.length}</strong> / {targetWords.length} words
                  </span>
                  
                  <div class="flex gap-2">
                    <Button variant="outline" size="sm" onclick={startListening} class="gap-1">
                      <Mic class="size-3.5" /> Try Again
                    </Button>
                    <Button size="sm" onclick={generateSentence} class="gap-1">
                      Next <ArrowRight class="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            {/if}
          {/if}
        </CardContent>
      </Card>
    {/if}

  </div>
</div>
