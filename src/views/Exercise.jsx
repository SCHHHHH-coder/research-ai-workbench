import { useMemo, useState } from "react";
import {
  Activity,
  Bike,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  ListChecks,
  Plus,
  StretchHorizontal,
  Timer,
  Trash2,
  Waves,
} from "lucide-react";
import { EmptyState, PageHeader, Pill, ProgressRing, SectionTitle, StatBlock, WeekBars } from "../components/ui";
import { createId } from "../lib/data";
import {
  activeDateObject,
  formatShortDate,
  getActiveDate,
  getWorkbenchStart,
  isWithinWeekOf,
  toISODate,
} from "../lib/date";
import { getWeekBarsFromSessions } from "../lib/planner";
import {
  TRAINING_PLAN,
  TRAINING_PRINCIPLES,
  getTrainingPlanDay,
} from "../lib/trainingPlan";

const workoutTypes = ["力量", "游泳", "跑步", "快走", "骑行", "拉伸", "恢复", "其他"];
const intensityTone = {
  低: "teal",
  中等: "blue",
  较高: "orange",
  高: "danger",
};

function workoutIcon(type) {
  if (type === "跑步" || type === "快走") return Footprints;
  if (type === "骑行") return Bike;
  if (type === "拉伸") return StretchHorizontal;
  return Dumbbell;
}

