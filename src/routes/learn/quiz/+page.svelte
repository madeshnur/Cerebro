<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { learnStore } from "$lib/features/learn/learn.store.svelte";
  import { chatCompletion } from "$lib/features/learn/openrouter";
  import Header from "$lib/components/Header.svelte";
  import { Card, CardHeader, CardTitle, CardContent } from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { 
    Trophy, 
    Sparkles, 
    Check, 
    X, 
    Loader2, 
    ArrowRight,
    Star,
    Award,
    RefreshCw
  } from "lucide-svelte";

  interface QuizQuestion {
    question: string;
    options: string[];
    correct: string;
    explanation: string;
  }

  let currentQuestion = $state<QuizQuestion | null>(null);
  let isGenerating = $state(false);
  let errorMsg = $state("");
  
  // Game states
  let questionIndex = $state(1);
  const totalQuestions = 5;
  let correctCount = $state(0);
  let selectedOption = $state<string | null>(null);
  let hasAnswered = $state(false);
  let quizFinished = $state(false);

  onMount(async () => {
    if (!learnStore.activeProfile) {
      void goto("/learn");
      return;
    }

    await loadNextQuestion();
  });

  function getQuizSystemPrompt(): string {
    const p = learnStore.activeProfile;
    const interests = p?.interests.join(", ") || "general knowledge";
    const ageLabel = p?.age_group === "kid" ? "7-year-old child" : "adult";

    return `You are a friendly trivia quiz host. Generate exactly ONE multiple choice question suited for a ${ageLabel} with interests in: ${interests}.
    
    You MUST output your response as a single, valid JSON object with the following schema:
    {
      "question": "a clear question string",
      "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
      "correct": "one of the options exactly",
      "explanation": "brief sentence explaining the correct answer"
    }

    Do NOT wrap the response in markdown code blocks. Output raw JSON only. Do not add any conversational text before or after the JSON.`;
  }

  async function loadNextQuestion() {
    isGenerating = true;
    errorMsg = "";
    selectedOption = null;
    hasAnswered = false;
    currentQuestion = null;

    const userPrompt = `Generate a trivia question. Ensure it is unique and not already asked. Topics of interest: ${learnStore.activeProfile?.interests.join(", ") || "science, history"}.`;

    try {
      const reply = await chatCompletion(
        [{ role: "user", content: userPrompt }],
        getQuizSystemPrompt()
      );

      // Clean markdown formatting if added by AI
      let cleanedReply = reply.trim();
      if (cleanedReply.startsWith("```")) {
        cleanedReply = cleanedReply.replace(/^```(json)?/, "").replace(/```$/, "").trim();
      }

      const quizObj = JSON.parse(cleanedReply) as QuizQuestion;
      
      // Shuffle options to make it fun
      quizObj.options = quizObj.options.sort(() => Math.random() - 0.5);

      currentQuestion = quizObj;
    } catch (err: any) {
      console.error("Quiz Parse Error:", err);
      errorMsg = "Oops! The Quiz arena had trouble cooking up a question. Let's try again.";
    } finally {
      isGenerating = false;
    }
  }

  async function handleSelectOption(option: string) {
    if (hasAnswered) return;
    selectedOption = option;
    hasAnswered = true;

    if (currentQuestion && option === currentQuestion.correct) {
      correctCount++;
      // Award Stars
      await learnStore.addPoints(10);
    } else {
      // Small penalty points or 0? 0 points but encouraging
      await learnStore.addPoints(2);
    }
  }

  async function handleNextStep() {
    if (questionIndex < totalQuestions) {
      questionIndex++;
      await loadNextQuestion();
    } else {
      quizFinished = true;
      // Unlock badge if high score
      if (correctCount >= 3) {
        await learnStore.unlockBadge("quiz_master", "Brainiac", "Scored high in the Trivia Arena!", "🧠");
      }
    }
  }

  async function handleRestartQuiz() {
    questionIndex = 1;
    correctCount = 0;
    quizFinished = false;
    await loadNextQuestion();
  }
</script>

<svelte:head>
  <title>Trivia Showdown - Cerebro Learn</title>
</svelte:head>

<Header title="Trivia Showdown" showBack={true} backUrl="/learn/hub" />

