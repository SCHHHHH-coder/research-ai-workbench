import { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarRange,
  CheckSquare2,
  Cloud,
  Dumbbell,
  GraduationCap,
  Languages,
  LayoutDashboard,
  Library,
  Menu,
  Newspaper,
  NotebookPen,
  Settings2,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { Field, Modal, Pill } from "./components/ui";
import { createInitialData } from "./lib/data";
import {
  activeDateObject,
  formatDateCN,
  isBeforeWorkbenchStart,
} from "./lib/date";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useCloudSync } from "./hooks/useCloudSync";
import { applyFeedResult, isFeedFresh } from "./lib/feeds";
import CloudSyncModal from "./components/CloudSyncModal";
import Dashboard from "./views/Dashboard";
import Tasks from "./views/Tasks";
import English from "./views/English";
import Exams from "./views/Exams";
import Exercise from "./views/Exercise";
import Review from "./views/Review";
import Resources from "./views/Resources";
import Plan from "./views/Plan";
import Competitions from "./views/Competitions";
import ReadingBlog from "./views/ReadingBlog";

const navItems = [
  { id: "dashboard", label: "今日总览", icon: LayoutDashboard, caption: "总览" },
  { id: "tasks", label: "每日待办", icon: CheckSquare2, caption: "待办" },
  { id: "english", label: "英语学习", icon: Languages, caption: "英语" },
  { id: "exams", label: "雅思 / 四六级", icon: GraduationCap, caption: "备考" },
  { id: "exercise", label: "运动", icon: Dumbbell, caption: "运动" },
  { id: "review", label: "复盘", icon: NotebookPen, caption: "复盘" },
  { id: "resources", label: "资讯与论文", icon: Newspaper, caption: "输入" },
  { id: "reading", label: "阅读与博客", icon: Library, caption: "阅读" },
  { id: "plan", label: "计划生成", icon: CalendarRange, caption: "计划" },
  { id: "competitions", label: "竞赛", icon: Trophy, caption: "竞赛" },
];

const viewComponents = {
  dashboard: Dashboard,
  tasks: Tasks,
  english: English,
  exams: Exams,
  exercise: Exercise,
  review: Review,
  resources: Resources,
  reading: ReadingBlog,
  plan: Plan,
  competitions: Competitions,
};

