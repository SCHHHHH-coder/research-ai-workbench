import { useEffect, useState } from "react";

function shiftISODate(value, days) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function migrateToStartDate(parsed, initialValue) {
  if (parsed.workspace?.version === initialValue.workspace.version) {
    return parsed;
  }
  const migrated = parsed.workspace?.startDate
    ? parsed
    : {
    ...parsed,
    workspace: initialValue.workspace,
    tasks: (parsed.tasks || []).map((task) => ({
      ...task,
      date: shiftISODate(task.date, 1),
    })),
    english: {
      ...initialValue.english,
      ...parsed.english,
      sessions: (parsed.english?.sessions || []).map((session) => ({
        ...session,
        date: shiftISODate(session.date, 1),
      })),
    },
    exams: {
      ...initialValue.exams,
      ...parsed.exams,
      practices: (parsed.exams?.practices || []).map((practice) => ({
        ...practice,
        date: shiftISODate(practice.date, 1),
      })),
    },
    workouts: {
      ...initialValue.workouts,
      ...parsed.workouts,
      sessions: (parsed.workouts?.sessions || []).map((session) => ({
        ...session,
        date: shiftISODate(session.date, 1),
      })),
    },
    reviews: (parsed.reviews || []).map((review) => ({
      ...review,
      date: shiftISODate(review.date, 1),
    })),
    plan: null,
  };
  const startDate = migrated.workspace?.startDate || initialValue.workspace.startDate;
  const applyTrainingTemplate =
    migrated.workspace?.version !== initialValue.workspace.version;
  const legacyEnglishSessions = migrated.english?.sessions || [];
  const migratedEnglishSessions = legacyEnglishSessions
    .filter((session) => ["口语", "阅读", "外刊阅读"].includes(session.type))
    .map((session) => ({
      ...session,
      type: session.type === "阅读" ? "外刊阅读" : session.type,
      material: session.material || session.note || "",
      articles:
        session.type === "阅读" || session.type === "外刊阅读"
          ? Number(session.articles || 1)
          : session.articles,
    }));
  const migratedVocabSessions = legacyEnglishSessions
    .filter((session) => session.type === "词汇")
    .map((session) => ({
      id: session.id || `vocab-${session.date}-${session.minutes}`,
      date: session.date,
      exam: migrated.exams?.active || initialValue.exams.active,
      words: Number(session.words || 0),
      minutes: Number(session.minutes || 0),
      note: session.note || "",
    }));
  const migratedExams = applyTrainingTemplate
    ? initialValue.exams
    : {
        ...initialValue.exams,
        ...migrated.exams,
        vocabWeeklyGoal:
          migrated.exams?.vocabWeeklyGoal || initialValue.exams.vocabWeeklyGoal,
        vocabSessions: [
          ...(migrated.exams?.vocabSessions || []),
          ...migratedVocabSessions,
        ],
      };
  return {
    ...migrated,
    workspace: {
      ...initialValue.workspace,
      ...migrated.workspace,
      startDate,
      version: initialValue.workspace.version,
    },
    tasks: (migrated.tasks || []).map((task) =>
      task.date >= startDate ? { ...task, done: false } : task,
    ),
    english: {
      ...initialValue.english,
      ...migrated.english,
      sessions: migratedEnglishSessions,
    },
    exams: migratedExams,
    workouts: {
      ...initialValue.workouts,
      ...migrated.workouts,
      templateId: initialValue.workouts.templateId,
      weeklyGoal: applyTrainingTemplate
        ? initialValue.workouts.weeklyGoal
        : migrated.workouts?.weeklyGoal || initialValue.workouts.weeklyGoal,
      minuteGoal: applyTrainingTemplate
        ? initialValue.workouts.minuteGoal
        : migrated.workouts?.minuteGoal || initialValue.workouts.minuteGoal,
      sessions: migrated.workouts?.sessions || [],
    },
    plan: null,
  };
}

export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      if (!stored) return initialValue;
      const parsed = migrateToStartDate(JSON.parse(stored), initialValue);
      if (
        parsed &&
        typeof parsed === "object" &&
        initialValue &&
        typeof initialValue === "object" &&
        !Array.isArray(initialValue)
      ) {
        return {
          ...initialValue,
          ...parsed,
          profile: { ...initialValue.profile, ...parsed.profile },
          workspace: { ...initialValue.workspace, ...parsed.workspace },
          english: { ...initialValue.english, ...parsed.english },
          exams: { ...initialValue.exams, ...parsed.exams },
          readingBlog: {
            ...initialValue.readingBlog,
            ...parsed.readingBlog,
            suggestions: {
              ...initialValue.readingBlog?.suggestions,
              ...parsed.readingBlog?.suggestions,
            },
          },
          feed: { ...initialValue.feed, ...parsed.feed },
          settings: { ...initialValue.settings, ...parsed.settings },
        };
      }
      return parsed;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Local storage can be unavailable in private browser modes.
    }
  }, [key, value]);

  return [value, setValue];
}