<div class="min-h-[calc(100vh-3.5rem)] bg-gradient-to-b from-primary/5 via-background to-background px-4 py-8">
  <div class="max-w-xl mx-auto space-y-6">

    <!-- Active Profile & Stats Header -->
    {#if learnStore.activeProfile}
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="text-2xl">{learnStore.activeProfile.avatar}</span>
          <span class="font-bold text-sm">{learnStore.activeProfile.name}'s Quiz Session</span>
        </div>
        <div class="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full text-xs text-amber-500 font-semibold">
          <Star class="size-3 fill-amber-500" />
          {learnStore.activeProfile.points} Stars
        </div>
      </div>
    {/if}

    <!-- Progress Meter -->
    {#if !quizFinished}
      <div class="space-y-1.5">
        <div class="flex justify-between text-xs font-semibold text-muted-foreground">
          <span>Question {questionIndex} of {totalQuestions}</span>
          <span>Score: {correctCount} / {questionIndex - 1}</span>
        </div>
        <div class="w-full bg-secondary h-2 rounded-full overflow-hidden">
          <div 
            class="bg-primary h-full transition-all duration-300"
            style="width: {(questionIndex / totalQuestions) * 100}%"
          ></div>
        </div>
      </div>
    {/if}

    {#if quizFinished}
      <!-- Final Score Card -->
      <Card class="border-2 shadow-xl text-center relative overflow-hidden bg-card">
        <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-pink-500"></div>
        <CardContent class="p-8 space-y-6">
          <div class="inline-flex p-4 bg-primary/10 rounded-full text-primary animate-bounce">
            <Trophy class="size-12 text-amber-500" />
          </div>

          <div class="space-y-2">
            <h2 class="text-2xl sm:text-3xl font-extrabold">Quiz Completed!</h2>
            <p class="text-muted-foreground text-sm">
              Great effort in the Trivia Arena today!
            </p>
          </div>

          <div class="bg-muted/40 border rounded-2xl py-4 px-6 inline-block">
            <span class="text-3xl font-black text-primary">{correctCount}</span>
            <span class="text-muted-foreground text-lg"> / {totalQuestions} Correct</span>
          </div>

          <p class="text-sm text-muted-foreground leading-normal">
            {#if correctCount === totalQuestions}
              Wow! Perfect Score! You're an absolute genius! 🏆
            {:else}
              Good job! Practice makes perfect. Keep up the learning streak! 🌟
            {/if}
          </p>

          <div class="flex gap-3 justify-center">
            <Button href="/learn/hub" variant="outline">Back to Hub</Button>
            <Button onclick={handleRestartQuiz} class="gap-2">
              <RefreshCw class="size-4" /> Play Again
            </Button>
          </div>
        </CardContent>
      </Card>
    {:else}
      <!-- Active Question Card -->
      <Card class="border-2 shadow-lg relative overflow-hidden bg-card">
        <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-indigo-500"></div>
        <CardContent class="p-6 sm:p-8 space-y-6">
          {#if isGenerating}
            <div class="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <Loader2 class="size-8 text-primary animate-spin" />
              <div>
                <h3 class="font-bold">Cooking up a new Question...</h3>
                <p class="text-xs text-muted-foreground">Customizing trivia based on your profile.</p>
              </div>
            </div>
          {:else if errorMsg}
            <div class="py-6 flex flex-col items-center justify-center text-center space-y-4">
              <p class="text-sm text-destructive">{errorMsg}</p>
              <Button size="sm" onclick={loadNextQuestion}>Retry</Button>
            </div>
          {:else if currentQuestion}
            <!-- Question text -->
            <h3 class="text-lg sm:text-xl font-bold leading-normal text-foreground">
              {currentQuestion.question}
            </h3>

            <!-- Options Grid -->
            <div class="grid gap-3 pt-2">
              {#each currentQuestion.options as option}
                {@const isSelected = selectedOption === option}
                {@const isCorrectOption = option === currentQuestion.correct}
                
                <button
                  onclick={() => handleSelectOption(option)}
                  disabled={hasAnswered}
                  class="flex items-center justify-between text-left p-4 rounded-xl border-2 transition-all duration-200 w-full font-medium text-sm sm:text-base {
                    hasAnswered
                      ? isCorrectOption
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold'
                        : isSelected
                          ? 'border-destructive bg-destructive/10 text-destructive'
                          : 'border-muted opacity-60'
                      : 'hover:border-primary/50 hover:bg-primary/5 border-border'
                  }"
                >
                  <span>{option}</span>
                  {#if hasAnswered}
                    {#if isCorrectOption}
                      <Check class="size-5 text-emerald-500 shrink-0 ml-2" />
                    {:else}
                      <X class="size-5 text-destructive shrink-0 ml-2" />
                    {/if}
                  {/if}
                </button>
              {/each}
            </div>

            <!-- Answer Explanation Card -->
            {#if hasAnswered}
              <div class="p-4 bg-primary/5 border border-primary/20 rounded-xl space-y-1.5 animate-fadeIn">
                <div class="flex items-center gap-1.5 text-xs text-primary font-bold uppercase tracking-wider">
                  <Award class="size-4" /> Explanation
                </div>
                <p class="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {currentQuestion.explanation}
                </p>
              </div>
            {/if}

            <!-- Footer Next Button -->
            {#if hasAnswered}
              <div class="flex justify-end pt-2">
                <Button onclick={handleNextStep} class="gap-1.5">
                  {questionIndex === totalQuestions ? 'Finish Quiz' : 'Next Question'}
                  <ArrowRight class="size-4" />
                </Button>
              </div>
            {/if}
          {/if}
        </CardContent>
      </Card>
    {/if}

  </div>
</div>
