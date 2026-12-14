import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ExternalLink,
  Newspaper,
  Plus,
  RefreshCw,
  Rss,
  Sparkles,
  X,
} from "lucide-react";
import { EmptyState, PageHeader, Pill, SectionTitle, StatBlock } from "../components/ui";
import { formatShortDate, formatShortDateTime } from "../lib/date";

export default function Resources({ data, setData }) {
  const [tab, setTab] = useState("all");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [interest, setInterest] = useState("");

  const items = data.feed.items;
  const paperCount = items.filter((item) => item.type === "paper").length;
  const newsCount = items.filter((item) => item.type === "news").length;
  const savedCount = items.filter((item) => item.saved).length;

  const shownItems = useMemo(() => {
    if (tab === "saved") return items.filter((item) => item.saved);
    if (tab === "news") return items.filter((item) => item.type === "news");
    if (tab === "paper") return items.filter((item) => item.type === "paper");
    return items;
  }, [items, tab]);

  async function refreshFeeds() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/feeds");
      if (!response.ok) throw new Error(`刷新失败：${response.status}`);
      const result = await response.json();
      setData((current) => {
        const savedMap = new Map(
          current.feed.items
            .filter((item) => item.saved)
            .map((item) => [item.title, item.saved]),
        );
        return {
          ...current,
          feed: {
            ...current.feed,
            items: result.items.map((item) => ({
              ...item,
              saved: savedMap.get(item.title) || false,
            })),
            refreshedAt: result.refreshedAt,
            fallback: result.fallback,
          },
        };
      });
      setMessage(result.fallback ? "部分数据源暂时不可用，已保留可读的备用推荐。" : "资讯与论文已刷新。");
    } catch (error) {
      setMessage(`${error.message}，当前内容保持不变。`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const lastRefresh = data.feed.refreshedAt
      ? new Date(data.feed.refreshedAt).getTime()
      : 0;
    if (!lastRefresh || Date.now() - lastRefresh > 12 * 60 * 60 * 1000) {
      refreshFeeds();
    }
  }, []);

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

  return (
    <div className="view">
      <PageHeader
        eyebrow="DAILY INPUT"
        title="资讯与论文推荐"
        description="每天只保留少量高质量输入。保存感兴趣的内容，周计划会提醒你安排精读。"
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
          hint="来自公开研究资讯源"
          icon={Newspaper}
          accent="teal"
        />
        <StatBlock
          label="论文推荐"
          value={`${paperCount} 篇`}
          hint="按近期提交时间抓取"
          icon={BookOpen}
          accent="blue"
        />
        <StatBlock
          label="已收藏"
          value={`${savedCount} 条`}
          hint="收藏后会进入阅读提醒"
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
                ? `更新于 ${formatShortDateTime(data.feed.refreshedAt)}`
                : "尚未刷新"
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
          {message ? <div className="inline-message">{message}</div> : null}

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
                        {item.type === "paper" ? "论文" : "资讯"}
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
            <div className="source-row">
              <span className="source-dot active" />
              <div>
                <strong>Nature RSS</strong>
                <p>科研与国际资讯</p>
              </div>
              <Pill tone="teal">在线</Pill>
            </div>
            <div className="source-row">
              <span className="source-dot active" />
              <div>
                <strong>arXiv API</strong>
                <p>cs.AI · cs.CL · cs.HC</p>
              </div>
              <Pill tone="blue">在线</Pill>
            </div>
            <div className="source-row">
              <span className="source-dot standby" />
              <div>
                <strong>个性化检索</strong>
                <p>等待进一步配置</p>
              </div>
              <Pill tone="neutral">待定</Pill>
            </div>
            <a
              className="source-link"
              href="https://export.arxiv.org/"
              target="_blank"
              rel="noreferrer"
            >
              打开 arXiv <ExternalLink size={14} />
            </a>
          </section>

          <section className="panel ai-source-note">
            <Sparkles size={20} />
            <div>
              <strong>自动刷新</strong>
              <p>工作台会在打开页面时检查推荐更新，并在 12 小时后重新抓取。</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
