import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Flame,
  Globe2,
  Mic2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  EmptyState,
  PageHeader,
  Pill,
  ProgressRing,
  SectionTitle,
  StatBlock,
  WeekBars,
} from "../components/ui";
import { createId } from "../lib/data";
import {
  activeDateObject,
  formatShortDate,
  getActiveDate,
  getWorkbenchStart,
  isWithinWeekOf,
} from "../lib/date";
import { getWeekBarsFromSessions } from "../lib/planner";

function calculateStreak(sessions, activeDate) {
  const uniqueDates = [...new Set(sessions.map((session) => session.date))].sort().reverse();
  if (!uniqueDates.length) return 0;
  const active = new Date(`${activeDate}T00:00:00`);
  active.setDate(active.getDate() - 1);
  const yesterday = `${active.getFullYear()}-${String(active.getMonth() + 1).padStart(2, "0")}-${String(active.getDate()).padStart(2, "0")}`;
  if (![activeDate, yesterday].includes(uniqueDates[0])) return 0;

  let streak = 1;
  const cursor = new Date(`${uniqueDates[0]}T00:00:00`);
  for (let index = 1; index < uniqueDates.length; index += 1) {
    cursor.setDate(cursor.getDate() - 1);
    const cursorDate = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (uniqueDates[index] !== cursorDate) break;
    streak += 1;
  }
  return streak;
}

function PracticeModule({
  type,
  color,
  icon: Icon,
  title,
  description,
  goalLabel,
  goalKey,
  goalValue,
  onGoalChange,
  form,
  setForm,
  materialLabel,
  materialPlaceholder,
  sessions,
  dailySessions,
  onAdd,
  onRemove,
  id,
}) {
  const minutes = sessions.reduce((sum, session) => sum + Number(session.minutes), 0);
  const dailyValue =
    type === "口语"
      ? dailySessions.reduce((sum, session) => sum + Number(session.minutes), 0)
      : dailySessions.reduce((sum, session) => sum + Number(session.articles || 0), 0);
  const weeklyValue =
    type === "口语"
      ? sessions
          .filter((session) => isWithinWeekOf(session.date, form.date))
          .reduce((sum, session) => sum + Number(session.minutes), 0)
      : sessions
          .filter((session) => isWithinWeekOf(session.date, form.date))
          .reduce((sum, session) => sum + Number(session.articles || 0), 0);
  const rate = goalValue
    ? Math.min(100, Math.round((dailyValue / Number(goalValue)) * 100))
    : 0;
  const recent = [...sessions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <section className="panel practice-module-panel" id={id}>
      <div className="practice-module-head">
        <div className={`practice-module-icon practice-module-icon-${color}`}>
          <Icon size={21} />
        </div>
        <div className="practice-module-copy">
          <span className="eyebrow">{type === "口语" ? "SPEAKING" : "FOREIGN READING"}</span>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <ProgressRing value={rate} size={76} stroke={7} color={`var(--${color})`}>
          <strong>{rate}%</strong>
          <span>今日</span>
        </ProgressRing>
      </div>

      <div className="practice-goal-row">
        <div>
          <span>{goalLabel}</span>
          <strong>
            {dailyValue} / {goalValue} {type === "口语" ? "分钟" : "篇"}
          </strong>
          <small>
            本周累计 {weeklyValue} {type === "口语" ? "分钟" : "篇"}
          </small>
        </div>
        <label>
          <span>每日目标</span>
          <input
            type="number"
            min={type === "口语" ? "5" : "1"}
            step={type === "口语" ? "5" : "1"}
            value={goalValue}
            onChange={(event) => onGoalChange(goalKey, event.target.value)}
          />
        </label>
      </div>

      <form className="practice-form" onSubmit={onAdd}>
        <div className="form-grid two">
          <label className="field">
            <span className="field-label">日期</span>
            <input
              type="date"
              value={form.date}
              onChange={(event) => setForm({ ...form, date: event.target.value })}
            />
          </label>
          <label className="field">
            <span className="field-label">分钟</span>
            <input
              type="number"
              min="1"
              value={form.minutes}
              onChange={(event) => setForm({ ...form, minutes: event.target.value })}
            />
          </label>
        </div>
        {type === "外刊阅读" ? (
          <label className="field">
            <span className="field-label">阅读篇数</span>
            <input
              type="number"
              min="1"
              value={form.articles}
              onChange={(event) => setForm({ ...form, articles: event.target.value })}
            />
          </label>
        ) : null}
        <label className="field">
          <span className="field-label">{materialLabel}</span>
          <input
            value={form.material}
            onChange={(event) => setForm({ ...form, material: event.target.value })}
            placeholder={materialPlaceholder}
          />
        </label>
        <label className="field">
          <span className="field-label">训练备注</span>
          <textarea
            rows="3"
            value={form.note}
            onChange={(event) => setForm({ ...form, note: event.target.value })}
            placeholder={
              type === "口语"
                ? "例如：录音复盘停顿、连接词和观点展开"
                : "例如：整理文章结构、核心观点和可复用表达"
            }
          />
        </label>
        <button className="button button-primary" type="submit">
          <Plus size={17} /> 保存{title}
        </button>
      </form>

      <div className="practice-recent">
        <div className="practice-recent-head">
          <strong>最近记录</strong>
          <Pill tone={color === "teal" ? "teal" : "blue"}>{sessions.length} 次</Pill>
        </div>
        {recent.length ? (
          recent.map((session) => (
            <div className="practice-session" key={session.id}>
              <div>
                <strong>{session.material || title}</strong>
                <span>
                  {formatShortDate(session.date)} · {session.minutes} 分钟
                  {type === "外刊阅读" ? ` · ${session.articles || 1} 篇` : ""}
                </span>
                {session.note ? <p>{session.note}</p> : null}
              </div>
              <button
                className="icon-button subtle"
                type="button"
                onClick={() => onRemove(session.id)}
                aria-label={`删除${title}记录`}
                title="删除记录"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))
        ) : (
          <EmptyState
            icon={type === "口语" ? Mic2 : BookOpen}
            title={`还没有${title}记录`}
            description="完成一次训练后在上方保存。"
          />
        )}
      </div>
    </section>
  );
}

