import { useState } from "react";
import {
  Archive,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Plus,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { EmptyState, PageHeader, Pill, ProgressRing, SectionTitle, StatBlock } from "../components/ui";
import { createId } from "../lib/data";
import {
  formatShortDate,
  getActiveDate,
  getWorkbenchStart,
  isWithinWeekOf,
} from "../lib/date";

function daysUntil(value) {
  const target = new Date(`${value}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.ceil((target - today) / 86_400_000));
}

export default function Exams({ data, setData }) {
  const activeDate = getActiveDate(data.workspace);
  const startDate = getWorkbenchStart(data.workspace);
  const [practiceForm, setPracticeForm] = useState({
    type: "听力",
    score: 25,
    total: 40,
    date: activeDate,
    note: "",
  });
  const [vocabForm, setVocabForm] = useState({
    date: activeDate,
    words: 30,
    minutes: 20,
    note: "",
  });
  const active = data.exams.active;
  const examKey = active === "IELTS" ? "ielts" : "cet6";
  const exam = data.exams[examKey];
  const progress = Math.min(100, Math.round((Number(exam.current) / Number(exam.target)) * 100));
  const practices = data.exams.practices
    .filter((item) => item.exam === active && item.date >= startDate)
    .sort((a, b) => b.date.localeCompare(a.date));
  const vocabSessions = (data.exams.vocabSessions || [])
    .filter((item) => item.exam === active && item.date >= startDate)
    .sort((a, b) => b.date.localeCompare(a.date));
  const weekVocabSessions = vocabSessions.filter((item) =>
    isWithinWeekOf(item.date, activeDate),
  );
  const weekVocabWords = weekVocabSessions.reduce(
    (sum, item) => sum + Number(item.words || 0),
    0,
  );

  if (data.exams.planningEnabled === false) {
    return (
      <div className="view">
        <PageHeader
          eyebrow="IELTS / CET-6 · PAUSED"
          title="雅思和四六级训练"
          description="模块仍保留在工作台中，但成绩公布前不设置目标、不记录训练，也不进入每日计划。"
          actions={<Pill tone="neutral">2027 年 2 月后启用</Pill>}
        />

        <section className="stat-strip">
          <StatBlock
            label="当前状态"
            value="待出分"
            hint="成绩公布前暂停规划"
            icon={GraduationCap}
            accent="violet"
          />
          <StatBlock
            label="计划启用"
            value="2027 年 2 月"
            hint="出分后再设置目标和训练"
            icon={CalendarDays}
            accent="blue"
          />
          <StatBlock
            label="专项训练"
            value="暂停"
            hint="当前不记录分数与练习"
            icon={Archive}
            accent="orange"
          />
          <StatBlock
            label="考试词汇"
            value="暂停"
            hint="不计入工作台进度"
            icon={BookOpen}
            accent="teal"
          />
        </section>

        <section className="panel paused-exam-panel">
          <div className="paused-exam-icon">
            <Archive size={25} />
          </div>
          <div className="paused-exam-copy">
            <span className="eyebrow">MODULE RESERVED</span>
            <h2>成绩公布前暂不启用</h2>
            <p>
              这个模块会继续保留在工作台中，但目前不显示分数进度、不提供训练记录入口，也不会影响英语学习和每日计划。
            </p>
            <div className="paused-exam-rules">
              <span>不记录模拟分数</span>
              <span>不安排考试专项</span>
              <span>不计入每日计划</span>
            </div>
          </div>
          <button className="button button-secondary" type="button" disabled>
            等待 2027 年 2 月出分
          </button>
        </section>
      </div>
    );
  }

  function setExam(next) {
    setData((current) => ({
      ...current,
      exams: { ...current.exams, active: next },
    }));
    setPracticeForm((current) => ({
      ...current,
      type: next === "IELTS" ? "听力" : "阅读",
    }));
  }

  function updateExam(field, value) {
    setData((current) => ({
      ...current,
      exams: {
        ...current.exams,
        [examKey]: { ...current.exams[examKey], [field]: value },
      },
    }));
  }

  function updateSection(index, field, value) {
    setData((current) => {
      const sections = current.exams[examKey].sections.map((section, sectionIndex) =>
        sectionIndex === index
          ? { ...section, [field]: Number(value) }
          : section,
      );
      return {
        ...current,
        exams: {
          ...current.exams,
          [examKey]: { ...current.exams[examKey], sections },
        },
      };
    });
  }

  function addPractice(event) {
    event.preventDefault();
    const practice = {
      ...practiceForm,
      id: createId("practice"),
      exam: active,
      score: Number(practiceForm.score),
      total: Number(practiceForm.total),
      note: practiceForm.note.trim(),
    };
    setData((current) => ({
      ...current,
      exams: {
        ...current.exams,
        practices: [practice, ...current.exams.practices],
      },
    }));
    setPracticeForm((current) => ({ ...current, note: "" }));
  }

  function removePractice(id) {
    setData((current) => ({
      ...current,
      exams: {
        ...current.exams,
        practices: current.exams.practices.filter((item) => item.id !== id),
      },
    }));
  }

  function addVocabSession(event) {
    event.preventDefault();
    const session = {
      id: createId("vocab"),
      exam: active,
      date: vocabForm.date,
      words: Number(vocabForm.words),
      minutes: Number(vocabForm.minutes),
      note: vocabForm.note.trim(),
    };
    setData((current) => ({
      ...current,
      exams: {
        ...current.exams,
        vocabSessions: [session, ...(current.exams.vocabSessions || [])],
      },
    }));
    setVocabForm((current) => ({ ...current, note: "" }));
  }

  function removeVocabSession(id) {
    setData((current) => ({
      ...current,
      exams: {
        ...current.exams,
        vocabSessions: (current.exams.vocabSessions || []).filter(
          (item) => item.id !== id,
        ),
      },
    }));
  }

  function updateVocabGoal(value) {
    setData((current) => ({
      ...current,
      exams: {
        ...current.exams,
        vocabWeeklyGoal: Math.max(0, Number(value)),
      },
    }));
  }

  return (
    <div className="view">
      <PageHeader
        eyebrow="IELTS / CET-6"
        title="雅思和四六级训练"
        description="集中管理雅思/CET-6专项训练和词汇积累，用训练记录定位薄弱项。"
        actions={
          <div className="segmented-control">
            {["IELTS", "CET-6"].map((item) => (
              <button
                type="button"
                className={active === item ? "active" : ""}
                onClick={() => setExam(item)}
                key={item}
              >
                {item}
              </button>
            ))}
          </div>
        }
      />

      <section className="stat-strip">
        <StatBlock
          label="当前水平"
          value={exam.current}
          hint={`目标 ${exam.target}`}
          icon={TrendingUp}
          accent="teal"
        />
        <StatBlock
          label="目标完成度"
          value={`${progress}%`}
          hint="按当前估算成绩计算"
          icon={Target}
          accent="blue"
        />
        <StatBlock
          label="距离考试"
          value={`${daysUntil(exam.testDate)} 天`}
          hint={exam.testDate}
          icon={CalendarDays}
          accent="orange"
        />
        <StatBlock
          label="本周词汇"
          value={`${weekVocabWords} 词`}
          hint={`目标 ${data.exams.vocabWeeklyGoal} · ${practices.length} 次专项训练`}
          icon={BookOpen}
          accent="violet"
        />
      </section>

      <div className="exam-grid">
        <section className="panel exam-overview">
          <div className="exam-overview-head">
            <div>
              <Pill tone="teal">{active}</Pill>
              <h2>{active === "IELTS" ? "雅思学术类" : "大学英语六级"}</h2>
              <p>把分值差距拆到每个单项，训练时只盯一个主要问题。</p>
            </div>
            <ProgressRing value={progress} size={112} stroke={9}>
              <strong>{progress}%</strong>
              <span>目标</span>
            </ProgressRing>
          </div>

          <div className="exam-settings">
            <label className="field">
              <span className="field-label">当前估分</span>
              <input
                type="number"
                min="0"
                step={active === "IELTS" ? "0.5" : "1"}
                value={exam.current}
                onChange={(event) => updateExam("current", Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">目标分数</span>
              <input
                type="number"
                min="0"
                step={active === "IELTS" ? "0.5" : "1"}
                value={exam.target}
                onChange={(event) => updateExam("target", Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">考试日期</span>
              <input
                type="date"
                value={exam.testDate}
                onChange={(event) => updateExam("testDate", event.target.value)}
              />
            </label>
          </div>

          <div className="exam-sections">
            {exam.sections.map((section, index) => {
              const ratio = Math.min(100, Math.round((section.score / section.target) * 100));
              return (
                <div className="exam-section-row" key={section.name}>
                  <div className="exam-section-name">{section.name}</div>
                  <div className="exam-score-inputs">
                    <input
                      type="number"
                      step={active === "IELTS" ? "0.5" : "1"}
                      value={section.score}
                      onChange={(event) => updateSection(index, "score", event.target.value)}
                      aria-label={`${section.name}当前分数`}
                    />
                    <span>/</span>
                    <input
                      type="number"
                      step={active === "IELTS" ? "0.5" : "1"}
                      value={section.target}
                      onChange={(event) => updateSection(index, "target", event.target.value)}
                      aria-label={`${section.name}目标分数`}
                    />
                  </div>
                  <div className="linear-progress">
                    <span
                      style={{ width: `${ratio}%` }}
                      className={ratio < 88 ? "warn" : ""}
                    />
                  </div>
                  <Pill tone={ratio < 88 ? "orange" : "teal"}>{ratio}%</Pill>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel practice-form-panel">
          <SectionTitle title="记录一次训练" description={`当前记录会归入 ${active}。`} />
          <form className="compact-form" onSubmit={addPractice}>
            <label className="field">
              <span className="field-label">训练单项</span>
              <select
                value={practiceForm.type}
                onChange={(event) =>
                  setPracticeForm({ ...practiceForm, type: event.target.value })
                }
              >
                {(active === "IELTS"
                  ? ["听力", "阅读", "写作", "口语"]
                  : ["听力", "阅读", "写作翻译"]
                ).map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            <div className="form-grid two">
              <label className="field">
                <span className="field-label">得分</span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={practiceForm.score}
                  onChange={(event) =>
                    setPracticeForm({ ...practiceForm, score: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span className="field-label">满分</span>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={practiceForm.total}
                  onChange={(event) =>
                    setPracticeForm({ ...practiceForm, total: event.target.value })
                  }
                />
              </label>
            </div>
            <label className="field">
              <span className="field-label">日期</span>
              <input
                type="date"
                value={practiceForm.date}
                onChange={(event) =>
                  setPracticeForm({ ...practiceForm, date: event.target.value })
                }
              />
            </label>
            <label className="field">
              <span className="field-label">复盘备注</span>
              <textarea
                rows="3"
                value={practiceForm.note}
                onChange={(event) =>
                  setPracticeForm({ ...practiceForm, note: event.target.value })
                }
                placeholder="错因、卡点和下一次要调整的动作"
              />
            </label>
            <button className="button button-primary" type="submit">
              <Plus size={17} /> 保存训练
            </button>
          </form>
        </section>
      </div>

      <section className="panel vocab-training-panel">
        <SectionTitle
          title={`${active} 词汇训练`}
          description="单词、词组和学术词汇统一记录在这里，不再放入英语学习板块。"
          action={
            <label className="vocab-goal-control">
              <span>每周目标</span>
              <input
                type="number"
                min="0"
                step="10"
                value={data.exams.vocabWeeklyGoal}
                onChange={(event) => updateVocabGoal(event.target.value)}
              />
              <em>词</em>
            </label>
          }
        />
        <div className="vocab-training-grid">
          <form className="vocab-form" onSubmit={addVocabSession}>
            <div className="form-grid two">
              <label className="field">
                <span className="field-label">日期</span>
                <input
                  type="date"
                  value={vocabForm.date}
                  onChange={(event) =>
                    setVocabForm({ ...vocabForm, date: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span className="field-label">所属考试</span>
                <input value={active} disabled />
              </label>
              <label className="field">
                <span className="field-label">词汇数量</span>
                <input
                  type="number"
                  min="0"
                  value={vocabForm.words}
                  onChange={(event) =>
                    setVocabForm({ ...vocabForm, words: event.target.value })
                  }
                />
              </label>
              <label className="field">
                <span className="field-label">学习分钟</span>
                <input
                  type="number"
                  min="0"
                  value={vocabForm.minutes}
                  onChange={(event) =>
                    setVocabForm({ ...vocabForm, minutes: event.target.value })
                  }
                />
              </label>
            </div>
            <label className="field">
              <span className="field-label">词汇范围 / 备注</span>
              <textarea
                rows="3"
                value={vocabForm.note}
                onChange={(event) =>
                  setVocabForm({ ...vocabForm, note: event.target.value })
                }
                placeholder="例如：雅思学术词汇 List 8，复习错词 12 个"
              />
            </label>
            <button className="button button-primary" type="submit">
              <Plus size={17} /> 保存词汇记录
            </button>
          </form>

          <div className="vocab-history">
            <div className="vocab-history-head">
              <strong>最近词汇记录</strong>
              <Pill tone="violet">
                本周 {weekVocabWords} / {data.exams.vocabWeeklyGoal} 词
              </Pill>
            </div>
            {vocabSessions.length ? (
              vocabSessions.slice(0, 8).map((session) => (
                <div className="vocab-session" key={session.id}>
                  <div>
                    <strong>{session.words} 词</strong>
                    <span>{formatShortDate(session.date)} · {session.minutes} 分钟</span>
                    <p>{session.note || "未填写词汇范围"}</p>
                  </div>
                  <button
                    className="icon-button subtle"
                    type="button"
                    onClick={() => removeVocabSession(session.id)}
                    aria-label="删除词汇记录"
                    title="删除词汇记录"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))
            ) : (
              <EmptyState
                icon={BookOpen}
                title="还没有词汇记录"
                description="在左侧保存一次词汇训练。"
              />
            )}
          </div>
        </div>
      </section>

      <section className="panel">
        <SectionTitle
          title="训练记录"
          description="同一单项至少连续记录三次，趋势才更有参考价值。"
        />
        {practices.length ? (
          <div className="practice-list">
            {practices.map((practice) => {
              const ratio = Math.round((practice.score / practice.total) * 100);
              return (
                <div className="practice-row" key={practice.id}>
                  <div className="practice-date">{formatShortDate(practice.date)}</div>
                  <Pill tone="blue">{practice.type}</Pill>
                  <div className="practice-score">
                    <strong>{practice.score}</strong>
                    <span>/ {practice.total}</span>
                  </div>
                  <div className="practice-progress">
                    <div className="linear-progress">
                      <span style={{ width: `${Math.min(100, ratio)}%` }} />
                    </div>
                    <small>{ratio}%</small>
                  </div>
                  <div className="practice-note">{practice.note || "暂无复盘备注"}</div>
                  <button
                    className="icon-button subtle"
                    type="button"
                    onClick={() => removePractice(practice.id)}
                    aria-label="删除训练记录"
                    title="删除训练记录"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={GraduationCap}
            title="还没有训练记录"
            description="完成一套练习后，在右侧保存得分和复盘。"
          />
        )}
      </section>
    </div>
  );
}
