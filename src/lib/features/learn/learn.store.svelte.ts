import { getDb } from '../../db/index';
import type { LearnProfile, LearnSession, LearnMessage, LearnAchievement, LearnCourse, LearnLesson } from '../../db/types';
import { chatCompletion } from './openrouter';

export class LearnStore {
  // Profiles
  profiles = $state<LearnProfile[]>([]);
  activeProfile = $state<LearnProfile | null>(null);

  // Active Course & Syllabus
  activeCourse = $state<LearnCourse | null>(null);
  courseLessons = $state<LearnLesson[]>([]);
  activeLesson = $state<LearnLesson | null>(null);

  // Active Session & Messages (backward compatibility)
  activeSession = $state<LearnSession | null>(null);
  activeMessages = $state<LearnMessage[]>([]);

  // Achievements
  achievements = $state<LearnAchievement[]>([]);

  // Onboard / Settings
  apiKey = $state<string>('');
  selectedModel = $state<string>('google/gemini-2.5-flash');

  constructor() {
    if (typeof window !== 'undefined') {
      this.apiKey = localStorage.getItem('openrouter_api_key') || '';
      this.selectedModel = localStorage.getItem('openrouter_model') || 'google/gemini-2.5-flash';
    }
  }

  async init() {
    const db = getDb();
    
    // Load profiles
    this.profiles = await db.learn_profiles.toArray();
    
    // Load last active profile if stored
    if (typeof window !== 'undefined') {
      const activeProfileId = localStorage.getItem('active_learn_profile_id');
      if (activeProfileId) {
        const profile = await db.learn_profiles.get(activeProfileId);
        if (profile) {
          this.activeProfile = profile;
          await this.loadProfileData(profile.id);
        }
      }
    }
  }

  async loadProfileData(profileId: string) {
    const db = getDb();
    this.achievements = await db.learn_achievements.where('profile_id').equals(profileId).toArray();
    
    // Load active course
    const activeCourse = await db.learn_courses
      .where('profile_id')
      .equals(profileId)
      .and(c => c.status === 'active')
      .first();

    if (activeCourse) {
      this.activeCourse = activeCourse;
      // Load lessons
      this.courseLessons = await db.learn_lessons
        .where('course_id')
        .equals(activeCourse.id)
        .sortBy('day_number');
    } else {
      this.activeCourse = null;
      this.courseLessons = [];
    }
    
    // Load active session for standalone compatibility
    const activeSession = await db.learn_sessions
      .where('profile_id')
      .equals(profileId)
      .and(s => s.status === 'active')
      .first();

    if (activeSession) {
      this.activeSession = activeSession;
      this.activeMessages = await db.learn_messages
        .where('session_id')
        .equals(activeSession.id)
        .sortBy('created_at');
    } else {
      this.activeSession = null;
      this.activeMessages = [];
    }

    // Restore active lesson if exists in localStorage and matches current course
    let restored = false;
    if (typeof window !== 'undefined') {
      const activeLessonId = localStorage.getItem('active_learn_lesson_id');
      if (activeLessonId) {
        const lesson = await db.learn_lessons.get(activeLessonId);
        if (lesson && lesson.course_id === this.activeCourse?.id) {
          this.activeLesson = lesson;
          restored = true;
        }
      }
    }
    if (!restored) {
      this.activeLesson = null;
    }
  }

  async setAPIConfig(key: string, model: string) {
    this.apiKey = key;
    this.selectedModel = model;
    if (typeof window !== 'undefined') {
      localStorage.setItem('openrouter_api_key', key);
      localStorage.setItem('openrouter_model', model);
    }
  }

  async selectProfile(profileId: string | null) {
    if (!profileId) {
      this.activeProfile = null;
      this.activeCourse = null;
      this.courseLessons = [];
      this.activeLesson = null;
      this.achievements = [];
      this.activeSession = null;
      this.activeMessages = [];
      if (typeof window !== 'undefined') {
        localStorage.removeItem('active_learn_profile_id');
      }
      return;
    }

    const db = getDb();
    const profile = await db.learn_profiles.get(profileId);
    if (profile) {
      this.activeProfile = profile;
      if (typeof window !== 'undefined') {
        localStorage.setItem('active_learn_profile_id', profileId);
      }
      await this.loadProfileData(profileId);
    }
  }

