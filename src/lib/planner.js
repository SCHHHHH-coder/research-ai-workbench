import {
  dayIndex,
  fromISODate,
  getActiveDate,
  getWeekDates,
  getWorkbenchStart,
  isWithinWeekOf,
  startOfNextWeek,
  toISODate,
} from "./date";
import { TRAINING_PLAN } from "./trainingPlan";
import { getTrackedWorkItems } from "./workItems";

function addCompetitionTasks(data, weekStart, week) {
  const active = (data.competitions || []).filter(
    (competition) =>
      competition.status !== "已结束" &&
      competition.plan?.startDate &&
      competition.plan?.weeks?.length,
  );
  const targetStart = fromISODate(weekStart).getTime();
  const targetEnd = targetStart + 6 * 86_400_000;
  const dayOffsets = [0, 2, 5];

  active.forEach((competition, index) => {
    const planStart = fromISODate(competition.plan.startDate).getTime();
    if (targetEnd < planStart) return;
    const weekIndex = Math.max(
      0,
      Math.floor((targetStart - planStart) / (7 * 86_400_000)),
    );
    const phase = competition.plan.weeks[weekIndex];
    if (!phase) return;

    const day = week[dayOffsets[index % dayOffsets.length]];
    day.tasks.push(
      `竞赛备赛 · ${competition.shortName || competition.name}：${phase.title}（${phase.output}）`,
    );
  });

  const unplanned = (data.competitions || []).filter(
    (competition) =>
      competition.status !== "已结束" &&
      competition.competitionDate >= weekStart &&
      !competition.plan,
  );
  for (const competition of unplanned.slice(0, 3)) {
    week[2].tasks.push(
      `竞赛准备 · ${competition.shortName || competition.name}：确认本周训练重点和官方要求`,
    );
  }
}

export function calculateMetrics(data) {
  const startDate = getWorkbenchStart(data.workspace);
  const activeDate = getActiveDate(data.workspace);
  const currentTasks = getTrackedWorkItems(data).filter(
    (task) => task.date >= startDate && isWithinWeekOf(task.date, activeDate),
  );
  const completedTasks = currentTasks.filter((task) => task.done);
  const taskRate = currentTasks.length
    ? Math.round((completedTasks.length / currentTasks.length) * 100)
    : 0;
  const englishSessions = data.english.sessions.filter(
    (session) => session.date >= startDate && isWithinWeekOf(session.date, activeDate),
  );
  const englishMinutes = englishSessions.reduce((sum, item) => sum + Number(item.minutes), 0);
  const speakingMinutes = englishSessions
    .filter((session) => session.type === "口语")
    .reduce((sum, item) => sum + Number(item.minutes), 0);
  const readingMinutes = englishSessions
    .filter((session) => session.type === "外刊阅读")
    .reduce((sum, item) => sum + Number(item.minutes), 0);
  const dailySpeakingMinutes = englishSessions
    .filter((session) => session.date === activeDate && session.type === "口语")
    .reduce((sum, item) => sum + Number(item.minutes), 0);
  const dailyReadingArticles = englishSessions
    .filter((session) => session.date === activeDate && session.type === "外刊阅读")
    .reduce((sum, item) => sum + Number(item.articles || 0), 0);
  const weeklyReadingArticles = englishSessions
    .filter((session) => session.type === "外刊阅读")
    .reduce((sum, item) => sum + Number(item.articles || 0), 0);
  const workoutSessions = data.workouts.sessions.filter(
    (session) => session.date >= startDate && isWithinWeekOf(session.date, activeDate),
  );
  const workoutMinutes = workoutSessions.reduce(
    (sum, item) => sum + Number(item.duration),
    0,
  );
  const vocabSessions = (data.exams.vocabSessions || []).filter(
    (session) => session.date >= startDate && isWithinWeekOf(session.date, activeDate),
  );
  const vocabWords = vocabSessions.reduce((sum, item) => sum + Number(item.words || 0), 0);
  const examPlanningEnabled = data.exams.planningEnabled !== false;
  const activeExam = data.exams[data.exams.active === "IELTS" ? "ielts" : "cet6"];
  const weakestSection = [...activeExam.sections].sort(
    (a, b) =>
      (a.target > 0 ? a.score / a.target : 0) -
      (b.target > 0 ? b.score / b.target : 0),
  )[0];
  const savedPapers = data.feed.items.filter((item) => item.type === "paper" && item.saved);
  const reviewCount = data.reviews.filter(
    (review) => review.date >= startDate && isWithinWeekOf(review.date, activeDate),
  ).length;

  return {
    taskRate,
    activeDate,
    startDate,
    taskDone: completedTasks.length,
    taskTotal: currentTasks.length,
    englishMinutes,
    speakingMinutes,
    readingMinutes,
    dailySpeakingMinutes,
    dailyReadingArticles,
    weeklyReadingArticles,
    vocabWords,
    workoutSessions: workoutSessions.length,
    workoutMinutes,
    activeExam: data.exams.active,
    examPlanningEnabled,
    examCurrent: activeExam.current,
    examTarget: activeExam.target,
    weakestSection: examPlanningEnabled ? weakestSection.name : null,
    savedPapers: savedPapers.length,
    reviewCount,
  };
}

function pickStudyTask(data) {
  const startDate = getWorkbenchStart(data.workspace);
  const activeDate = getActiveDate(data.workspace);
  return (
    getTrackedWorkItems(data).find(
      (task) =>
        !task.done &&
        task.date >= startDate &&
        isWithinWeekOf(task.date, activeDate) &&
        ["研究", "英语"].includes(task.category),
    )?.title || "推进本周核心研究任务"
  );
}

