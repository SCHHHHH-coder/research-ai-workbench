import { useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Newspaper,
  Plus,
  RefreshCw,
  Rss,
  Sparkles,
  X,
} from "lucide-react";
import { EmptyState, PageHeader, Pill, SectionTitle, StatBlock } from "../components/ui";
import { formatShortDate, formatShortDateTime } from "../lib/date";
import { applyFeedResult, DEFAULT_FEED_SOURCES } from "../lib/feeds";

const SOURCE_STATUS = {
  ok: { dot: "active", label: (source) => `在线 · ${source.count || 0}`, tone: "teal" },
  stale: { dot: "standby", label: (source) => `缓存 · ${source.count || 0}`, tone: "orange" },
  error: { dot: "error", label: () => "异常", tone: "orange" },
  pending: { dot: "standby", label: () => "等待", tone: "neutral" },
};

export default function Resources({ data, setData }) {
  const [tab, setTab] = useState("all");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [interest, setInterest] = useState("");

  const items = data.feed.items || [];
  const dailyItems = items.filter((item) => !item.archived);
  const sources = data.feed.sources?.length
    ? data.feed.sources
    : DEFAULT_FEED_SOURCES;
  const paperCount = dailyItems.filter((item) => item.type === "paper").length;
  const newsCount = dailyItems.filter((item) => item.type === "news").length;
  const savedCount = items.filter((item) => item.saved).length;

  const shownItems =
    tab === "saved"
      ? items.filter((item) => item.saved)
      : tab === "news"
        ? dailyItems.filter((item) => item.type === "news")
        : tab === "paper"
          ? dailyItems.filter((item) => item.type === "paper")
          : dailyItems;

  async function refreshFeeds() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/feeds?force=1", { cache: "no-store" });
      if (!response.ok) throw new Error(`刷新失败：${response.status}`);
      const result = await response.json();
      setData((current) => applyFeedResult(current, result));
      if (result.stale) {
        setMessage(
          `本次实时抓取失败，当前显示 ${formatShortDateTime(result.refreshedAt)} 的上次缓存。`,
        );
      } else if (result.fallback || !result.items?.length) {
        setMessage("本次没有获取到可用的今日内容，请稍后重试。");
      } else if (result.partial) {
        setMessage("部分数据源暂时不可用，已显示其余可靠来源的今日内容。");
      } else {
        setMessage("今日权威来源已更新。");
      }
    } catch (error) {
      setMessage(`${error.message}，当前内容保持不变。`);
    } finally {
      setLoading(false);
    }
  }

  function toggleSaved(id) {
    setData((current) => ({
      ...current,
      feed: {
        ...current.feed,
        items: current.feed.items.map((item) =>
          item.id === id ? { ...item, saved: !item.saved } : item,
        ),
      },
    }));
  }

  function addInterest(event) {
    event.preventDefault();
    const value = interest.trim();
    if (!value) return;
    setData((current) => ({
      ...current,
      feed: {
        ...current.feed,
        interests: [...new Set([...current.feed.interests, value])].slice(0, 8),
      },
    }));
    setInterest("");
  }

  function removeInterest(value) {
    setData((current) => ({
      ...current,
      feed: {
        ...current.feed,
        interests: current.feed.interests.filter((item) => item !== value),
      },
    }));
  }

  const automaticMessage = data.feed.stale
    ? `本次实时抓取失败，当前显示 ${formatShortDateTime(data.feed.refreshedAt)} 的上次缓存。`
    : data.feed.fallback
      ? "当前没有获取到可用的今日内容，请稍后手动刷新。"
      : data.feed.partial
        ? "部分数据源暂时不可用，已显示其余可靠来源的今日内容。"
        : "";
  const statusMessage = message || automaticMessage;

  return (
    <div className="view">
      <PageHeader
        eyebrow="DAILY INPUT"
        title="资讯与论文推荐"
        description="数据来自 Nature 官方 RSS、OpenAlex 精选权威期刊和 arXiv 官方 API；arXiv 条目会明确标为预印本。"
        actions={
          <button
            className="button button-primary"
            type="button"
            onClick={refreshFeeds}
            disabled={loading}
          >
            <RefreshCw size={17} className={loading ? "spin" : ""} />
            {loading ? "正在刷新" : "刷新推荐"}
          </button>
        }
      />

      <section className="stat-strip">
        <StatBlock
          label="每日资讯"
          value={`${newsCount} 条`}
          hint="Nature 官方 RSS"
          icon={Newspaper}
          accent="teal"
        />
        <StatBlock
          label="论文推荐"
          value={`${paperCount} 篇`}
          hint="精选期刊 + arXiv 预印本"
          icon={BookOpen}
          accent="blue"
        />
        <StatBlock
          label="已收藏"
          value={`${savedCount} 条`}
          hint="收藏会跨日保留并同步"
          icon={BookmarkCheck}
          accent="orange"
        />
      </section>

      <div className="resources-layout">
        <section className="panel feed-panel">
          <SectionTitle
            title="每日精选"
            description={
              data.feed.refreshedAt
                ? `最近更新：${formatShortDateTime(data.feed.refreshedAt)}${data.feed.stale ? "（缓存）" : ""} · 每日北京时间 08:00 自动更新`
                : "每日北京时间 08:00 自动更新，首次使用会立即抓取"
            }
            action={
              <div className="segmented-control compact">
                {[
                  ["all", "全部"],
                  ["news", "资讯"],
                  ["paper", "论文"],
                  ["saved", "收藏"],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={tab === value ? "active" : ""}
                    onClick={() => setTab(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
          />
          {statusMessage ? <div className="inline-message">{statusMessage}</div> : null}

          {shownItems.length ? (
            <div className="feed-list">
              {shownItems.map((item) => (
                <article className="feed-item" key={item.id}>
                  <div className={`feed-type feed-type-${item.type}`}>
                    {item.type === "paper" ? <BookOpen size={18} /> : <Newspaper size={18} />}
                  </div>
                  <div className="feed-content">
                    <div className="feed-meta">
                      <Pill tone={item.type === "paper" ? "blue" : "teal"}>
                        {item.type === "paper"
                          ? item.tags?.includes("预印本")
                            ? "预印本"
                            : "同行评审"
                          : "资讯"}
                      </Pill>
                      <span>{item.source}</span>
                      <span>{formatShortDate(item.publishedAt)}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.summary}</p>
                    <div className="feed-tags">
                      {item.tags?.slice(0, 4).map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  </div>
                  <div className="feed-actions">
                    <button
                      className={`icon-button ${item.saved ? "saved" : ""}`}
                      type="button"
                      onClick={() => toggleSaved(item.id)}
                      aria-label={item.saved ? "取消收藏" : "收藏"}
                      title={item.saved ? "取消收藏" : "收藏"}
                    >
                      {item.saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                    </button>
                    <a
                      className="icon-button"
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="打开原文"
                      title="打开原文"
                    >
                      <ArrowUpRight size={18} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Bookmark}
              title={tab === "saved" ? "还没有收藏内容" : "当前没有可用推荐"}
              description="点击刷新，或切换其他分类查看。"
            />
          )}
        </section>

        <aside className="resources-side">
          <section className="panel interest-panel">
            <span className="eyebrow">RECOMMENDATION PROFILE</span>
            <h2>推荐兴趣</h2>
            <p>兴趣标签用于后续接入更精确的论文检索，也可以先作为阅读筛选参考。</p>
            <div className="interest-tags">
              {data.feed.interests.map((item) => (
                <button type="button" onClick={() => removeInterest(item)} key={item}>
                  {item} <X size={12} />
                </button>
              ))}
            </div>
            <form className="interest-form" onSubmit={addInterest}>
              <input
                value={interest}
                onChange={(event) => setInterest(event.target.value)}
                placeholder="添加兴趣标签"
              />
              <button className="icon-button" type="submit" aria-label="添加兴趣">
                <Plus size={17} />
              </button>
            </form>
          </section>

          <section className="panel source-panel">
            <SectionTitle title="数据源" action={<Rss size={18} className="section-icon teal" />} />
            {sources.map((source) => {
              const status = SOURCE_STATUS[source.status] || SOURCE_STATUS.pending;
              return (
                <div
                  className="source-row"
                  key={source.id || source.name}
                  title={source.message || source.description}
                >
                  <span className={`source-dot ${status.dot}`} />
                  <div>
                    <strong>
                      <a href={source.url} target="_blank" rel="noreferrer">
                        {source.name}
                      </a>
                    </strong>
                    <p>{source.description}</p>
                    {source.message ? (
                      <p className="source-message">{source.message}</p>
                    ) : null}
                  </div>
                  <Pill tone={status.tone}>{status.label(source)}</Pill>
                </div>
              );
            })}
          </section>

          <section className="panel ai-source-note">
            <Sparkles size={20} />
            <div>
              <strong>每日自动更新</strong>
              <p>Netlify 每天北京时间 08:00 自动抓取并保存当日缓存；手动刷新会立即重新抓取真实来源。</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
