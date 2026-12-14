import { useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Flag,
  Plus,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import {
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Pill,
  SectionTitle,
  StatBlock,
} from "../components/ui";
import {
  competitionStatuses,
  createCompetitionTemplate,
} from "../lib/competitions";
import { formatShortDate, getActiveDate } from "../lib/date";

const statusTone = {
  规划中: "neutral",
  备赛中: "orange",
  报名中: "blue",
  进行中: "teal",
  已结束: "violet",
};

function daysUntil(value, activeDate) {
  if (!value) return null;
  const target = new Date(`${value}T00:00:00`);
  const current = new Date(`${activeDate}T00:00:00`);
  return Math.ceil((target - current) / 86_400_000);
}

function planPhase(plan, activeDate) {
  if (!plan) return "待补充计划";
  if (activeDate < plan.startDate) return "尚未开始";
  if (activeDate <= plan.coreEndDate) return "核心训练中";
  if (activeDate <= plan.endDate) return "机动强化中";
  return "寒假计划已完成";
}

export default function Competitions({ data, setData }) {
  const competitions = data.competitions || [];
  const activeDate = getActiveDate(data.workspace);
  const [selectedId, setSelectedId] = useState(competitions[0]?.id || "");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    track: "",
    level: "国家级",
    status: "规划中",
    target: "",
    registrationDate: "",
    competitionDate: "",
    officialUrl: "",
    description: "",
    accent: "blue",
  });

  const selected =
    competitions.find((competition) => competition.id === selectedId) ||
    competitions[0] ||
    null;
  const activeCompetitions = competitions.filter((competition) =>
    ["备赛中", "报名中", "进行中"].includes(competition.status),
  );
  const upcoming = competitions
    .filter((competition) => competition.competitionDate >= activeDate)
    .sort((a, b) => a.competitionDate.localeCompare(b.competitionDate));
  const nearest = upcoming[0];
  const nearestDays = nearest ? daysUntil(nearest.competitionDate, activeDate) : null;
  const planCompetition = competitions.find((competition) => competition.plan);
  const selectedPlanPhase = selected?.plan
    ? planPhase(selected.plan, activeDate)
    : null;

  const sortedCompetitions = useMemo(
    () =>
      [...competitions].sort((a, b) => {
        const statusPriority = { 进行中: 0, 报名中: 1, 备赛中: 2, 规划中: 3, 已结束: 4 };
        return (
          (statusPriority[a.status] ?? 5) - (statusPriority[b.status] ?? 5) ||
          (a.competitionDate || "9999").localeCompare(b.competitionDate || "9999")
        );
      }),
    [competitions],
  );

  function addCompetition(event) {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) return;
    const competition = createCompetitionTemplate({ ...form, name });
    setData((current) => ({
      ...current,
      competitions: [competition, ...(current.competitions || [])],
    }));
    setSelectedId(competition.id);
    setAddOpen(false);
    setForm({
      name: "",
      track: "",
      level: "国家级",
      status: "规划中",
      target: "",
      registrationDate: "",
      competitionDate: "",
      officialUrl: "",
      description: "",
      accent: "blue",
    });
  }

  function updateStatus(id, status) {
    setData((current) => ({
      ...current,
      competitions: (current.competitions || []).map((competition) =>
        competition.id === id ? { ...competition, status } : competition,
      ),
    }));
  }

  function removeCompetition(id) {
    const competition = competitions.find((item) => item.id === id);
    if (!competition || competition.builtin) return;
    if (!window.confirm(`确定删除“${competition.name}”吗？`)) return;
    const next = competitions.filter((item) => item.id !== id);
    setData((current) => ({ ...current, competitions: next }));
    setSelectedId(next[0]?.id || "");
  }

  return (
    <div className="view">
      <PageHeader
        eyebrow="COMPETITION PORTFOLIO"
        title="竞赛"
        description="集中管理竞赛目标、时间节点、备赛计划和官方资源，后续可以继续加入其他竞赛。"
        actions={
          <button className="button button-primary" type="button" onClick={() => setAddOpen(true)}>
            <Plus size={17} /> 添加竞赛
          </button>
        }
      />

      <section className="stat-strip">
        <StatBlock
          label="竞赛总数"
          value={`${competitions.length} 项`}
          hint="蓝桥杯与后续新增竞赛"
          icon={Trophy}
          accent="teal"
        />
        <StatBlock
          label="正在推进"
          value={`${activeCompetitions.length} 项`}
          hint="备赛中、报名中或进行中"
          icon={Flag}
          accent="orange"
        />
        <StatBlock
          label="最近比赛"
          value={nearest ? `${nearestDays} 天` : "暂无"}
          hint={nearest ? `${nearest.shortName} · ${formatShortDate(nearest.competitionDate)}` : "添加竞赛后显示"}
          icon={CalendarDays}
          accent="blue"
        />
        <StatBlock
          label="蓝桥杯计划"
          value={`${planCompetition?.plan?.weeks?.length || 0} 周`}
          hint={planCompetition ? planPhase(planCompetition.plan, activeDate) : "暂无计划"}
          icon={BookOpen}
          accent="violet"
        />
      </section>

      <div className="competition-layout">
        <aside className="panel competition-list-panel">
          <SectionTitle
            title="我的竞赛"
            description="选择竞赛查看详细计划。"
            action={<Pill tone="neutral">{competitions.length}</Pill>}
          />
          {sortedCompetitions.length ? (
            <div className="competition-list">
              {sortedCompetitions.map((competition) => (
                <button
                  type="button"
                  className={`competition-list-item ${selected?.id === competition.id ? "active" : ""}`}
                  onClick={() => setSelectedId(competition.id)}
                  key={competition.id}
                >
                  <span className={`competition-list-mark ${competition.accent || "blue"}`}>
                    <Trophy size={17} />
                  </span>
                  <span className="competition-list-copy">
                    <strong>{competition.name}</strong>
                    <small>{competition.track}</small>
                    <em>
                      {competition.competitionDate
                        ? formatShortDate(competition.competitionDate)
                        : "未设置日期"}
                    </em>
                  </span>
                  <Pill tone={statusTone[competition.status] || "neutral"}>
                    {competition.status}
                  </Pill>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Trophy}
              title="还没有竞赛"
              description="点击右上角添加第一项竞赛。"
            />
          )}
        </aside>

        {selected ? (
          <section className="competition-detail">
            <section className={`competition-hero competition-hero-${selected.accent || "blue"}`}>
              <div className="competition-hero-main">
                <div className="competition-hero-topline">
                  <Pill tone={statusTone[selected.status] || "neutral"}>
                    {selected.status}
                  </Pill>
                  <span>{selected.level}</span>
                  <span>{selected.track}</span>
                </div>
                <h2>{selected.name}</h2>
                <p>{selected.description}</p>
                <div className="competition-hero-target">
                  <Target size={18} />
                  <div>
                    <span>参赛目标</span>
                    <strong>{selected.target}</strong>
                  </div>
                </div>
              </div>
              <div className="competition-hero-actions">
                <label className="competition-status-select">
                  <span>当前状态</span>
                  <select
                    value={selected.status}
                    onChange={(event) => updateStatus(selected.id, event.target.value)}
                  >
                    {competitionStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
                {selected.plan?.pdfUrl ? (
                  <a
                    className="button competition-pdf-button"
                    href={selected.plan.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <BookOpen size={17} /> 打开完整计划 PDF
                  </a>
                ) : null}
                {selected.officialUrl ? (
                  <a
                    className="button competition-outline-button"
                    href={selected.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={17} /> 打开官方页面
                  </a>
                ) : null}
                {!selected.builtin ? (
                  <button
                    className="button button-secondary competition-delete-button"
                    type="button"
                    onClick={() => removeCompetition(selected.id)}
                  >
                    <Trash2 size={16} /> 删除竞赛
                  </button>
                ) : null}
              </div>
            </section>

            {selected.plan ? (
              <>
                <section className="panel competition-plan-summary">
                  <div className="competition-plan-heading">
                    <div>
                      <div className="eyebrow">PREPARATION PLAN</div>
                      <h2>{selected.plan.title}</h2>
                      <p>
                        {formatShortDate(selected.plan.startDate)} -{" "}
                        {formatShortDate(selected.plan.endDate)}
                      </p>
                    </div>
                    <Pill tone="orange">{selectedPlanPhase}</Pill>
                  </div>
                  <div className="competition-plan-metrics">
                    <div>
                      <span>开始日期</span>
                      <strong>{formatShortDate(selected.plan.startDate)}</strong>
                    </div>
                    <div>
                      <span>核心阶段</span>
                      <strong>{formatShortDate(selected.plan.coreEndDate)} 结束</strong>
                    </div>
                    <div>
                      <span>完整周期</span>
                      <strong>{selected.plan.weeks.length} 周</strong>
                    </div>
                    <div>
                      <span>预计投入</span>
                      <strong>{selected.plan.totalHours} 小时</strong>
                    </div>
                  </div>
                </section>

                <section className="panel">
                  <SectionTitle
                    title="官方评分模块"
                    description="训练权重直接按照官方四个评分模块分配。"
                  />
                  <div className="competition-scoring-grid">
                    {selected.plan.scoring.map((item) => (
                      <div className={`competition-score-card score-${item.value}`} key={item.label}>
                        <span>{item.value} 分</span>
                        <strong>{item.label}</strong>
                        <p>{item.hint}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="panel">
                  <SectionTitle
                    title="八周训练路线"
                    description="点击完整 PDF 查看逐日任务、真题次数和模拟赛安排。"
                    action={<Pill tone="blue">{selected.plan.weeks.length} 周</Pill>}
                  />
                  <div className="competition-week-grid">
                    {selected.plan.weeks.map((week) => (
                      <article className="competition-week" key={week.week}>
                        <div>
                          <span>{week.week}</span>
                          <small>{week.dates}</small>
                        </div>
                        <h3>{week.title}</h3>
                        <p>{week.output}</p>
                      </article>
                    ))}
                  </div>
                </section>

                <div className="two-column-grid competition-bottom">
                  <section className="panel">
                    <SectionTitle title="关键节点" description="以官方后续通知为准。" />
                    <div className="competition-milestones">
                      {selected.plan.milestones.map((milestone, index) => (
                        <div
                          className={milestone.date < activeDate ? "past" : ""}
                          key={`${milestone.date}-${milestone.label}`}
                        >
                          <span>{String(index + 1).padStart(2, "0")}</span>
                          <div>
                            <strong>{milestone.label}</strong>
                            <small>{formatShortDate(milestone.date)}</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="panel">
                    <SectionTitle title="官方资源" description="用于核对大纲、规则、真题与赛项资料。" />
                    <div className="competition-resources">
                      {selected.plan.sourceFiles.map((resource) => (
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noreferrer"
                          key={resource.url}
                        >
                          <span>{resource.label}</span>
                          <ArrowRight size={15} />
                        </a>
                      ))}
                    </div>
                    <div className="competition-check-note">
                      <CheckCircle2 size={17} />
                      <p>报名、赛程、提交要求和软件版本以蓝桥杯官网最新通知为准。</p>
                    </div>
                  </section>
                </div>
              </>
            ) : (
              <section className="panel competition-empty-plan">
                <div className="competition-empty-plan-icon">
                  <Trophy size={24} />
                </div>
                <div>
                  <h2>竞赛已加入工作台</h2>
                  <p>
                    当前还没有详细备赛计划。可以先维护比赛日期和目标，后续再补充每周路线、资源和任务。
                  </p>
                  <div className="competition-generic-meta">
                    <span>
                      <CalendarDays size={15} />
                      比赛日期：{selected.competitionDate ? formatShortDate(selected.competitionDate) : "待设置"}
                    </span>
                    <span>
                      <Clock3 size={15} />
                      报名日期：{selected.registrationDate ? formatShortDate(selected.registrationDate) : "待设置"}
                    </span>
                    <span>
                      <Target size={15} />
                      目标：{selected.target}
                    </span>
                  </div>
                </div>
              </section>
            )}
          </section>
        ) : null}
      </div>

      <Modal
        open={addOpen}
        title="添加竞赛"
        description="先录入基础信息，详细备赛计划可以在后续继续补充。"
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <button className="button button-secondary" type="button" onClick={() => setAddOpen(false)}>
              取消
            </button>
            <button className="button button-primary" type="submit" form="add-competition-form">
              <Plus size={16} /> 添加竞赛
            </button>
          </>
        }
      >
        <form id="add-competition-form" className="competition-add-form" onSubmit={addCompetition}>
          <div className="form-grid two">
            <Field label="竞赛名称">
              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="例如：全国大学生数学建模竞赛"
                required
              />
            </Field>
            <Field label="赛道 / 科目">
              <input
                value={form.track}
                onChange={(event) => setForm({ ...form, track: event.target.value })}
                placeholder="例如：本科组"
              />
            </Field>
            <Field label="竞赛级别">
              <select
                value={form.level}
                onChange={(event) => setForm({ ...form, level: event.target.value })}
              >
                {["国家级", "省级", "校级", "国际级", "其他"].map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </select>
            </Field>
            <Field label="当前状态">
              <select
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value })}
              >
                {competitionStatuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </Field>
            <Field label="目标">
              <input
                value={form.target}
                onChange={(event) => setForm({ ...form, target: event.target.value })}
                placeholder="例如：省级二等奖"
              />
            </Field>
            <Field label="标记颜色">
              <select
                value={form.accent}
                onChange={(event) => setForm({ ...form, accent: event.target.value })}
              >
                <option value="blue">蓝色</option>
                <option value="teal">绿色</option>
                <option value="orange">橙色</option>
                <option value="violet">紫色</option>
              </select>
            </Field>
            <Field label="报名日期">
              <input
                type="date"
                value={form.registrationDate}
                onChange={(event) => setForm({ ...form, registrationDate: event.target.value })}
              />
            </Field>
            <Field label="比赛日期">
              <input
                type="date"
                value={form.competitionDate}
                onChange={(event) => setForm({ ...form, competitionDate: event.target.value })}
              />
            </Field>
          </div>
          <Field label="官方链接">
            <input
              type="url"
              value={form.officialUrl}
              onChange={(event) => setForm({ ...form, officialUrl: event.target.value })}
              placeholder="https://"
            />
          </Field>
          <Field label="竞赛说明">
            <textarea
              rows="4"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="比赛形式、组别、目标或需要关注的规则"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