export default function App() {
  const [data, setData] = useLocalStorage("research-workbench-v1", createInitialData());
  const [activeView, setActiveView] = useState("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState({
    aiConfigured: false,
    model: "本地规则",
    mode: "local",
  });
  const cloud = useCloudSync(data, setData);

  useEffect(() => {
    if (isFeedFresh(data.feed.refreshedAt)) return undefined;

    let cancelled = false;
    fetch("/api/feeds")
      .then((response) => (response.ok ? response.json() : null))
      .then((result) => {
        if (!cancelled && result) {
          setData((current) => applyFeedResult(current, result));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [setData]);

  const CurrentView = viewComponents[activeView] || Dashboard;
  const activeItem = navItems.find((item) => item.id === activeView) || navItems[0];
  const startsTomorrow = isBeforeWorkbenchStart(data.workspace);
  const activeDateLabel = `${startsTomorrow ? "今日 · " : ""}${formatDateCN(activeDateObject(data.workspace))}`;

  useEffect(() => {
    fetch("/api/status")
      .then((response) => (response.ok ? response.json() : null))
      .then((result) => {
        if (result) setAiStatus(result);
      })
      .catch(() => {
        setAiStatus({ aiConfigured: false, model: "本地规则", mode: "local" });
      });
  }, []);

  function navigate(view) {
    setActiveView(view);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateProfile(key, value) {
    setData((current) => ({
      ...current,
      profile: { ...current.profile, [key]: value },
    }));
  }

  function updateSetting(path, value) {
    if (
      path === "english.speakingDailyMinutes" ||
      path === "english.readingDailyArticles"
    ) {
      const key = path.split(".")[1];
      setData((current) => ({
        ...current,
        english: { ...current.english, [key]: Math.max(0, Number(value)) },
      }));
      return;
    }
    if (path === "workouts.weeklyGoal" || path === "workouts.minuteGoal") {
      const key = path.split(".")[1];
      setData((current) => ({
        ...current,
        workouts: { ...current.workouts, [key]: Math.max(0, Number(value)) },
      }));
      return;
    }
    if (path === "exams.active") {
      setData((current) => ({
        ...current,
        exams: { ...current.exams, active: value },
      }));
      return;
    }
    if (path === "exams.vocabWeeklyGoal") {
      setData((current) => ({
        ...current,
        exams: {
          ...current.exams,
          vocabWeeklyGoal: Math.max(0, Number(value)),
        },
      }));
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "is-open" : ""}`}>
        <div className="sidebar-head">
          <button className="brand" type="button" onClick={() => navigate("dashboard")}>
            <span className="brand-mark">
              <Sparkles size={19} />
            </span>
            <span>
              <strong>研途</strong>
              <small>AI WORKBENCH</small>
            </span>
          </button>
          <button
            className="sidebar-close icon-button"
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="关闭导航"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-section-label">学习空间</div>
        <nav className="main-nav" aria-label="主要导航">
          {navItems.map((item) => {
            const Icon = item.icon;
            const label =
              startsTomorrow && item.id === "dashboard"
                ? "今日总览"
                : startsTomorrow && item.id === "tasks"
                  ? "今日待办"
                  : item.label;
            return (
              <button
                type="button"
                className={activeView === item.id ? "active" : ""}
                onClick={() => navigate(item.id)}
                key={item.id}
              >
                <Icon size={18} strokeWidth={1.9} />
                <span>{label}</span>
                {activeView === item.id ? <i /> : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-note">
          <BookOpen size={18} />
          <div>
            <strong>本地优先</strong>
            <p>所有记录默认保存在当前浏览器。</p>
          </div>
        </div>

        <div className="sidebar-bottom">
          <button className="sidebar-profile" type="button" onClick={() => setSettingsOpen(true)}>
            <span className="profile-avatar">
              {(data.profile.name || "研").slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{data.profile.name || "未命名用户"}</strong>
              <small>{data.profile.role}</small>
            </span>
            <Settings2 size={17} />
          </button>
        </div>
      </aside>

      {menuOpen ? (
        <button
          className="mobile-scrim"
          type="button"
          onClick={() => setMenuOpen(false)}
          aria-label="关闭导航"
        />
      ) : null}

      <main className="main-surface">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu icon-button"
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="打开导航"
            >
              <Menu size={19} />
            </button>
            <div className="breadcrumb">
              <span>工作台</span>
              <i>/</i>
              <strong>
                {startsTomorrow && activeItem.id === "dashboard"
                  ? "今日总览"
                  : startsTomorrow && activeItem.id === "tasks"
                    ? "今日待办"
                    : activeItem.caption}
              </strong>
            </div>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">{activeDateLabel}</span>
            <button
              className={`cloud-sync-button ${cloud.status}`}
              type="button"
              onClick={() => setCloudOpen(true)}
              title="打开云端同步"
            >
              <Cloud size={15} />
              <span>
                {cloud.user
                  ? cloud.status === "syncing"
                    ? "同步中"
                    : cloud.status === "conflict"
                      ? "数据冲突"
                      : cloud.status === "error" || cloud.status === "offline"
                        ? "同步异常"
                        : "云端已连接"
                  : cloud.configured
                    ? "登录云同步"
                    : "开启云同步"}
              </span>
            </button>
            <button
              className="ai-status"
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="查看 AI 连接设置"
            >
              <span className={aiStatus.aiConfigured ? "connected" : ""} />
              {aiStatus.aiConfigured ? `AI · ${aiStatus.model}` : "本地规划模式"}
            </button>
            <button
              className="icon-button topbar-settings"
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="打开设置"
              title="打开设置"
            >
              <Settings2 size={18} />
            </button>
          </div>
        </header>

        <div className="content">
          <CurrentView data={data} setData={setData} goTo={navigate} />
        </div>
      </main>

      <Modal
        open={settingsOpen}
        title="工作台设置"
        description="管理个人资料、学习目标和 AI 规划状态。"
        onClose={() => setSettingsOpen(false)}
        footer={
          <button className="button button-primary" type="button" onClick={() => setSettingsOpen(false)}>
            完成
          </button>
        }
      >
        <div className="settings-section">
          <h3>个人资料</h3>
          <div className="form-grid two">
            <Field label="显示名称">
              <input
                value={data.profile.name}
                onChange={(event) => updateProfile("name", event.target.value)}
                placeholder="例如：山茶"
              />
            </Field>
            <Field label="当前身份">
              <input
                value={data.profile.role}
                onChange={(event) => updateProfile("role", event.target.value)}
                placeholder="研究生 · 学习者"
              />
            </Field>
          </div>
        </div>

        <div className="settings-section">
          <h3>学习目标</h3>
          <div className="form-grid two">
            <Field label="每日口语分钟">
              <input
                type="number"
                min="5"
                step="5"
                value={data.english.speakingDailyMinutes}
                onChange={(event) =>
                  updateSetting("english.speakingDailyMinutes", event.target.value)
                }
              />
            </Field>
            <Field label="每日外刊篇数">
              <input
                type="number"
                min="1"
                step="1"
                value={data.english.readingDailyArticles}
                onChange={(event) =>
                  updateSetting("english.readingDailyArticles", event.target.value)
                }
              />
            </Field>
            <Field label="每周运动次数">
              <input
                type="number"
                min="1"
                value={data.workouts.weeklyGoal}
                onChange={(event) => updateSetting("workouts.weeklyGoal", event.target.value)}
              />
            </Field>
            <Field label="每周运动分钟">
              <input
                type="number"
                min="30"
                step="30"
                value={data.workouts.minuteGoal}
                onChange={(event) => updateSetting("workouts.minuteGoal", event.target.value)}
              />
            </Field>
            <Field label="当前考试">
              <select
                value={data.exams.active}
                onChange={(event) => updateSetting("exams.active", event.target.value)}
              >
                <option value="IELTS">IELTS 雅思</option>
                <option value="CET-6">CET-6 六级</option>
              </select>
            </Field>
            <Field label="考试规划">
              <input
                value={
                  data.exams.planningEnabled
                    ? `每周 ${data.exams.vocabWeeklyGoal} 词`
                    : "2027 年 2 月出分后启用"
                }
                disabled
              />
            </Field>
          </div>
        </div>

        <div className="settings-section">
          <h3>AI 计划生成</h3>
          <div className="ai-connection-card">
            <div className={`ai-connection-dot ${aiStatus.aiConfigured ? "connected" : ""}`} />
            <div>
              <strong>
                {aiStatus.aiConfigured ? "DeepSeek 已连接" : "当前为本地规划模式"}
              </strong>
              <p>
                {aiStatus.aiConfigured
                  ? `模型：${aiStatus.model}。计划生成会优先调用模型，失败时自动回退到本地规则。`
                  : "在项目环境变量中配置 DeepSeek API Key 后，计划生成会自动切换为模型模式。"}
              </p>
            </div>
            <Pill tone={aiStatus.aiConfigured ? "teal" : "neutral"}>
              {aiStatus.aiConfigured ? "在线" : "本地"}
            </Pill>
          </div>
          <div className="env-hint">
            <span>DEEPSEEK_API_KEY</span>
            <span>DEEPSEEK_MODEL</span>
            <span>DEEPSEEK_BASE_URL</span>
          </div>
        </div>

        <div className="settings-section">
          <h3>数据说明</h3>
          <p className="settings-copy">
            待办、英语、考试、运动、复盘和收藏数据均保存在浏览器 localStorage。清理浏览器站点数据会删除这些记录。
          </p>
        </div>
      </Modal>

      <CloudSyncModal
        open={cloudOpen}
        onClose={() => setCloudOpen(false)}
        cloud={cloud}
        data={data}
        setData={setData}
      />
    </div>
  );
}
