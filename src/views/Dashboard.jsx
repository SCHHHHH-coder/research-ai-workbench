import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Circle,
  Clock3,
  Dumbbell,
  Flame,
  Languages,
  Newspaper,
  Sparkles,
  Target,
} from "lucide-react";
import { PageHeader, Pill, ProgressRing, SectionTitle, StatBlock } from "../components/ui";
import {
  activeDateObject,
  activeDayLabel,
  formatDateCN,
  getActiveDate,
  greeting,
  isBeforeWorkbenchStart,
} from "../lib/date";
import { buildLocalPlan, calculateMetrics } from "../lib/planner";
import { getTrainingPlanDay } from "../lib/trainingPlan";

const categoryTone = {
  英语: "blue",
  运动: "orange",
  竞赛: "orange",
  阅读: "teal",
  博客: "blue",
  研究: "teal",
  复盘: "violet",
  生活: "neutral",
};

export default function Dashboard({ data, setData, goTo }) {
  const metrics = calculateMetrics(data);
  const activeDate = getActiveDate(data.workspace);
  const dayLabel = activeDayLabel(data.workspace);
  const startsTomorrow = isBeforeWorkbenchStart(data.workspace);
  const todayTasks = data.tasks
    .filter((task) => task.date === activeDate)
    .sort((a, b) => {
      const priority = { high: 0, medium: 1, low: 2 };
      return priority[a.priority] - priority[b.priority] || a.time.localeCompare(b.time);
    });
  const readingPlansToday = (data.readingBlog?.plans || []).filter(
    (plan) => plan.date === activeDate,
  );
  const doneToday =
    todayTasks.filter((task) => task.done).length +
    readingPlansToday.filter((plan) => plan.done).length;
  const totalToday = todayTasks.length + readingPlansToday.length;
  const todayRate = totalToday ? Math.round((doneToday / totalToday) * 100) : 0;
  const activeExam = data.exams[data.exams.active === "IELTS" ? "ielts" : "cet6"];
  const speakingGoal = Number(data.english.speakingDailyMinutes || 15);
  const readingGoal = Number(data.english.readingDailyArticles || 1);
  const speakingRate = Math.min(
    100,
    Math.round((metrics.dailySpeakingMinutes / speakingGoal) * 100),
  );
  const readingRate = Math.min(
    100,
    Math.round((metrics.dailyReadingArticles / readingGoal) * 100),
  );
  const englishRate = Math.round((speakingRate + readingRate) / 2);
  const examProgress = Math.min(
    100,
    activeExam.target > 0
      ? Math.round((Number(activeExam.current) / Number(activeExam.target)) * 100)
      : 0,
  );
  const nextUnfinished =
    todayTasks.find((task) => !task.done) ||
    readingPlansToday.find((plan) => !plan.done);
  const localPlan = data.plan || buildLocalPlan(data);
  const savedItems = data.feed.items.filter((item) => item.saved);
  const trainingToday = getTrainingPlanDay(activeDate);

  function toggleTask(taskId) {
    setData((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === taskId ? { ...task, done: !task.done } : task,
      ),
    }));
  }

  function toggleReadingPlan(planId) {
    setData((current) => ({
      ...current,
      readingBlog: {
        ...current.readingBlog,
        plans: (current.readingBlog?.plans || []).map((plan) =>
          plan.id === planId
            ? {
                ...plan,
                done: !plan.done,
                completedAt: plan.done ? null : Date.now(),
              }
            : plan,
        ),
      },
    }));
  }

  return (
    <div className="view">
      <PageHeader
        eyebrow={`${startsTomorrow ? "今日 · " : ""}${formatDateCN(activeDateObject(data.workspace))}`}
        title={
          startsTomorrow
            ? `今日开始，${data.profile.name || "按计划推进"}`
            : `${greeting()}，${data.profile.name || "今天继续推进"}`
        }
        description={
          startsTomorrow
            ? "本轮计划从今日启用，之前的记录不进入新的统计和计划计算。"
            : "把注意力留给最重要的三件事。工作台会记录节奏，并在需要时给出下一步。"
        }
        actions={
          <>
            <button className="button button-secondary" type="button" onClick={() => goTo("tasks")}>
              <Check size={17} />
              添加待办
            </button>
            <button className="button button-primary" type="button" onClick={() => goTo("plan")}>
              <Sparkles size={17} />
              查看本周计划
            </button>
          </>
        }
      />

      <section className="stat-strip">
        <StatBlock
          label={`${dayLabel}完成`}
          value={`${doneToday}/${totalToday}`}
          hint={`${todayRate}% 的${dayLabel}节奏`}
          icon={Check}
          accent="teal"
        />
        <StatBlock
          label="英语训练"
          value={`${metrics.dailySpeakingMinutes} 分钟 · ${metrics.dailyReadingArticles} 篇`}
          hint={`每日目标 ${speakingGoal} 分钟 + ${readingGoal} 篇`}
          icon={Languages}
          accent="blue"
        />
        <StatBlock
          label="运动"
          value={`${metrics.workoutSessions} 次`}
          hint={`本周目标 ${data.workouts.weeklyGoal} 次`}
          icon={Dumbbell}
          accent="orange"
        />
        <StatBlock
          label="本周复盘"
          value={`${metrics.reviewCount} 天`}
          hint="持续记录才能让建议更准确"
          icon={Flame}
          accent="violet"
        />
      </section>

      <div className="dashboard-grid">
        <section className="panel today-panel">
          <SectionTitle
            title={`${dayLabel}待办`}
            description={
              nextUnfinished
                ? `下一项：${nextUnfinished.title}`
                : `${dayLabel}的任务已经全部完成`
            }
            action={
              <button className="text-button" type="button" onClick={() => goTo("tasks")}>
                查看全部 <ArrowRight size={15} />
              </button>
            }
          />
          <div className="dashboard-task-list">
            {todayTasks.slice(0, 5).map((task) => (
              <div className={`dashboard-task ${task.done ? "is-done" : ""}`} key={task.id}>
                <button
                  className={`check-button ${task.done ? "checked" : ""}`}
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  aria-label={task.done ? "标记为未完成" : "标记为完成"}
                >
                  {task.done ? <Check size={14} /> : <Circle size={14} />}
                </button>
                <div className="dashboard-task-copy">
                  <div className="dashboard-task-title">{task.title}</div>
                  <div className="dashboard-task-meta">
                    <span>
                      <Clock3 size={13} /> {task.time}
                    </span>
                    <span>{task.estimate} 分钟</span>
                  </div>
                </div>
                <Pill tone={categoryTone[task.category] || "neutral"}>{task.category}</Pill>
              </div>
            ))}
          </div>
          <div className="dashboard-reading-block">
            <div className="dashboard-reading-head">
              <div>
                <BookOpen size={15} />
                <strong>阅读与博客计划</strong>
                <span>
                  {readingPlansToday.filter((plan) => plan.done).length}/
                  {readingPlansToday.length}
                </span>
              </div>
              <button className="text-button" type="button" onClick={() => goTo("reading")}>
                管理计划 <ArrowRight size={14} />
              </button>
            </div>
            {readingPlansToday.length ? (
              <div className="dashboard-reading-list">
                {readingPlansToday.map((plan) => (
                  <div
                    className={`dashboard-task dashboard-reading-task ${plan.done ? "is-done" : ""}`}
                    key={plan.id}
                  >
                    <button
                      className={`check-button ${plan.done ? "checked" : ""}`}
                      type="button"
                      onClick={() => toggleReadingPlan(plan.id)}
                      aria-label={plan.done ? "标记为未完成" : "标记为完成"}
                    >
                      {plan.done ? <Check size={14} /> : <Circle size={14} />}
                    </button>
                    <div className="dashboard-task-copy">
                      <div className="dashboard-task-title">{plan.title}</div>
                      <div className="dashboard-task-meta">
                        <span>{plan.type === "reading" ? "阅读" : "博客"}</span>
                        {plan.note ? <span>{plan.note}</span> : null}
                      </div>
                    </div>
                    <Pill tone={plan.type === "reading" ? "teal" : "blue"}>
                      {plan.type === "reading" ? "阅读" : "博客"}
                    </Pill>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dashboard-reading-empty">
                还没有今天要看的书或博客，可在“阅读与博客”中添加。
              </div>
            )}
          </div>
          <div className="today-footer">
            <div>
              <ProgressRing value={todayRate} size={68} stroke={7}>
                <strong>{todayRate}%</strong>
              </ProgressRing>
            </div>
            <div>
              <span className="muted-label">{dayLabel}节奏</span>
              <strong className="today-footer-title">
                {todayRate >= 80
                  ? "执行得很稳，保持剩余任务即可"
                  : todayRate >= 40
                    ? "已经进入状态，继续完成下一项"
                    : "从一个 25 分钟的小任务开始"}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel assistant-panel">
          <div className="assistant-topline">
            <span className="assistant-mark">
              <Sparkles size={16} />
            </span>
            <span>{dayLabel}建议</span>
            <Pill tone={data.plan?.source === "deepseek" ? "teal" : "neutral"}>
              {data.plan?.source === "deepseek" ? "DeepSeek" : "本地规划"}
            </Pill>
          </div>
          <h2>先把最重要的一段深度工作保住</h2>
          <p className="assistant-copy">
            当前任务完成率 {metrics.taskRate}%。建议先把研究任务放进上午第一个完整时间块，再进行英语训练。
          </p>
          <div className="assistant-actions">
            <div>
              <span>01</span>
              <p>{nextUnfinished?.title || `整理${dayLabel}最重要的三个任务`}</p>
            </div>
            <div>
              <span>02</span>
              <p>{localPlan.focus?.[1] || "完成一次英语弱项训练"}</p>
            </div>
            <div>
              <span>03</span>
              <p>{localPlan.focus?.[2] || "运动 30 分钟并记录感受"}</p>
            </div>
          </div>
          <button className="assistant-button" type="button" onClick={() => goTo("plan")}>
            生成本周行动计划 <ChevronRight size={16} />
          </button>
        </section>

        <section className="panel mini-panel">
          <SectionTitle
            title="英语与考试"
            action={<Languages size={18} className="section-icon blue" />}
          />
          <div className="mini-progress-row">
            <ProgressRing value={englishRate} size={72} stroke={7} color="var(--blue)">
              <strong>{englishRate}%</strong>
            </ProgressRing>
            <div>
              <strong>{englishRate}% 今日完成</strong>
              <p>口语 {metrics.dailySpeakingMinutes}/{speakingGoal} 分钟 · 外刊 {metrics.dailyReadingArticles}/{readingGoal} 篇</p>
              <button className="inline-link" type="button" onClick={() => goTo("english")}>
                记录口语或外刊 <ArrowRight size={14} />
              </button>
            </div>
          </div>
          <div className="mini-divider" />
          {data.exams.planningEnabled ? (
            <div className="exam-mini">
              <div>
                <span className="muted-label">{data.exams.active} 备考</span>
                <strong>{activeExam.current} / {activeExam.target}</strong>
              </div>
              <div className="linear-progress">
                <span style={{ width: `${examProgress}%` }} />
              </div>
              <button className="inline-link" type="button" onClick={() => goTo("exams")}>
                查看训练记录 <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <div className="exam-mini exam-mini-paused">
              <div>
                <span className="muted-label">考试规划</span>
                <strong>2027 年 2 月出分后启用</strong>
              </div>
              <Pill tone="neutral">暂存</Pill>
              <button className="inline-link" type="button" onClick={() => goTo("exams")}>
                查看模块 <ArrowRight size={14} />
              </button>
            </div>
          )}
        </section>

        <section className="panel mini-panel">
          <SectionTitle
            title="运动节奏"
            action={<Dumbbell size={18} className="section-icon orange" />}
          />
          <div className="dashboard-training-plan">
            <div>
              <span className="muted-label">今日训练</span>
              <strong>{trainingToday.title}</strong>
              <p>{trainingToday.subtitle}</p>
            </div>
            <Pill tone={trainingToday.type === "恢复" ? "teal" : "orange"}>
              {trainingToday.type}
            </Pill>
          </div>
          <div className="exercise-summary">
            <div>
              <span className="large-number">{metrics.workoutMinutes}</span>
              <span className="muted-label">本周分钟</span>
            </div>
            <div className="exercise-dots">
              {Array.from({ length: Math.max(data.workouts.weeklyGoal, metrics.workoutSessions) }, (_, index) => (
                <span
                  className={index < metrics.workoutSessions ? "filled" : ""}
                  key={index}
                  title={`第 ${index + 1} 次运动`}
                />
              ))}
            </div>
          </div>
          <div className="weekly-lines">
            {Array.from({ length: 7 }, (_, index) => {
              const day = ["一", "二", "三", "四", "五", "六", "日"][index];
              const date = new Date();
              const currentIndex = date.getDay() === 0 ? 6 : date.getDay() - 1;
              return (
                <div key={day} className={index <= currentIndex ? "active" : ""}>
                  <span>{day}</span>
                  <i />
                </div>
              );
            })}
          </div>
          <button className="inline-link" type="button" onClick={() => goTo("exercise")}>
            查看训练模板 <ArrowRight size={14} />
          </button>
        </section>

        <section className="panel mini-panel">
          <SectionTitle
            title="每日输入"
            action={<Newspaper size={18} className="section-icon teal" />}
          />
          <div className="feed-preview">
            {data.feed.items.slice(0, 2).map((item) => (
              <button type="button" onClick={() => goTo("resources")} key={item.id}>
                <span>{item.type === "paper" ? "PAPER" : "NEWS"}</span>
                <strong>{item.title}</strong>
              </button>
            ))}
          </div>
          <button className="inline-link" type="button" onClick={() => goTo("resources")}>
            刷新资讯与论文 <ArrowRight size={14} />
          </button>
        </section>

        <section className="panel review-prompt">
          <div className="review-prompt-icon">
            <BookOpen size={20} />
          </div>
          <div>
            <span className="muted-label">复盘提醒</span>
            <h3>{dayLabel}哪件事真正推动了目标？</h3>
            <p>用三分钟记下完成项、阻碍和下一步。</p>
          </div>
          <button className="button button-secondary" type="button" onClick={() => goTo("review")}>
            开始复盘
          </button>
        </section>
      </div>

      <section className="panel collection-strip">
        <div>
          <Target size={18} />
          <span>本周计划</span>
          <strong>{localPlan.summary}</strong>
        </div>
        <div>
          <CalendarDays size={18} />
          <span>已收藏</span>
          <strong>{savedItems.length} 条资讯与论文</strong>
        </div>
        <button className="text-button" type="button" onClick={() => goTo("plan")}>
          查看完整计划 <ArrowRight size={15} />
        </button>
      </section>
    </div>
  );
}
