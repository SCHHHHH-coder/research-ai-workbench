const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

export const DEFAULT_FEED_SOURCES = [
  {
    id: "nature",
    name: "Nature",
    url: "https://www.nature.com/nature.rss",
    description: "Nature 官方 RSS（研究、新闻与观点）",
    status: "pending",
    count: 0,
    message: "",
  },
  {
    id: "openalex",
    name: "OpenAlex",
    url: "https://openalex.org/",
    description: "精选 AI、教育与语言类权威期刊论文，含 DOI",
    status: "pending",
    count: 0,
    message: "",
  },
  {
    id: "arxiv",
    name: "arXiv",
    url: "https://export.arxiv.org/",
    description: "官方 API；条目为预印本，未经同行评审",
    status: "pending",
    count: 0,
    message: "",
  },
];

export function beijingDayKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() + BEIJING_OFFSET_MS).toISOString().slice(0, 10);
}

export function isFeedFresh(refreshedAt) {
  return Boolean(refreshedAt) && beijingDayKey(refreshedAt) === beijingDayKey();
}

function itemKey(item) {
  return item?.title?.trim().toLowerCase() || item?.id || "";
}

export function applyFeedResult(current, result) {
  const previousItems = Array.isArray(current.feed?.items)
    ? current.feed.items
    : [];
  const incomingItems = Array.isArray(result?.items) ? result.items : [];
  const savedByTitle = new Map(
    previousItems
      .filter((item) => item.saved)
      .map((item) => [itemKey(item), item]),
  );
  const incomingTitles = new Set();
  const mergedItems = incomingItems.map((item) => {
    const key = itemKey(item);
    incomingTitles.add(key);
    return {
      ...item,
      saved: Boolean(item.saved || savedByTitle.has(key)),
    };
  });

  for (const savedItem of savedByTitle.values()) {
    if (!incomingTitles.has(itemKey(savedItem))) {
      mergedItems.push({ ...savedItem, saved: true, archived: true });
    }
  }

  return {
    ...current,
    feed: {
      ...current.feed,
      items: mergedItems,
      refreshedAt: result?.refreshedAt || current.feed?.refreshedAt || null,
      fallback: Boolean(result?.fallback),
      partial: Boolean(result?.partial),
      stale: Boolean(result?.stale),
      sources: result?.sources?.length
        ? result.sources
        : current.feed?.sources || [],
    },
  };
}

export function mergeFeedState(currentFeed = {}, remoteFeed = {}) {
  const currentItems = Array.isArray(currentFeed.items) ? currentFeed.items : [];
  const remoteItems = Array.isArray(remoteFeed.items) ? remoteFeed.items : [];
  const currentTime = Date.parse(currentFeed.refreshedAt || "") || 0;
  const remoteTime = Date.parse(remoteFeed.refreshedAt || "") || 0;
  const newer = remoteTime >= currentTime ? remoteFeed : currentFeed;
  const items = Array.isArray(newer.items) ? [...newer.items] : [];

  const savedByTitle = new Map();
  for (const item of [...currentItems, ...remoteItems]) {
    if (item.saved) savedByTitle.set(itemKey(item), item);
  }

  const existingTitles = new Set();
  const mergedItems = items.map((item) => {
    const key = itemKey(item);
    existingTitles.add(key);
    return {
      ...item,
      saved: Boolean(item.saved || savedByTitle.has(key)),
    };
  });
  for (const savedItem of savedByTitle.values()) {
    if (!existingTitles.has(itemKey(savedItem))) {
      mergedItems.push({ ...savedItem, saved: true, archived: true });
    }
  }

  return {
    ...currentFeed,
    ...remoteFeed,
    ...newer,
    items: mergedItems,
    interests: [
      ...new Set([
        ...(currentFeed.interests || []),
        ...(remoteFeed.interests || []),
      ]),
    ].slice(0, 8),
  };
}