export default function Exercise({ data, setData }) {
  const activeDate = getActiveDate(data.workspace);
  const startDate = getWorkbenchStart(data.workspace);
  const currentPlanDay = getTrainingPlanDay(activeDate);
  const [selectedPlanKey, setSelectedPlanKey] = useState(currentPlanDay.key);
  const selectedPlanDay =
    TRAINING_PLAN.find((day) => day.key === selectedPlanKey) || currentPlanDay;
  const [form, setForm] = useState({
    date: activeDate,
    type: "力量",
    duration: 40,
    intensity: "中等",
    note: "",
  });
  const scopedSessions = useMemo(
    () =>
      data.workouts.sessions.filter(
        (session) => session.date >= startDate,
      ),
    [data.workouts.sessions, startDate],
  );
  const weekSessions = useMemo(
    () => scopedSessions.filter((session) => isWithinWeekOf(session.date, activeDate)),
    [scopedSessions, activeDate],
  );
  const weekMinutes = weekSessions.reduce((sum, session) => sum + Number(session.duration), 0);
  const sessionRate = Math.min(
    100,
    Math.round((weekSessions.length / data.workouts.weeklyGoal) * 100),
  );
  const minuteRate = Math.min(
    100,
    Math.round((weekMinutes / data.workouts.minuteGoal) * 100),
  );
  const bars = getWeekBarsFromSessions(
    weekSessions,
    "duration",
    activeDateObject(data.workspace),
  );
  const sortedSessions = [...scopedSessions].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const longestStreak = useMemo(() => {
    const days = [...new Set(weekSessions.map((session) => session.date))].sort();
    let best = 0;
    let current = 0;
    let previous = null;
    days.forEach((day) => {
      if (!previous) current = 1;
      else {
        const expected = new Date(`${previous}T00:00:00`);
        expected.setDate(expected.getDate() + 1);
        current = toISODate(expected) === day ? current + 1 : 1;
      }
      best = Math.max(best, current);
      previous = day;
    });
    return best;
  }, [weekSessions]);

  function addSession(event) {
    event.preventDefault();
    const session = {
      ...form,
      id: createId("workout"),
      duration: Number(form.duration),
      note: form.note.trim(),
    };
    setData((current) => ({
      ...current,
      workouts: {
        ...current.workouts,
        sessions: [session, ...current.workouts.sessions],
      },
    }));
    setForm((current) => ({ ...current, note: "" }));
  }

  function removeSession(id) {
    setData((current) => ({
      ...current,
      workouts: {
        ...current.workouts,
        sessions: current.workouts.sessions.filter((session) => session.id !== id),
      },
    }));
  }

  function updateGoal(key, value) {
    setData((current) => ({
      ...current,
      workouts: { ...current.workouts, [key]: Math.max(0, Number(value)) },
    }));
  }

  function recordFromPlan(day) {
    setForm((current) => ({
      ...current,
      date: activeDate,
      type: day.type,
      duration: Math.max(day.duration, 10),
      intensity: day.intensity,
      note: `${day.title}：${day.subtitle}${day.cardio ? `；${day.cardio}` : ""}`,
    }));
    document.getElementById("workout-entry")?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }

  return (
    <div className="view">
      <PageHeader
        eyebrow="MOVE & RECOVER"
        title="运动"
        description="目标不是追求一次高强度，而是让运动稳定地进入每周节奏。"
      />

      <section className="stat-strip">
        <StatBlock
          label="本周运动"
          value={`${weekSessions.length} 次`}
          hint={`目标 ${data.workouts.weeklyGoal} 次`}
          icon={Activity}
          accent="orange"
        />
        <StatBlock
          label="累计时长"
          value={`${weekMinutes} 分钟`}
          hint={`目标 ${data.workouts.minuteGoal} 分钟`}
          icon={Timer}
          accent="teal"
        />
        <StatBlock
          label="本周频率"
          value={`${sessionRate}%`}
          hint="按目标次数计算"
          icon={Flame}
          accent="danger"
        />
        <StatBlock
          label="连续天数"
          value={`${longestStreak} 天`}
          hint="保留恢复日，避免过度训练"
          icon={Dumbbell}
          accent="blue"
        />
      </section>

      <section className="panel today-training-panel">
        <div className="today-training-head">
          <div className="today-training-title">
            <span className="training-calendar-icon">
              <CalendarDays size={19} />
            </span>
            <div>
              <div className="eyebrow">TODAY TRAINING</div>
              <h2>{currentPlanDay.title}</h2>
              <p>{currentPlanDay.subtitle}</p>
            </div>
          </div>
          <div className="today-training-meta">
            <Pill tone={currentPlanDay.type === "恢复" ? "teal" : "orange"}>
              {currentPlanDay.type}
            </Pill>
            {currentPlanDay.duration ? (
              <span><Timer size={14} /> 约 {currentPlanDay.duration} 分钟</span>
            ) : null}
            <span><Activity size={14} /> {currentPlanDay.intensity}强度</span>
          </div>
        </div>
        <div className="today-training-body">
          <div className="today-exercise-list">
            {currentPlanDay.exercises.map((exercise) => (
              <div key={exercise.name}>
                <CheckCircle2 size={15} />
                <span>{exercise.name}</span>
                <strong>{exercise.sets} · {exercise.reps}</strong>
              </div>
            ))}
          </div>
          <aside className="today-training-aside">
            <div>
              <span>有氧安排</span>
              <strong>{currentPlanDay.cardio}</strong>
            </div>
            <button
              className="button button-primary"
              type="button"
              onClick={() => recordFromPlan(currentPlanDay)}
            >
              <Plus size={17} /> 按模板记录
            </button>
          </aside>
        </div>
      </section>

      <div className="two-column-grid exercise-top">
        <section className="panel movement-goal-panel">
          <SectionTitle title="本周运动目标" description="根据课程和研究任务随时调整。" />
          <div className="goal-duo">
            <ProgressRing value={sessionRate} size={104} stroke={9} color="var(--orange)">
              <strong>{weekSessions.length}</strong>
              <span>次</span>
            </ProgressRing>
            <div className="goal-copy">
              <strong>每周次数</strong>
              <p>目标 {data.workouts.weeklyGoal} 次</p>
              <input
                className="inline-number"
                type="number"
                min="1"
                value={data.workouts.weeklyGoal}
                onChange={(event) => updateGoal("weeklyGoal", event.target.value)}
                aria-label="每周运动次数"
              />
            </div>
            <ProgressRing value={minuteRate} size={104} stroke={9} color="var(--teal)">
              <strong>{minuteRate}%</strong>
              <span>时长</span>
            </ProgressRing>
            <div className="goal-copy">
              <strong>每周分钟</strong>
              <p>{weekMinutes} / {data.workouts.minuteGoal} 分钟</p>
              <input
                className="inline-number"
                type="number"
                min="30"
                step="30"
                value={data.workouts.minuteGoal}
                onChange={(event) => updateGoal("minuteGoal", event.target.value)}
                aria-label="每周运动分钟"
              />
            </div>
          </div>
          <div className="movement-note">
            <Flame size={18} />
            <p>
              建议保留至少一天完全恢复。若连续两天高强度训练，第三天改为步行或拉伸。
            </p>
          </div>
        </section>

        <section className="panel" id="workout-entry">
          <SectionTitle title="记录运动" description="时长、类型和强度会进入周计划判断。" />
          <form className="compact-form" onSubmit={addSession}>
            <div className="form-grid four">
              <label className="field">
                <span className="field-label">日期</span>
                <input
                  type="date"
                  value={form.date}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                />
              </label>
              <label className="field">
                <span className="field-label">类型</span>
                <select
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value })}
                >
                  {workoutTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">分钟</span>
                <input
                  type="number"
                  min="1"
                  value={form.duration}
                  onChange={(event) => setForm({ ...form, duration: event.target.value })}
                />
              </label>
              <label className="field">
                <span className="field-label">强度</span>
                <select
                  value={form.intensity}
                  onChange={(event) => setForm({ ...form, intensity: event.target.value })}
                >
                  {Object.keys(intensityTone).map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              <span className="field-label">备注</span>
              <input
                value={form.note}
                onChange={(event) => setForm({ ...form, note: event.target.value })}
                placeholder="例如：5 公里轻松跑，平均心率 145"
              />
            </label>
            <button className="button button-primary" type="submit">
              <Plus size={17} /> 保存运动
            </button>
          </form>
        </section>
      </div>

      <section className="panel training-template-panel" id="training-template">
        <SectionTitle
          title="我的训练模板"
          description="减脂塑形最终版：3 个上肢日 + 1 个腿日，周二固定游泳课。"
          action={<Pill tone="orange">固定模板</Pill>}
        />
        <div className="training-day-tabs" role="tablist" aria-label="一周训练安排">
          {TRAINING_PLAN.map((day) => (
            <button
              type="button"
              role="tab"
              aria-selected={selectedPlanDay.key === day.key}
              className={selectedPlanDay.key === day.key ? "active" : ""}
              onClick={() => setSelectedPlanKey(day.key)}
              key={day.key}
            >
              <span>{day.day}</span>
              <strong>{day.title}</strong>
              <i className={day.type === "恢复" ? "rest" : ""} />
            </button>
          ))}
        </div>

        <div className="training-template-detail">
          <div className="training-detail-head">
            <div className="training-detail-mark">
              {selectedPlanDay.type === "游泳" ? (
                <Waves size={22} />
              ) : selectedPlanDay.type === "恢复" ? (
                <Flame size={22} />
              ) : (
                <Dumbbell size={22} />
              )}
            </div>
            <div>
              <span className="eyebrow">{selectedPlanDay.day} · {selectedPlanDay.type}</span>
              <h3>{selectedPlanDay.title}</h3>
              <p>{selectedPlanDay.subtitle}</p>
            </div>
            <div className="training-detail-actions">
              <Pill tone={selectedPlanDay.type === "恢复" ? "teal" : "orange"}>
                {selectedPlanDay.duration ? `${selectedPlanDay.duration} 分钟` : "恢复日"}
              </Pill>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => recordFromPlan(selectedPlanDay)}
              >
                记录本次 <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="training-exercise-grid">
            {selectedPlanDay.exercises.map((exercise, index) => (
              <div className="training-exercise-row" key={exercise.name}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{exercise.name}</strong>
                <em>{exercise.sets}</em>
                <em>{exercise.reps}</em>
              </div>
            ))}
          </div>
          <div className="training-cardio-row">
            <ListChecks size={17} />
            <span>有氧与恢复</span>
            <strong>{selectedPlanDay.cardio}</strong>
          </div>
        </div>

        <div className="training-principles">
          {TRAINING_PRINCIPLES.map((principle) => (
            <span key={principle}>{principle}</span>
          ))}
        </div>
      </section>

      <section className="panel">
        <SectionTitle title="本周节奏" description="以分钟记录每天的运动量。" />
        <WeekBars bars={bars} color="orange" />
      </section>

      <section className="panel">
        <SectionTitle
          title="最近运动"
          description="保持多样性，同时给身体足够恢复。"
          action={<Pill tone="orange">{scopedSessions.length} 次记录</Pill>}
        />
        {sortedSessions.length ? (
          <div className="workout-list">
            {sortedSessions.slice(0, 12).map((session) => {
              const Icon = workoutIcon(session.type);
              return (
                <div className="workout-row" key={session.id}>
                  <div className="workout-icon">
                    <Icon size={18} />
                  </div>
                  <div className="workout-main">
                    <strong>{session.type}</strong>
                    <span>{formatShortDate(session.date)}</span>
                  </div>
                  <Pill tone={intensityTone[session.intensity] || "neutral"}>
                    {session.intensity}强度
                  </Pill>
                  <div className="workout-duration">{session.duration} 分钟</div>
                  <div className="workout-note">{session.note || "未填写备注"}</div>
                  <button
                    className="icon-button subtle"
                    type="button"
                    onClick={() => removeSession(session.id)}
                    aria-label="删除运动记录"
                    title="删除运动记录"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={Dumbbell} title="还没有运动记录" description="从一次 20 分钟的轻量训练开始。" />
        )}
      </section>
    </div>
  );
}