export default function English({ data, setData }) {
  const activeDate = getActiveDate(data.workspace);
  const startDate = getWorkbenchStart(data.workspace);
  const [speakingForm, setSpeakingForm] = useState({
    date: activeDate,
    minutes: 15,
    material: "",
    note: "",
  });
  const [readingForm, setReadingForm] = useState({
    date: activeDate,
    minutes: 30,
    articles: 1,
    material: "",
    note: "",
  });

  const scopedSessions = useMemo(
    () =>
      data.english.sessions.filter(
        (session) =>
          session.date >= startDate && ["口语", "外刊阅读"].includes(session.type),
      ),
    [data.english.sessions, startDate],
  );
  const weekSessions = scopedSessions.filter((session) =>
    isWithinWeekOf(session.date, activeDate),
  );
  const speakingSessions = weekSessions.filter((session) => session.type === "口语");
  const readingSessions = weekSessions.filter((session) => session.type === "外刊阅读");
  const dailySpeakingSessions = scopedSessions.filter(
    (session) => session.date === activeDate && session.type === "口语",
  );
  const dailyReadingSessions = scopedSessions.filter(
    (session) => session.date === activeDate && session.type === "外刊阅读",
  );
  const speakingMinutes = speakingSessions.reduce(
    (sum, session) => sum + Number(session.minutes),
    0,
  );
  const readingMinutes = readingSessions.reduce(
    (sum, session) => sum + Number(session.minutes),
    0,
  );
  const dailySpeakingMinutes = dailySpeakingSessions.reduce(
    (sum, session) => sum + Number(session.minutes),
    0,
  );
  const dailyReadingArticles = dailyReadingSessions.reduce(
    (sum, session) => sum + Number(session.articles || 0),
    0,
  );
  const weeklyReadingArticles = readingSessions.reduce(
    (sum, session) => sum + Number(session.articles || 0),
    0,
  );
  const speakingGoal = Number(data.english.speakingDailyMinutes || 15);
  const readingGoal = Number(data.english.readingDailyArticles || 1);
  const bars = getWeekBarsFromSessions(
    weekSessions,
    "minutes",
    activeDateObject(data.workspace),
  );

  function addSession(type, form, setForm) {
    const session = {
      id: createId("english"),
      date: form.date,
      type,
      minutes: Number(form.minutes),
      articles: type === "外刊阅读" ? Number(form.articles || 1) : undefined,
      material: form.material.trim(),
      note: form.note.trim(),
    };
    setData((current) => ({
      ...current,
      english: {
        ...current.english,
        sessions: [session, ...current.english.sessions],
      },
    }));
    setForm((current) => ({ ...current, material: "", note: "" }));
  }

  function removeSession(id) {
    setData((current) => ({
      ...current,
      english: {
        ...current.english,
        sessions: current.english.sessions.filter((session) => session.id !== id),
      },
    }));
  }

  function updateGoal(key, value) {
    setData((current) => ({
      ...current,
      english: { ...current.english, [key]: Math.max(0, Number(value)) },
    }));
  }

  return (
    <div className="view">
      <PageHeader
        eyebrow="SPEAKING & FOREIGN READING"
        title="英语学习"
        description="每天完成 15 分钟口语和 1 篇外刊精读；词汇训练统一放入雅思/CET-6板块。"
        actions={
          <>
            <button
              className="button button-secondary"
              type="button"
              onClick={() =>
                document.getElementById("speaking-practice")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              <Mic2 size={17} /> 记录口语
            </button>
            <button
              className="button button-primary"
              type="button"
              onClick={() =>
                document.getElementById("reading-practice")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              <Globe2 size={17} /> 记录外刊阅读
            </button>
          </>
        }
      />

      <section className="stat-strip">
        <StatBlock
          label="今日口语"
          value={`${dailySpeakingMinutes} / ${speakingGoal} 分钟`}
          hint={`本周累计 ${speakingMinutes} 分钟`}
          icon={Mic2}
          accent="teal"
        />
        <StatBlock
          label="今日外刊"
          value={`${dailyReadingArticles} / ${readingGoal} 篇`}
          hint={`本周累计 ${weeklyReadingArticles} 篇`}
          icon={Globe2}
          accent="blue"
        />
        <StatBlock
          label="本周英语时间"
          value={`${speakingMinutes + readingMinutes} 分钟`}
          hint={`口语 ${speakingMinutes} · 外刊 ${readingMinutes}`}
          icon={CalendarCheck2}
          accent="violet"
        />
        <StatBlock
          label="连续记录"
          value={`${calculateStreak(scopedSessions, activeDate)} 天`}
          hint="口语或外刊阅读任一次即可"
          icon={Flame}
          accent="orange"
        />
      </section>

      <div className="english-duo-grid">
        <PracticeModule
          id="speaking-practice"
          type="口语"
          color="teal"
          icon={Mic2}
          title="口语练习"
          description="围绕雅思/CET口语、跟读、复述或自由表达进行训练。"
          goalLabel="今日口语进度"
          goalKey="speakingDailyMinutes"
          goalValue={speakingGoal}
          onGoalChange={updateGoal}
          form={speakingForm}
          setForm={setSpeakingForm}
          materialLabel="练习主题 / 材料"
          materialPlaceholder="例如：IELTS Part 2 个人经历话题"
          sessions={scopedSessions.filter((session) => session.type === "口语")}
          dailySessions={dailySpeakingSessions}
          onAdd={(event) => {
            event.preventDefault();
            addSession("口语", speakingForm, setSpeakingForm);
          }}
          onRemove={removeSession}
        />
        <PracticeModule
          id="reading-practice"
          type="外刊阅读"
          color="blue"
          icon={Globe2}
          title="外刊阅读"
          description="阅读 The Economist、BBC、Nature 等外刊，并记录精读时间。"
          goalLabel="今日阅读进度"
          goalKey="readingDailyArticles"
          goalValue={readingGoal}
          onGoalChange={updateGoal}
          form={readingForm}
          setForm={setReadingForm}
          materialLabel="文章标题 / 来源"
          materialPlaceholder="例如：The Economist · Science & technology"
          sessions={scopedSessions.filter((session) => session.type === "外刊阅读")}
          dailySessions={dailyReadingSessions}
          onAdd={(event) => {
            event.preventDefault();
            addSession("外刊阅读", readingForm, setReadingForm);
          }}
          onRemove={removeSession}
        />
      </div>

      <div className="two-column-grid">
        <section className="panel">
          <SectionTitle title="本周英语节奏" description="口语与外刊阅读合计分钟数。" />
          <WeekBars bars={bars} color="blue" />
        </section>
        <section className="panel english-summary-panel">
          <SectionTitle
            title="今日完成"
            description="口语 15 分钟，外刊精读 1 篇，两项分别完成。"
            action={
              <button
                className="text-button"
                type="button"
                onClick={() =>
                  document.getElementById("speaking-practice")?.scrollIntoView({
                    behavior: "smooth",
                  })
                }
              >
                继续训练 <ArrowRight size={15} />
              </button>
            }
          />
          <div className="english-breakdown">
            <div>
              <span><Mic2 size={16} /> 口语练习</span>
              <strong>{dailySpeakingMinutes} / {speakingGoal} 分钟</strong>
              <div className="linear-progress">
                <span
                  style={{
                    width: `${Math.min(100, Math.round((dailySpeakingMinutes / speakingGoal) * 100))}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <span><Globe2 size={16} /> 外刊阅读</span>
              <strong>{dailyReadingArticles} / {readingGoal} 篇</strong>
              <div className="linear-progress">
                <span
                  className="blue"
                  style={{
                    width: `${Math.min(100, Math.round((dailyReadingArticles / readingGoal) * 100))}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
