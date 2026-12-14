import { useEffect, useMemo, useState } from "react";
import {
  BatteryCharging,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  Lightbulb,
  Save,
  ShieldAlert,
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

export default function Review({ data, setData }) {
  const activeDate = getActiveDate(data.workspace);
  const startDate = getWorkbenchStart(data.workspace);
  const dayLabel = activeDayLabel(data.workspace);
  const blankDraft = {
    date: activeDate,
    wins: "",
    blockers: "",
    next: "",
    energy: 3,
  };
  const [draft, setDraft] = useState(blankDraft);
  const [editingId, setEditingId] = useState(null);
  const [saved, setSaved] = useState(false);
  const reviews = data.reviews
    .filter((review) => review.date >= startDate)
    .sort((a, b) => b.date.localeCompare(a.date));
  const weekReviews = reviews.filter((review) => isWithinWeekOf(review.date, activeDate));
  const avgEnergy = weekReviews.length
    ? (weekReviews.reduce((sum, review) => sum + Number(review.energy || 0), 0) / weekReviews.length).toFixed(1)
    : "0.0";

  useEffect(() => {
    const existing = data.reviews.find((review) => review.date === activeDate);
    if (existing) {
      setDraft({
        date: existing.date,
        wins: existing.wins,
        blockers: existing.blockers,
        next: existing.next,
        energy: existing.energy,
      });
      setEditingId(existing.id);
    }
  }, [activeDate, data.reviews]);

  const promptSummary = useMemo(() => {
    if (Number(avgEnergy) <= 2.5) return "精力偏低，下周应主动减少并行任务。";
    if (weekReviews.length >= 5) return "复盘频率稳定，可以开始关注任务质量而不是数量。";
    return "复盘记录仍然偏少，先保持每天三分钟。";
  }, [avgEnergy, weekReviews.length]);

  function saveReview(event) {
    event.preventDefault();
    const entry = {
      ...draft,
      id: editingId || createId("review"),
      wins: draft.wins.trim(),
      blockers: draft.blockers.trim(),
      next: draft.next.trim(),
      createdAt: Date.now(),
    };
    setData((current) => {
      const exists = current.reviews.some((review) => review.id === entry.id);
      return {
        ...current,
        reviews: exists
          ? current.reviews.map((review) => (review.id === entry.id ? entry : review))
          : [entry, ...current.reviews],
      };
    });
    setEditingId(entry.id);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  }

  function loadReview(review) {
    setDraft({
      date: review.date,
      wins: review.wins,
      blockers: review.blockers,
      next: review.next,
      energy: review.energy,
    });
    setEditingId(review.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function removeReview(id) {
    setData((current) => ({
      ...current,
      reviews: current.reviews.filter((review) => review.id !== id),
    }));
    if (editingId === id) {
      setDraft({ ...blankDraft, date: activeDate });
      setEditingId(null);
    }
  }

  return (
    <div className="view">
      <PageHeader
        eyebrow="DAILY & WEEKLY REFLECTION"
        title="复盘"
        description="记录有效动作、真实阻碍和下一步。复盘不是总结过去，而是减少下一次的摩擦。"
      />

      <section className="stat-strip">
        <StatBlock
          label="本周复盘"
          value={`${weekReviews.length} 天`}
          hint="建议每周至少 5 天"
          icon={CalendarCheck2}
          accent="violet"
        />
        <StatBlock
          label="平均精力"
          value={`${avgEnergy} / 5`}
          hint="低于 2.5 时优先恢复"
          icon={BatteryCharging}
          accent="teal"
        />
        <StatBlock
          label="累计记录"
          value={`${reviews.length} 条`}
          hint="历史记录会进入计划判断"
          icon={BookOpenCheck}
          accent="blue"
        />
      </section>

      <div className="review-layout">
        <section className="panel review-form-panel">
          <SectionTitle
            title={editingId ? "编辑复盘" : `${dayLabel}复盘`}
            description="三分钟完成，不求写得长，只求写下真实信息。"
            action={
              <Pill tone={saved ? "teal" : "neutral"}>
                {saved ? "已保存" : draft.date === activeDate ? dayLabel : formatShortDate(draft.date)}
              </Pill>
            }
          />
          <form className="review-form" onSubmit={saveReview}>
            <label className="field">
              <span className="field-label">日期</span>
              <input
                type="date"
                value={draft.date}
                onChange={(event) => setDraft({ ...draft, date: event.target.value })}
              />
            </label>
            <label className="field">
              <span className="field-label">
                <CheckCircle2 size={15} /> {dayLabel}什么真正推动了目标？
              </span>
              <textarea
                rows="4"
                value={draft.wins}
                onChange={(event) => setDraft({ ...draft, wins: event.target.value })}
                placeholder="具体到一个动作、一次输出或一个决定"
              />
            </label>
            <label className="field">
              <span className="field-label">
                <ShieldAlert size={15} /> 哪个阻碍最值得处理？
              </span>
              <textarea
                rows="4"
                value={draft.blockers}
                onChange={(event) => setDraft({ ...draft, blockers: event.target.value })}
                placeholder="不要评价自己，只描述发生了什么"
              />
            </label>
            <label className="field">
              <span className="field-label">
                <Lightbulb size={15} /> 下一步最小的一步是什么？
              </span>
              <textarea
                rows="3"
                value={draft.next}
                onChange={(event) => setDraft({ ...draft, next: event.target.value })}
                placeholder="小到不做任何准备也能开始"
              />
            </label>
            <div className="energy-field">
              <span className="field-label">{dayLabel}的精力</span>
              <div className="energy-scale">
                {[1, 2, 3, 4, 5].map((level) => (
                  <button
                    type="button"
                    key={level}
                    className={Number(draft.energy) === level ? "active" : ""}
                    onClick={() => setDraft({ ...draft, energy: level })}
                  >
                    {level}
                  </button>
                ))}
              </div>
              <p>1 表示非常疲惫，5 表示状态充足。</p>
            </div>
            <button className="button button-primary" type="submit">
              <Save size={17} /> 保存复盘
            </button>
          </form>
        </section>

        <aside className="review-side">
          <section className="panel insight-panel">
            <span className="eyebrow">WEEKLY SIGNAL</span>
            <h2>本周信号</h2>
            <p>{promptSummary}</p>
            <div className="insight-list">
              <div>
                <span>复盘频率</span>
                <strong>{weekReviews.length} / 7 天</strong>
              </div>
              <div>
                <span>精力均值</span>
                <strong>{avgEnergy} / 5</strong>
              </div>
              <div>
                <span>下周策略</span>
                <strong>{Number(avgEnergy) < 3 ? "减少并行" : "保持节奏"}</strong>
              </div>
            </div>
          </section>

          <section className="panel prompt-panel">
            <h3>三个备用问题</h3>
            <ol>
              <li>哪件事其实可以不做？</li>
              <li>哪个任务一直拖延，真正的阻力是什么？</li>
              <li>如果明天只有 90 分钟，应该做什么？</li>
            </ol>
          </section>
        </aside>
      </div>

      <section className="panel">
        <SectionTitle
          title="复盘记录"
          description="点击任一条记录可重新编辑。"
          action={<Pill tone="violet">{reviews.length} 条</Pill>}
        />
        {reviews.length ? (
          <div className="review-history">
            {reviews.map((review) => (
              <article className="review-entry" key={review.id}>
                <button
                  className="review-entry-main"
                  type="button"
                  onClick={() => loadReview(review)}
                >
                  <div className="review-entry-date">
                    <strong>{formatShortDate(review.date)}</strong>
                    <span>精力 {review.energy}/5</span>
                  </div>
                  <div>
                    <span>有效推进</span>
                    <p>{review.wins || "未填写"}</p>
                  </div>
                  <div>
                    <span>主要阻碍</span>
                    <p>{review.blockers || "未填写"}</p>
                  </div>
                  <div>
                    <span>下一步</span>
                    <p>{review.next || "未填写"}</p>
                  </div>
                </button>
                <button
                  className="icon-button subtle"
                  type="button"
                  onClick={() => removeReview(review.id)}
                  aria-label="删除复盘"
                  title="删除复盘"
                >
                  <Trash2 size={15} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState icon={BookOpenCheck} title="还没有复盘记录" description={`从${dayLabel}的三句话开始。`} />
        )}
      </section>
    </div>
  );
}
