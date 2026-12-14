import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  ExternalLink,
  Plus,
  Rss,
  Trash2,
} from "lucide-react";
import {
  EmptyState,
  PageHeader,
  Pill,
  ProgressRing,
  SectionTitle,
  StatBlock,
} from "../components/ui";
import { getActiveDate } from "../lib/date";

const tabMeta = {
  reading: {
    label: "阅读",
    eyebrow: "BOOKS & READING",
    title: "推荐读物",
    description: "优先选择能服务学习、科研、数据分析和长期写作的书。",
    icon: BookOpen,
    color: "teal",
  },
  blog: {
    label: "博客",
    eyebrow: "BLOGS & ESSAYS",
    title: "博客推荐",
    description: "关注稳定的长期写作者和研究团队，少追热点，多做主题阅读。",
    icon: Rss,
    color: "blue",
  },
};

export default function ReadingBlog({ data, setData }) {
  const activeDate = getActiveDate(data.workspace);
  const [tab, setTab] = useState("reading");
  const [form, setForm] = useState({ title: "", url: "", note: "" });
  const [addedId, setAddedId] = useState("");
  const current = tabMeta[tab];
  const CurrentIcon = current.icon;

  const suggestions = data.readingBlog?.suggestions?.[tab] || [];
  const plans = data.readingBlog?.plans || [];
  const todayPlans = plans.filter((plan) => plan.date === activeDate);
  const currentPlans = todayPlans.filter((plan) => plan.type === tab);
  const completedToday = todayPlans.filter((plan) => plan.done).length;
  const readingPlans = todayPlans.filter((plan) => plan.type === "reading");
  const blogPlans = todayPlans.filter((plan) => plan.type === "blog");
  const currentProgress = currentPlans.length
    ? Math.round(
        (currentPlans.filter((plan) => plan.done).length / currentPlans.length) * 100,
      )
    : 0;

  const sortedSuggestions = useMemo(() => suggestions, [suggestions]);

  function addPlan(type, item) {
    const exists = plans.some(
      (plan) =>
        plan.date === activeDate &&
        plan.type === type &&
        plan.title.trim().toLowerCase() === item.title.trim().toLowerCase(),
    );
    if (exists) {
      setAddedId(item.suggestionId || item.title);
      window.setTimeout(() => setAddedId(""), 1200);
      return;
    }
    const next = {
      id: `reading-plan-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      date: activeDate,
      type,
      title: item.title,
      url: item.url || "",
      note: item.note || item.source || "",
      suggestionId: item.suggestionId || "",
      done: false,
      createdAt: Date.now(),
    };
    setData((state) => ({
      ...state,
      readingBlog: {
        ...state.readingBlog,
        plans: [next, ...(state.readingBlog?.plans || [])],
      },
    }));
    setAddedId(item.suggestionId || item.title);
    window.setTimeout(() => setAddedId(""), 1200);
  }

  function addFromForm(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return;
    addPlan(tab, {
      title,
      url: form.url.trim(),
      note: form.note.trim(),
    });
    setForm({ title: "", url: "", note: "" });
  }

  function togglePlan(id) {
    setData((state) => ({
      ...state,
      readingBlog: {
        ...state.readingBlog,
        plans: (state.readingBlog?.plans || []).map((plan) =>
          plan.id === id ? { ...plan, done: !plan.done } : plan,
        ),
      },
    }));
  }

  function removePlan(id) {
    setData((state) => ({
      ...state,
      readingBlog: {
        ...state.readingBlog,
        plans: (state.readingBlog?.plans || []).filter((plan) => plan.id !== id),
      },
    }));
  }

  return (
    <div className="view">
      <PageHeader
        eyebrow="READING & WRITING INPUT"
        title="阅读与博客"
        description="把推荐输入变成今天可执行的阅读计划：阅读负责系统深入，博客负责持续跟踪。"
        actions={
          <div className="segmented-control reading-blog-tabs">
            {Object.entries(tabMeta).map(([key, item]) => {
              const Icon = item.icon;
              return (
                <button
                  type="button"
                  className={tab === key ? "active" : ""}
                  onClick={() => setTab(key)}
                  key={key}
                >
                  <Icon size={15} /> {item.label}
                </button>
              );
            })}
          </div>
        }
      />

      <section className="stat-strip">
        <StatBlock
          label="今日阅读"
          value={`${readingPlans.length} 项`}
          hint={`${readingPlans.filter((plan) => plan.done).length} 项已完成`}
          icon={BookOpen}
          accent="teal"
        />
        <StatBlock
          label="今日博客"
          value={`${blogPlans.length} 项`}
          hint={`${blogPlans.filter((plan) => plan.done).length} 项已完成`}
          icon={Rss}
          accent="blue"
        />
        <StatBlock
          label="今日完成"
          value={`${completedToday}/${todayPlans.length || 0}`}
          hint="阅读和博客合计"
          icon={CheckCircle2}
          accent="violet"
        />
        <StatBlock
          label="推荐内容"
          value={`${suggestions.length} 项`}
          hint={tab === "reading" ? "精选读物与学习参考" : "长期关注的博客与文章源"}
          icon={CurrentIcon}
          accent="orange"
        />
      </section>

      <div className="reading-blog-layout">
        <section className="panel reading-suggestion-panel">
          <SectionTitle
            title={current.title}
            description={current.description}
            action={<Pill tone={current.color}>{suggestions.length} 项</Pill>}
          />
          <div className="reading-suggestion-grid">
            {sortedSuggestions.map((item) => (
              <article className={`reading-suggestion-card suggestion-${tab}`} key={item.id}>
                <div className="reading-suggestion-top">
                  <div className={`reading-suggestion-icon ${tab}`}>
                    <CurrentIcon size={19} />
                  </div>
                  <span>{item.estimated}</span>
                  <a
                    className="icon-button subtle"
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`打开 ${item.title}`}
                    title="打开原文"
                  >
                    <ExternalLink size={16} />
                  </a>
                </div>
                <h3>{item.title}</h3>
                <strong>{item.source}</strong>
                <p>{item.summary}</p>
                <div className="reading-tags">
                  {item.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                <button
                  className="reading-add-button"
                  type="button"
                  onClick={() =>
                    addPlan(tab, {
                      title: item.title,
                      url: item.url,
                      note: item.source,
                      suggestionId: item.id,
                    })
                  }
                >
                  {addedId === item.id ? (
                    <>
                      <Check size={15} /> 已加入今日计划
                    </>
                  ) : (
                    <>
                      <Plus size={15} /> 加入今日计划
                    </>
                  )}
                </button>
              </article>
            ))}
          </div>
        </section>

        <aside className="reading-plan-column">
          <section className="panel reading-plan-panel">
            <div className="reading-plan-head">
              <div>
                <span className="eyebrow">TODAY'S PLAN</span>
                <h2>今日{current.label}计划</h2>
              </div>
              <ProgressRing
                value={currentProgress}
                size={68}
                stroke={7}
                color={tab === "reading" ? "var(--teal)" : "var(--blue)"}
              >
                <strong>{currentProgress}%</strong>
              </ProgressRing>
            </div>

            <form className="reading-plan-form" onSubmit={addFromForm}>
              <label className="field">
                <span className="field-label">今天计划看什么</span>
                <input
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  placeholder={tab === "reading" ? "书名、章节或文章标题" : "博客文章或作者标题"}
                />
              </label>
              <label className="field">
                <span className="field-label">链接（可选）</span>
                <input
                  type="url"
                  value={form.url}
                  onChange={(event) => setForm({ ...form, url: event.target.value })}
                  placeholder="https://"
                />
              </label>
              <label className="field">
                <span className="field-label">备注（可选）</span>
                <textarea
                  rows="2"
                  value={form.note}
                  onChange={(event) => setForm({ ...form, note: event.target.value })}
                  placeholder="例如：只看第 3 章，记录 3 个可复用观点"
                />
              </label>
              <button className="button button-primary" type="submit">
                <Plus size={16} /> 加入今日计划
              </button>
            </form>

            <div className="reading-plan-list">
              <div className="reading-plan-list-head">
                <strong>今天已安排</strong>
                <span>{currentPlans.length} 项</span>
              </div>
              {currentPlans.length ? (
                currentPlans.map((plan) => (
                  <div className={`reading-plan-item ${plan.done ? "done" : ""}`} key={plan.id}>
                    <button
                      className={`check-button ${plan.done ? "checked" : ""}`}
                      type="button"
                      onClick={() => togglePlan(plan.id)}
                      aria-label={plan.done ? "标记为未完成" : "标记为完成"}
                    >
                      {plan.done ? <Check size={14} /> : <Circle size={14} />}
                    </button>
                    <div>
                      <strong>{plan.title}</strong>
                      {plan.note ? <p>{plan.note}</p> : null}
                    </div>
                    {plan.url ? (
                      <a
                        className="icon-button subtle"
                        href={plan.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="打开计划链接"
                        title="打开链接"
                      >
                        <ExternalLink size={14} />
                      </a>
                    ) : null}
                    <button
                      className="icon-button subtle"
                      type="button"
                      onClick={() => removePlan(plan.id)}
                      aria-label="删除计划"
                      title="删除计划"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={CurrentIcon}
                  title={`今天还没有${current.label}计划`}
                  description="从推荐中选一项，或在上面手动填写。"
                />
              )}
            </div>
          </section>

          <section className="panel reading-rule-panel">
            <strong>今天不用看太多</strong>
            <p>
              阅读建议设置一个明确章节，博客最多选 1 至 2 篇。留下输出时间，比单纯收藏更有用。
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