  async createProfile(name: string, ageGroup: 'kid' | 'adult', interests: string[], avatar: string) {
    const db = getDb();
    const newProfile: LearnProfile = {
      id: crypto.randomUUID(),
      name,
      age_group: ageGroup,
      interests,
      avatar: avatar || '🧑‍🎓',
      points: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await db.learn_profiles.add(newProfile);
    this.profiles.push(newProfile);
    await this.selectProfile(newProfile.id);
  }

  async deleteProfile(profileId: string) {
    const db = getDb();
    await db.learn_profiles.delete(profileId);
    
    // Delete profile's courses, lessons and achievements
    const courses = await db.learn_courses.where('profile_id').equals(profileId).toArray();
    const courseIds = courses.map(c => c.id);
    
    await db.learn_courses.where('profile_id').equals(profileId).delete();
    await db.learn_achievements.where('profile_id').equals(profileId).delete();
    
    for (const cId of courseIds) {
      await db.learn_lessons.where('course_id').equals(cId).delete();
    }
    
    this.profiles = this.profiles.filter(p => p.id !== profileId);
    if (this.activeProfile?.id === profileId) {
      await this.selectProfile(null);
    }
  }

  async addPoints(amount: number) {
    if (!this.activeProfile) return;
    const db = getDb();
    this.activeProfile.points = Math.max(0, this.activeProfile.points + amount);
    this.activeProfile.updated_at = new Date().toISOString();
    await db.learn_profiles.put($state.snapshot(this.activeProfile));
    
    // Check points milestone achievement
    if (this.activeProfile.points >= 100) {
      await this.unlockBadge('points_100', 'Star Collector', 'Gathered 100 or more learning stars!', '⭐');
    }
  }

  // Generate complete dynamic course using OpenRouter
  async generateCourse(skillName: string, level: string, duration: number, modes: string[], specialNotes: string) {
    if (!this.activeProfile) return;
    const db = getDb();

    // Deactivate previous courses
    const prevCourses = await db.learn_courses
      .where('profile_id')
      .equals(this.activeProfile.id)
      .and(c => c.status === 'active')
      .toArray();

    for (const c of prevCourses) {
      c.status = 'completed';
      await db.learn_courses.put(c);
    }

    const courseId = crypto.randomUUID();
    const newCourse: LearnCourse = {
      id: courseId,
      profile_id: this.activeProfile.id,
      skill_name: skillName,
      current_level: level,
      duration_days: duration,
      selected_modes: modes,
      special_notes: specialNotes,
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    // Split the course duration into chunks of 10 days to avoid token truncation on long courses
    const chunkSize = 10;
    const chunks: { start: number; end: number }[] = [];
    for (let i = 1; i <= duration; i += chunkSize) {
      chunks.push({
        start: i,
        end: Math.min(i + chunkSize - 1, duration)
      });
    }

    const lessonsData: any[] = [];
    const systemInstructions = "You are a senior curriculum director. Respond only in raw JSON format.";

    for (const chunk of chunks) {
      const prompt = `Create a part of the day-by-day learning curriculum outline (specifically days ${chunk.start} to ${chunk.end} out of ${duration} days total) to learn "${skillName}" at a "${level}" level. 
      The learner is a ${this.activeProfile.age_group} interested in ${this.activeProfile.interests.join(", ")}.
      Special user requirements: ${specialNotes || 'None'}.
      
      The learning modes to distribute are: ${modes.join(", ")}.
      
      For each day in the range ${chunk.start} to ${chunk.end}, you must generate a JSON object with:
      - day: number (must match the day number in this range)
      - title: "Short Lesson Title"
      - concept_brief: "1-2 sentence explanation of the concept"
      - learning_mode: one of "${modes.join('", "')}"
      
      You MUST output your response as a single valid JSON object following this format:
      {
        "lessons": [
          {
            "day": ${chunk.start},
            "title": "Title",
            "concept_brief": "Concept focus brief",
            "learning_mode": "chat"
          },
          ...
        ]
      }
      
      Do NOT include markdown block wrapping. Output raw JSON only.`;

      const reply = await chatCompletion([
        { role: "user", content: prompt }
      ], systemInstructions, 2000);

      let chunkData;
      try {
        let cleaned = reply.trim();
        if (cleaned.startsWith("```")) {
          cleaned = cleaned.replace(/^```(json)?/, "").replace(/```$/, "").trim();
        }
        chunkData = JSON.parse(cleaned);
      } catch (e) {
        console.error(`Failed to parse course generation reply for days ${chunk.start}-${chunk.end}:`, reply, e);
        throw new Error(`The AI returned an incomplete syllabus for days ${chunk.start} to ${chunk.end}. Please try again.`);
      }

      if (chunkData && chunkData.lessons) {
        lessonsData.push(...chunkData.lessons);
      }
    }

    await db.learn_courses.add($state.snapshot(newCourse));
    this.activeCourse = newCourse;
    this.courseLessons = [];

    for (const l of lessonsData) {
      const lesson: LearnLesson = {
        id: crypto.randomUUID(),
        course_id: courseId,
        day_number: l.day,
        title: l.title || `Day ${l.day}`,
        concept_brief: l.concept_brief || "",
        learning_mode: l.learning_mode || "chat",
        activity_content: '{}', // Populate dynamically on demand
        status: l.day === 1 ? 'unlocked' : 'locked',
        evaluation_score: 0,
        evaluation_feedback: "",
        addon_prompt_next: "",
        completed_at: null
      };
      await db.learn_lessons.add($state.snapshot(lesson));
      this.courseLessons.push(lesson);
    }

    // Trigger initial badge
    await this.unlockBadge("course_creator", "Syllabus Architect", "Created a personalized AI learning path!", "🗺️");
  }

  // Generates detailed interactive challenges for a single lesson dynamically when starting the lesson
  async generateLessonActivity(lessonId: string) {
    const lesson = this.courseLessons.find(l => l.id === lessonId);
    if (!lesson || !this.activeCourse) return;

    // Check if already populated
    if (lesson.activity_content && lesson.activity_content !== '{}' && lesson.activity_content !== '""') {
      return;
    }

    const db = getDb();
    const mode = lesson.learning_mode;

    const prompt = `Generate the detailed interactive content for a single daily lesson.
    Course Subject: ${this.activeCourse.skill_name} (${this.activeCourse.current_level} Level)
    Learner Group: ${this.activeProfile?.age_group || 'kid'} with interests: ${this.activeProfile?.interests.join(', ') || 'none'}
    Lesson: Day ${lesson.day_number} - ${lesson.title}
    Concept Focus: ${lesson.concept_brief}
    Target Mode: ${mode}

    Depending on the Target Mode "${mode}", you MUST generate a JSON sub-object matching this schema:
    - If mode is "chat":
      {"tutor_role": "friendly kid-tutor persona details", "discussion_topic": "specific conversational starter"}
    - If mode is "puzzle":
      {"question": "Visual or phonics multiple-choice question", "options": ["Option A", "Option B", "Option C", "Option D"], "correct": "Must match correct option exactly", "explanation": "Brief child-friendly correction explanation"}
    - If mode is "game" or "story":
      {"scenario": "Interactive setup story", "options": ["Choice A", "Choice B", "Choice C"], "consequences": ["Outcome A", "Outcome B", "Outcome C"]}
    - If mode is "video":
      {"video_search_query": "short specific safe educational search term on YouTube"}

    You MUST output your response as a single valid JSON object following that schema.
    Do NOT include markdown block wrapping. Output raw JSON only.`;

    const systemInstructions = "You are a senior lesson content designer. Respond only in raw JSON.";
    const reply = await chatCompletion([
      { role: "user", content: prompt }
    ], systemInstructions, 1500);

    let cleaned = reply.trim();
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```(json)?/, "").replace(/```$/, "").trim();
    }

    // Verify it parses correctly
    JSON.parse(cleaned);

    lesson.activity_content = cleaned;
    await db.learn_lessons.put($state.snapshot(lesson));

    // Update active lesson state
    if (this.activeLesson?.id === lessonId) {
      this.activeLesson = lesson;
    }
  }

