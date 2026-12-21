import { useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  Filter,
  Plus,
  Trash2,
} from "lucide-react";
import { EmptyState, PageHeader, Pill, SectionTitle, StatBlock } from "../components/ui";
import { createId } from "../lib/data";
import {
  activeDayLabel,
  formatShortDate,
  getActiveDate,
  getWorkbenchStart,
  isWithinWeekOf,
} from "../lib/date";
import { getTrackedWorkItems } from "../lib/workItems";

const categories = ["研究", "英语", "竞赛", "运动", "复盘", "生活"];
const priorities = [
  { value: "high", label: "高优先级" },
  { value: "medium", label: "中优先级" },
  { value: "low", label: "低优先级" },
];
const toneByCategory = {
  研究: "teal",
  英语: "blue",
  竞赛: "orange",
  阅读: "teal",
  博客: "blue",
  运动: "orange",
  复盘: "violet",
  生活: "neutral",
};

export default function Tasks({ data, setData }) {
  const activeDate = getActiveDate(data.workspace);
  const startDate = getWorkbenchStart(data.workspace);
  const dayLabel = activeDayLabel(data.workspace);
  const [filter, setFilter] = useState("today");
  const [form, setForm] = useState({
    title: "",
    category: "研究",
    time: "09:00",
    estimate: 30,
    priority: "medium",
    date: activeDate,
  });

  const allWorkItems = getTrackedWorkItems(data);
  const scopedTasks = allWorkItems.filter((task) => task.date >= startDate);
  const weekTasks = scopedTasks.filter((task) => isWithinWeekOf(task.date, activeDate));
  const completedWeek = weekTasks.filter((task) => task.done).length;
  const overdue = scopedTasks.filter((task) => task.date < activeDate && !task.done).length;

  const filteredTasks = useMemo(() => {
    let tasks = [...scopedTasks];
    if (filter === "today") tasks = tasks.filter((task) => task.date === activeDate);
    if (filter === "week") tasks = tasks.filter((task) => isWithinWeekOf(task.date, activeDate));
    if (filter === "done") tasks = tasks.filter((task) => task.done);
    if (filter === "open") tasks = tasks.filter((task) => !task.done);
    return tasks.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      if (a.done !== b.done) return Number(a.done) - Number(b.done);
      const priority = { high: 0, medium: 1, low: 2 };
      return priority[a.priority] - priority[b.priority] || a.time.localeCompare(b.time);
    });
  }, [data.tasks, data.readingBlog?.plans, startDate, filter, activeDate]);

  const groupedTasks = useMemo(() => {
    const groups = new Map();
    filteredTasks.forEach((task) => {
      if (!groups.has(task.date)) groups.set(task.date, []);
      groups.get(task.date).push(task);
    });
    return [...groups.entries()];
  }, [filteredTasks]);

  function addTask(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return;
    const task = {
      ...form,
      id: createId("task"),
      title,
      estimate: Number(form.estimate),
      done: false,
      createdAt: Date.now(),
    };
    setData((current) => ({ ...current, tasks: [task, ...current.tasks] }));
    setForm((current) => ({ ...current, title: "", estimate: 30 }));
  }

  function toggleTask(id) {
    setData((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === id ? { ...task, done: !task.done, completedAt: Date.now() } : task,
      ),
      readingBlog: {
        ...current.readingBlog,
        plans: (current.readingBlog?.plans || []).map((plan) =>
          `reading:${plan.id}` === id ? { ...plan, done: !plan.done } : plan,
        ),
      },
    }));
  }

  function removeTask(id) {
    setData((current) => ({
      ...current,
      tasks: current.tasks.filter((task) => task.id !== id),
      readingBlog: {
        ...current.readingBlog,
        plans: (current.readingBlog?.plans || []).filter(
          (plan) => `reading:${plan.id}` !== id,
        ),
      },
    }));
  }

  return (
    <div className="view">
      <PageHeader
        eyebrow="TODAY & WEEK"
        title="每日待办"
        description="优先安排真正推动目标的动作。任务越清楚，计划生成越准确。"
      />

      <section className="stat-strip">
        <StatBlock
          label={`${dayLabel}任务`}
          value={`${scopedTasks.filter((task) => task.date === activeDate).length} 项`}
          hint={`${scopedTasks.filter((task) => task.date === activeDate && task.done).length} 项已完成`}
          icon={CalendarDays}
          accent="teal"
        />
        <StatBlock
          label="本周完成率"
          value={`${weekTasks.length ? Math.round((completedWeek / weekTasks.length) * 100) : 0}%`}
          hint={`${completedWeek}/${weekTasks.length} 项`}
          icon={CheckCircle2}
          accent="blue"
        />
        <StatBlock
          label="待处理"
          value={`${scopedTasks.filter((task) => !task.done).length} 项`}
          hint={overdue ? `含 ${overdue} 项过期任务` : "没有过期任务"}
          icon={Clock3}
          accent="orange"
        />
      </section>

      <div className="tasks-layout">
        <section className="panel task-form-panel">
          <SectionTitle
            title="新增任务"
            description={`默认加入${dayLabel}，可切换到其他日期。`}
          />
          <form className="task-form" onSubmit={addTask}>
            <label className="field field-wide">
              <span className="field-label">任务内容</span>
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="例如：完成研究方法部分初稿"
                autoFocus
              />
            </label>
            <label className="field">
              <span className="field-label">日期</span>
              <input
                type="date"
                value={form.date}
                onChange={(event) => setForm({ ...form, date: event.target.value })}
              />
            </label>
            <label className="field">
              <span className="field-label">时间</span>
              <input
                type="time"
                value={form.time}
                onChange={(event) => setForm({ ...form, time: event.target.value })}
              />
            </label>
            <label className="field">
              <span className="field-label">预计分钟</span>
              <input
                type="number"
                min="5"
                step="5"
                value={form.estimate}
                onChange={(event) => setForm({ ...form, estimate: event.target.value })}
              />
            </label>
            <label className="field">
              <span className="field-label">分类</span>
              <select
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">优先级</span>
              <select
                value={form.priority}
                onChange={(event) => setForm({ ...form, priority: event.target.value })}
              >
                {priorities.map((priority) => (
                  <option value={priority.value} key={priority.value}>
                    {priority.label}
                  </option>
                ))}
              </select>
            </label>
            <button className="button button-primary task-submit" type="submit">
              <Plus size={17} /> 添加任务
            </button>
          </form>
        </section>

        <section className="panel task-list-panel">
          <SectionTitle
            title="任务清单"
            description={`${filteredTasks.length} 项任务`}
            action={
              <div className="segmented-control compact">
                {[
                  ["today", dayLabel],
                  ["week", "本周"],
                  ["open", "待办"],
                  ["done", "完成"],
                  ["all", "全部"],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    className={filter === value ? "active" : ""}
                    onClick={() => setFilter(value)}
                    key={value}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
          />

          {groupedTasks.length ? (
            <div className="task-groups">
              {groupedTasks.map(([date, tasks]) => (
                <div className="task-group" key={date}>
                  <div className="task-group-heading">
                    <span>{date === activeDate ? dayLabel : formatShortDate(date)}</span>
                    <small>{tasks.filter((task) => task.done).length}/{tasks.length}</small>
                  </div>
                  {tasks.map((task) => (
                    <div className={`task-row ${task.done ? "is-done" : ""}`} key={task.id}>
                      <button
                        className={`check-button ${task.done ? "checked" : ""}`}
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        aria-label={task.done ? "标记为未完成" : "标记为完成"}
                      >
                        {task.done ? <Check size={14} /> : <Circle size={14} />}
                      </button>
                      <div className="task-row-main">
                        <div className="task-row-title">{task.title}</div>
                        <div className="task-row-meta">
                          <span>
                            <Clock3 size={13} /> {task.time}
                          </span>
                          <span>{task.estimate} 分钟</span>
                          <Pill tone={toneByCategory[task.category] || "neutral"}>
                            {task.category}
                          </Pill>
                          {task.priority === "high" ? <Pill tone="danger">重点</Pill> : null}
                        </div>
                      </div>
                      <button
                        className="icon-button subtle"
                        type="button"
                        onClick={() => removeTask(task.id)}
                        aria-label="删除任务"
                        title="删除任务"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Filter}
              title="当前筛选下没有任务"
              description="切换筛选条件，或在上方新增一项任务。"
            />
          )}
        </section>
      </div>
    </div>
  );
}
