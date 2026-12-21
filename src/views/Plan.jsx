import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Dumbbell,
  Languages,
  RefreshCw,
  Sparkles,
  Target,
} from "lucide-react";
import { Modal, PageHeader, Pill, SectionTitle } from "../components/ui";
import { createId } from "../lib/data";
import { addDays, fromISODate, startOfNextWeek, toISODate } from "../lib/date";
import { buildLocalPlan, calculateMetrics } from "../lib/planner";
import { getTrackedWorkItems } from "../lib/workItems";

const dayOffsets = {
  周一: 0,
  周二: 1,
  周三: 2,
  周四: 3,
  周五: 4,
  周六: 5,
  周日: 6,
};

function inferCategory(task) {
  if (/竞赛|蓝桥杯|备赛/.test(task)) return "竞赛";
  if (/英语|雅思|四级|六级|听力|阅读|口语|词汇/.test(task)) return "英语";
  if (/运动|跑|力量|拉伸|步行|骑行|游泳|上肢|腿日|臀推|腿举/.test(task)) return "运动";
  if (/复盘|总结/.test(task)) return "复盘";
  return "研究";
}

export default function Plan({ data, setData }) {
  const localPlan = useMemo(() => buildLocalPlan(data), [data]);
  const plan = data.plan || localPlan;
  const metrics = calculateMetrics(data);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const planWeekStart = plan.weekOf || localPlan.weekOf;
  const planRows = plan.week.flatMap((day, dayIndex) =>
    day.tasks.map((title, taskIndex) => ({
      key: `${day.day}-${taskIndex}-${title}`,
      day: day.day,
      dayIndex,
      taskIndex,
      title,
      date: toISODate(addDays(fromISODate(planWeekStart), dayOffsets[day.day] ?? dayIndex)),
    })),
  );
  const importedKeys = new Set(plan.importedTaskKeys || []);
  const availableRows = planRows.filter(
    (row) =>
      !importedKeys.has(row.key) &&
      !data.tasks.some(
        (task) => task.date === row.date && task.title.trim() === row.title.trim(),
      ),
  );
  const [selectedImportKeys, setSelectedImportKeys] = useState([]);

  useEffect(() => {
    setSelectedImportKeys(availableRows.map((row) => row.key));
  }, [plan.generatedAt, planWeekStart, plan.week]);

  async function generatePlan() {
    setGenerating(true);
    setMessage("");
    const fallback = buildLocalPlan(data);
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activeExam: data.exams.planningEnabled ? data.exams.active : null,
          examPlanningEnabled: data.exams.planningEnabled,
          metrics,
          unfinishedTasks: getTrackedWorkItems(data)
            .filter((task) => !task.done)
            .slice(0, 8)
            .map((task) => ({ title: task.title, category: task.category })),
          competitions: (data.competitions || [])
            .filter((competition) => competition.status !== "已结束")
            .slice(0, 5)
            .map((competition) => ({
              name: competition.name,
              shortName: competition.shortName,
              status: competition.status,
              competitionDate: competition.competitionDate,
              target: competition.target,
              plan: competition.plan
                ? {
                    title: competition.plan.title,
                    startDate: competition.plan.startDate,
                    endDate: competition.plan.endDate,
                    weeks: competition.plan.weeks?.map(({ dates, title, output }) => ({
                      dates,
                      title,
                      output,
                    })),
                  }
                : null,
            })),
          recentReviews: data.reviews.slice(0, 5),
          interests: data.feed.interests,
          weeklyGoals: {
            speakingMinutesPerDay: Number(data.english.speakingDailyMinutes || 15),
            foreignArticlesPerDay: Number(data.english.readingDailyArticles || 1),
            vocabWords: data.exams.vocabWeeklyGoal,
            workouts: data.workouts.weeklyGoal,
          },
        }),
      });
      const result = await response.json();
      if (result.plan) {
        setData((current) => ({
          ...current,
          plan: {
            ...result.plan,
            source: "deepseek",
            model: result.model,
            generatedAt: new Date().toISOString(),
            weekOf: fallback.weekOf,
            metrics,
          },
        }));
        setMessage(`已使用 ${result.model || "DeepSeek"} 生成计划。`);
      } else {
        setData((current) => ({
          ...current,
          plan: { ...fallback, generatedAt: new Date().toISOString() },
        }));
        setMessage(result.message || "当前使用本地规则生成计划。");
      }
    } catch (error) {
      setData((current) => ({
        ...current,
        plan: { ...fallback, generatedAt: new Date().toISOString() },
      }));
      setMessage(`模型接口不可用，已生成本地计划：${error.message}`);
    } finally {
      setGenerating(false);
    }
  }

  function importPlanToTasks() {
    const selected = new Set(selectedImportKeys);
    const rows = availableRows.filter((row) => selected.has(row.key));
    if (!rows.length) return;
    const imported = [];
    rows.forEach((row) => {
      imported.push({
        id: createId("planned-task"),
        title: row.title,
        category: inferCategory(row.title),
        time: row.taskIndex === 0 ? "09:00" : row.taskIndex === 1 ? "14:00" : "19:30",
        estimate: row.taskIndex === 0 ? 45 : 30,
        priority: row.taskIndex === 0 ? "high" : "medium",
        date: row.date,
        done: false,
        createdAt: Date.now(),
        fromPlan: true,
      });
    });
    const nextImportedKeys = [...new Set([...(plan.importedTaskKeys || []), ...rows.map((row) => row.key)])];
    const allImported = planRows.every(
      (row) =>
        nextImportedKeys.includes(row.key) ||
        data.tasks.some(
          (task) => task.date === row.date && task.title.trim() === row.title.trim(),
        ),
    );
    setData((current) => ({
      ...current,
      tasks: [...imported, ...current.tasks],
      plan: {
        ...plan,
        importedTaskKeys: nextImportedKeys,
        importedAt: allImported ? new Date().toISOString() : null,
      },
    }));
    setImportOpen(false);
    setMessage(`已把 ${imported.length} 项所选任务加入 ${planWeekStart} 起始的计划周。`);
  }

  const dateLabels = plan.week.map((day) => {
    const offset = dayOffsets[day.day] ?? 0;
    const date = addDays(fromISODate(planWeekStart), offset);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  });

  return (
    <div className="view">
      <PageHeader
        eyebrow="NEXT WEEK PLANNER"
        title="计划生成"
        description="综合本周任务、每日英语、运动和复盘数据，生成克制且可执行的下一周安排。"
        actions={
          <button
            className="button button-primary"
            type="button"
            onClick={generatePlan}
            disabled={generating}
          >
            {generating ? <RefreshCw className="spin" size={17} /> : <Sparkles size={17} />}
            {generating ? "正在规划" : "重新生成计划"}
          </button>
        }
      />

      {message ? <div className="inline-message plan-message">{message}</div> : null}

      <section className="plan-hero">
        <div className="plan-summary-main">
          <div className="plan-source-line">
            <Pill tone={plan.source === "deepseek" ? "teal" : "neutral"}>
              {plan.source === "deepseek" ? plan.model || "DeepSeek" : "本地智能规则"}
            </Pill>
            <span>起始于 {plan.weekOf}</span>
          </div>
          <h2>下周主线</h2>
          <p>{plan.summary}</p>
          <div className="plan-focus-grid">
            {plan.focus.map((focus, index) => (
              <div key={focus}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>{focus}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="plan-metrics">
          <div>
            <CheckCircle2 size={18} />
            <span>任务完成率</span>
            <strong>{metrics.taskRate}%</strong>
          </div>
          <div>
            <Languages size={18} />
            <span>英语学习</span>
            <strong>{metrics.englishMinutes} 分钟</strong>
          </div>
          <div>
            <Dumbbell size={18} />
            <span>运动</span>
            <strong>{metrics.workoutSessions} 次</strong>
          </div>
          <div>
            <Target size={18} />
            <span>{metrics.examPlanningEnabled ? "考试弱项" : "考试规划"}</span>
            <strong>{metrics.examPlanningEnabled ? metrics.weakestSection : "二月后启用"}</strong>
          </div>
        </div>
      </section>

      <section className="panel schedule-panel">
        <SectionTitle
          title="一周安排"
          description="按固定日期查看任务，并选择要加入每日待办的项目。"
          action={
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setSelectedImportKeys(availableRows.map((row) => row.key));
                setImportOpen(true);
              }}
              disabled={!availableRows.length}
            >
              <CalendarPlus size={17} />
              {availableRows.length ? `选择任务加入待办（${availableRows.length}）` : "计划任务已加入待办"}
            </button>
          }
        />
        <div className="week-plan-grid">
          {plan.week.map((day, index) => (
            <article className={`plan-day ${["周六", "周日"].includes(day.day) ? "weekend" : ""}`} key={day.day}>
              <div className="plan-day-head">
                <div>
                  <span>{dateLabels[index]}</span>
                  <h3>{day.day}</h3>
                </div>
                <Pill tone={index > 4 ? "orange" : "teal"}>{day.theme}</Pill>
              </div>
              <div className="plan-day-tasks">
                {day.tasks.map((task) => (
                  <div key={task}>
                    <span />
                    <p>{task}</p>
                  </div>
                ))}
              </div>
              <div className="plan-day-time">
                <Clock3 size={14} />
                <span>{index > 4 ? "约 2.5 小时" : "约 2 小时"}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="two-column-grid plan-bottom">
        <section className="panel checkpoint-panel">
          <SectionTitle title="本周检查点" description="到这些节点时，用数据判断是否需要调整。" />
          <div className="checkpoint-list">
            {plan.checkpoints.map((checkpoint, index) => (
              <div key={checkpoint}>
                <span>{index + 1}</span>
                <p>{checkpoint}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="panel risk-panel">
          <SectionTitle title="风险提醒" description="提前写下可能失败的原因。 " />
          <div className="risk-list">
            {plan.risks.map((risk) => (
              <div key={risk}>
                <AlertTriangle size={17} />
                <p>{risk}</p>
              </div>
            ))}
          </div>
          <button className="text-button" type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            重新检查本周数据 <ArrowRight size={15} />
          </button>
        </section>
      </div>

      <Modal
        open={importOpen}
        title="选择要加入的计划任务"
        description={`任务日期固定为 ${planWeekStart} 起始的这一周；已在相同日期存在的同名任务会跳过。`}
        onClose={() => setImportOpen(false)}
        footer={
          <>
            <button className="button button-secondary" type="button" onClick={() => setImportOpen(false)}>
              取消
            </button>
            <button
              className="button button-primary"
              type="button"
              onClick={importPlanToTasks}
              disabled={!selectedImportKeys.length}
            >
              <CalendarPlus size={16} /> 加入所选任务（{selectedImportKeys.length}）
            </button>
          </>
        }
      >
        <div className="plan-import-list">
          {availableRows.map((row) => (
            <label className="plan-import-row" key={row.key}>
              <input
                type="checkbox"
                checked={selectedImportKeys.includes(row.key)}
                onChange={(event) =>
                  setSelectedImportKeys((current) =>
                    event.target.checked
                      ? [...current, row.key]
                      : current.filter((key) => key !== row.key),
                  )
                }
              />
              <span>
                <strong>{row.title}</strong>
                <small>{row.date} · {row.day}</small>
              </span>
            </label>
          ))}
        </div>
      </Modal>
    </div>
  );
}