  async selectLesson(lessonId: string | null) {
    if (!lessonId) {
      this.activeLesson = null;
      if (typeof window !== 'undefined') {
        localStorage.removeItem('active_learn_lesson_id');
      }
      return;
    }
    const db = getDb();
    const lesson = await db.learn_lessons.get(lessonId);
    if (lesson) {
      this.activeLesson = lesson;
      if (typeof window !== 'undefined') {
        localStorage.setItem('active_learn_lesson_id', lessonId);
      }
    }
  }

  // AI-Driven evaluation of completed lesson work
  async evaluateLessonWork(lessonId: string, studentWork: string) {
    if (!this.activeLesson || !this.activeCourse) return;
    const db = getDb();

    // Call AI to evaluate and score
    const evalPrompt = `Evaluate the student's lesson completion.
    Course: ${this.activeCourse.skill_name} (${this.activeCourse.current_level})
    Lesson: Day ${this.activeLesson.day_number} - ${this.activeLesson.title}
    Concept: ${this.activeLesson.concept_brief}
    Completed Work: "${studentWork}"
    
    You MUST output your evaluation as a single valid JSON object with the following schema:
    {
      "score": number (integer 0 to 100),
      "feedback": "Encouraging kid-friendly critique or review details",
      "addon_prompt_next": "Warmup tip or question recommendation for tomorrow's lesson to build on top of today"
    }
    
    Do NOT output markdown. Raw JSON only.`;

    const reply = await chatCompletion([
      { role: "user", content: evalPrompt }
    ], "You are an encouraging AI tutor grader. Respond only in raw JSON.");

    let result;
    try {
      let cleaned = reply.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(json)?/, "").replace(/```$/, "").trim();
      }
      result = JSON.parse(cleaned);
    } catch (e) {
      console.error("Failed to parse evaluation response:", reply, e);
      result = {
        score: 85,
        feedback: "Awesome work! You did a fantastic job with today's challenge. Keep up the great practice!",
        addon_prompt_next: "Keep reviewing today's concepts."
      };
    }

    // Save evaluation to current lesson
    const lesson = this.courseLessons.find(l => l.id === lessonId);
    if (lesson) {
      lesson.status = 'completed';
      lesson.evaluation_score = result.score || 80;
      lesson.evaluation_feedback = result.feedback || "Good job!";
      lesson.addon_prompt_next = result.addon_prompt_next || "";
      lesson.completed_at = new Date().toISOString();
      await db.learn_lessons.put($state.snapshot(lesson));

      // Unlock next day lesson if exists
      const nextDay = lesson.day_number + 1;
      const nextLesson = this.courseLessons.find(l => l.day_number === nextDay);
      if (nextLesson) {
        nextLesson.status = 'unlocked';
        // Inject addon warmup prompt
        nextLesson.addon_prompt_next = result.addon_prompt_next || "";
        await db.learn_lessons.put($state.snapshot(nextLesson));
      }

      this.activeLesson = lesson;
      
      // Award Stars
      const starEarned = Math.max(5, Math.floor((result.score || 80) / 5));
      await this.addPoints(starEarned);

      // Check course completion status
      const allCompleted = this.courseLessons.every(l => l.status === 'completed');
      if (allCompleted) {
        this.activeCourse.status = 'completed';
        await db.learn_courses.put($state.snapshot(this.activeCourse));
        await this.unlockBadge("course_graduate", "Master Graduate", "Finished all days of an AI curriculum!", "🎓");
      }
    }
  }

  async unlockBadge(badgeId: string, title: string, description: string, icon: string) {
    if (!this.activeProfile) return;
    const db = getDb();

    const existing = await db.learn_achievements
      .where('profile_id')
      .equals(this.activeProfile.id)
      .and(a => a.badge_id === badgeId)
      .first();

    if (!existing) {
      const achievement: LearnAchievement = {
        id: crypto.randomUUID(),
        profile_id: this.activeProfile.id,
        badge_id: badgeId,
        title,
        description,
        icon,
        unlocked_at: new Date().toISOString()
      };
      await db.learn_achievements.add(achievement);
      this.achievements.push(achievement);
      await this.addPoints(20);
    }
  }

  // Standalone compatibility methods
  async startSession(skillId: string, topic: string) {
    if (!this.activeProfile) return;
    const db = getDb();

    // Deactivate previous sessions for this profile
    const prevSessions = await db.learn_sessions
      .where('profile_id')
      .equals(this.activeProfile.id)
      .and(s => s.status === 'active')
      .toArray();

    for (const s of prevSessions) {
      s.status = 'completed';
      await db.learn_sessions.put(s);
    }

    const sessionId = crypto.randomUUID();
    const newSession: LearnSession = {
      id: sessionId,
      profile_id: this.activeProfile.id,
      skill_id: skillId,
      topic: topic,
      status: 'active',
      difficulty: 'medium',
      progress: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    await db.learn_sessions.add(newSession);
    this.activeSession = newSession;
    this.activeMessages = [];
  }

  async addMessage(role: 'user' | 'assistant', content: string) {
    if (!this.activeSession) return;
    const db = getDb();

    const newMessage: LearnMessage = {
      id: crypto.randomUUID(),
      session_id: this.activeSession.id,
      role: role,
      content: content,
      created_at: new Date().toISOString()
    };

    await db.learn_messages.add(newMessage);
    this.activeMessages.push(newMessage);
  }
}

export const learnStore = new LearnStore();
