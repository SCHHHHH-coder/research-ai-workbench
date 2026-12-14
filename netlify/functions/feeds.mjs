import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: true,
  trimValues: true,
});

const fallbackNews = [
  {
    id: "news-fallback-1",
    type: "news",
    title: "AI 辅助学习正在从问答工具转向过程管理",
    source: "研究趋势",
    publishedAt: "今日",
    summary:
      "新的学习工具不再只回答单次问题，而是持续记录任务、反馈与复盘，帮助使用者形成可调整的学习节奏。",
    tags: ["AI", "学习科学"],
    url: "https://www.nature.com/nature.rss",
  },
  {
    id: "news-fallback-2",
    type: "news",
    title: "短时高频训练更适合持续性语言学习",
    source: "学习方法",
    publishedAt: "今日",
    summary:
      "将听力、词汇和输出练习拆成短时段，并在同一周内重复回访，通常比一次性长时间学习更容易保持。",
    tags: ["英语", "习惯"],
    url: "https://www.sciencedaily.com/rss/top/science.xml",
  },
];

const fallbackPapers = [
  {
    id: "paper-fallback-1",
    type: "paper",
    title: "Self-Regulated Learning with Generative AI: A Process-Oriented View",
    source: "arXiv",
    publishedAt: "近期论文",
    summary:
      "关注生成式 AI 如何支持目标设定、过程监控与反思，而不是只承担答案生成的角色。",
    tags: ["AI", "教育技术"],
    url: "https://export.arxiv.org/",
  },
  {
    id: "paper-fallback-2",
    type: "paper",
    title: "Designing Personal Dashboards for Sustained Knowledge Work",
    source: "arXiv",
    publishedAt: "近期论文",
    summary:
      "从信息密度、任务回流和反馈频率三个角度讨论个人仪表盘如何真正促进长期知识工作。",
    tags: ["HCI", "个人知识管理"],
    url: "https://export.arxiv.org/",
  },
  {
    id: "paper-fallback-3",
    type: "paper",
    title: "Retrieval-Augmented Recommendation for Research Reading",
    source: "arXiv",
    publishedAt: "近期论文",
    summary:
      "结合研究方向、阅读历史和摘要内容做论文推荐，降低跨领域检索中的信息噪声。",
    tags: ["推荐系统", "科研"],
    url: "https://export.arxiv.org/",
  },
];

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function textValue(value) {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") return value["#text"] || "";
  return "";
}

function stripHtml(value = "") {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function shortText(value, max = 180) {
  const clean = stripHtml(value);
  return clean.length > max ? `${clean.slice(0, max)}...` : clean;
}

async function fetchWithTimeout(url, timeout = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "ResearchWorkbench/0.1 (personal dashboard)",
        Accept: "application/rss+xml, application/atom+xml, text/xml, */*",
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNews() {
  const response = await fetchWithTimeout("https://www.nature.com/nature.rss");
  if (!response.ok) throw new Error(`News feed returned ${response.status}`);
  const parsed = parser.parse(await response.text());
  const items = asArray(parsed?.rss?.channel?.item).slice(0, 4);
  return items.map((item, index) => ({
    id: `nature-${index}-${textValue(item.guid) || textValue(item.link)}`,
    type: "news",
    title: stripHtml(textValue(item.title)),
    source: "Nature",
    publishedAt: textValue(item.pubDate) || "最新",
    summary: shortText(textValue(item.description)),
    tags: ["科研", "国际资讯"],
    url: textValue(item.link),
  }));
}

async function fetchPapers() {
  const query = new URLSearchParams({
    search_query: "cat:cs.HC OR cat:cs.AI OR cat:cs.CL",
    start: "0",
    max_results: "6",
    sortBy: "submittedDate",
    sortOrder: "descending",
  });
  const response = await fetchWithTimeout(
    `https://export.arxiv.org/api/query?${query.toString()}`,
  );
  if (!response.ok) throw new Error(`Paper feed returned ${response.status}`);
  const parsed = parser.parse(await response.text());
  const entries = asArray(parsed?.feed?.entry).slice(0, 6);
  return entries.map((entry, index) => {
    const link = asArray(entry.link).find((item) => item?.["@_rel"] === "alternate");
    const categories = asArray(entry.category)
      .slice(0, 2)
      .map((item) => item?.["@_term"])
      .filter(Boolean);
    return {
      id: `arxiv-${index}-${textValue(entry.id)}`,
      type: "paper",
      title: stripHtml(textValue(entry.title)),
      source: "arXiv",
      publishedAt: textValue(entry.published) || "最新",
      summary: shortText(textValue(entry.summary), 220),
      tags: categories.length ? categories : ["preprint"],
      url: link?.["@_href"] || textValue(entry.id),
    };
  });
}

export async function handler() {
  const [news, papers] = await Promise.allSettled([fetchNews(), fetchPapers()]);
  const liveNews = news.status === "fulfilled" ? news.value : [];
  const livePapers = papers.status === "fulfilled" ? papers.value : [];
  const newsItems =
    liveNews.length >= 2 ? liveNews : [...liveNews, ...fallbackNews].slice(0, 4);
  const paperItems =
    livePapers.length >= 2 ? livePapers : [...livePapers, ...fallbackPapers].slice(0, 6);

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [...newsItems, ...paperItems],
      refreshedAt: new Date().toISOString(),
      fallback:
        news.status === "rejected" ||
        papers.status === "rejected" ||
        liveNews.length < 2 ||
        livePapers.length < 2,
    }),
  };
}