export function buildLocalPlan(data) {
  const metrics = calculateMetrics(data);
  const weakSection = metrics.weakestSection;
  const englishGap = Math.max(metrics.englishMinutes, 0);
  const workoutGap = Math.max(0, data.workouts.weeklyGoal - metrics.workoutSessions);
  const studyTask = pickStudyTask(data);
  const focus = [];

  if (metrics.taskRate < 75) {
    focus.push("减少并行任务，把每天的核心事项控制在 3 件以内");
  } else {
    focus.push("保持本周任务密度，继续推进最重要的研究任务");
  }
  focus.push(
    metrics.examPlanningEnabled
      ? `口语每天 15 分钟，外刊每天精读 1 篇；考试优先补强${weakSection}`
      : "口语每天 15 分钟，外刊每天精读 1 篇；考试模块等待出分后再规划",
  );
  focus.push(
    workoutGap > 0
      ? `按固定模板补足训练，本周还差 ${workoutGap} 次运动`
      : "按 3 个上肢日 + 1 个腿日执行，保留周四和周日恢复",
  );

  const trainingByDay = Object.fromEntries(TRAINING_PLAN.map((day) => [day.day, day]));
  const weekStart = toISODate(startOfNextWeek(fromISODate(metrics.activeDate)));
  const week = [
    {
      day: "周一",
      theme: "重新建立节奏",
      tasks: [
        studyTask,
        "口语 15 分钟 + 外刊精读 1 篇",
        `${trainingByDay.周一.title}：${trainingByDay.周一.subtitle}`,
      ],
    },
    {
      day: "周二",
      theme: "弱项突破",
      tasks: [
        "游泳课约 60 分钟",
        "口语 15 分钟 + 外刊精读 1 篇",
        metrics.examPlanningEnabled
          ? `${weakSection}专项训练 35 分钟`
          : "研究任务深度块 45 分钟",
      ],
    },
    {
      day: "周三",
      theme: "稳定输出",
      tasks: [
        `${trainingByDay.周三.title}：${trainingByDay.周三.subtitle}`,
        "口语 15 分钟 + 外刊精读 1 篇",
        studyTask,
      ],
    },
    {
      day: "周四",
      theme: "限时检验",
      tasks: [
        metrics.examPlanningEnabled
          ? `${weakSection}限时练习并复盘`
          : "研究任务限时推进并复盘",
        "口语 15 分钟 + 外刊精读 1 篇",
        "完全休息，状态好时轻松走",
      ],
    },
    {
      day: "周五",
      theme: "收束本周",
      tasks: [
        `${trainingByDay.周五.title}：${trainingByDay.周五.subtitle}`,
        "口语 15 分钟 + 外刊精读 1 篇",
        "清理未完成任务",
      ],
    },
    {
      day: "周六",
      theme: "完整练习",
      tasks: [
        `${trainingByDay.周六.title}：${trainingByDay.周六.subtitle}`,
        "口语 15 分钟 + 外刊精读 1 篇",
        metrics.examPlanningEnabled ? "雅思/四六级半套训练" : "整理一篇研究笔记",
        "研究复盘 45 分钟",
      ],
    },
    {
      day: "周日",
      theme: "复盘与恢复",
      tasks: ["完全休息", "口语 15 分钟 + 外刊精读 1 篇", "记录本周三个有效动作"],
    },
  ];
  addCompetitionTasks(data, weekStart, week);

  const competitionFocus = (data.competitions || []).filter(
    (competition) =>
      competition.status !== "已结束" &&
      competition.competitionDate &&
      competition.competitionDate >= metrics.activeDate,
  );
  if (competitionFocus.length) {
    focus.push(
      `纳入${competitionFocus
        .slice(0, 3)
        .map((competition) => competition.shortName || competition.name)
        .join("、")}备赛节奏，按对应阶段安排专项任务`,
    );
  }

  return {
    source: "local",
    generatedAt: new Date().toISOString(),
    weekOf: weekStart,
    summary: `本周任务完成率 ${metrics.taskRate}%，英语累计 ${englishGap} 分钟，完成 ${metrics.workoutSessions} 次运动。下周应以“${metrics.examPlanningEnabled ? `${weakSection}补强 + ` : ""}单线程推进研究任务 + 每日英语习惯 + 稳定运动”为主线，任务量保持克制。`,
    focus,
    week,
    checkpoints: [
      `下周任务完成率不低于 ${Math.max(70, Math.min(85, metrics.taskRate + 8))}%`,
      "口语每天 15 分钟，外刊每天精读 1 篇，至少完成 5 天",
      `运动完成 ${data.workouts.weeklyGoal} 次，复盘不少于 5 天`,
    ],
    risks: [
      metrics.taskRate < 60
        ? "任务完成率偏低，先删减低价值事项，再提高执行量。"
        : "任务安排较满，连续两天未完成时应主动减少次日任务。",
      "资讯和论文推荐只作为输入，建议每天限定阅读时间，避免挤占核心学习块。",
    ],
    metrics,
  };
}

export function getWeekBarsFromSessions(sessions, valueKey = "minutes", anchor = new Date()) {
  const dates = getWeekDates(anchor);
  return dates.map((day) => ({
    ...day,
    value: sessions
      .filter((session) => session.date === day.date)
      .reduce((sum, item) => sum + Number(item[valueKey] || 0), 0),
  }));
}

export function tasksForDay(tasks, date) {
  return tasks
    .filter((task) => task.date === date)
    .sort((a, b) => {
      const priorities = { high: 0, medium: 1, low: 2 };
      return priorities[a.priority] - priorities[b.priority] || a.time.localeCompare(b.time);
    });
}

export function taskDayPosition(date) {
  return dayIndex(date);
}
