import { getStore } from "@netlify/blobs";
import { getLiveFeeds } from "../../server/feeds-core.mjs";

const CACHE_KEY = "daily-feeds";
const STORE_NAME = "research-workbench";
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
const PUBLIC_CACHE = "public, max-age=900, stale-while-revalidate=86400";

function beijingDayKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() + BEIJING_OFFSET_MS).toISOString().slice(0, 10);
}

function jsonResponse(payload, { cacheStatus, force = false } = {}) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": force ? "no-store" : PUBLIC_CACHE,
      ...(cacheStatus ? { "X-Workbench-Feed-Cache": cacheStatus } : {}),
    },
  });
}

function getFeedStore() {
  try {
    return getStore({ name: STORE_NAME, consistency: "strong" });
  } catch (error) {
    console.error("Feed cache store unavailable:", error);
    return null;
  }
}

async function readCachedFeeds(store) {
  if (!store) return null;
  try {
    const cached = await store.get(CACHE_KEY, { type: "json" });
    return cached && Array.isArray(cached.items) ? cached : null;
  } catch (error) {
    console.error("Unable to read feed cache:", error);
    return null;
  }
}

async function writeCachedFeeds(store, feeds) {
  if (!store || !feeds?.items?.length) return;
  try {
    await store.setJSON(CACHE_KEY, feeds);
  } catch (error) {
    console.error("Unable to write feed cache:", error);
  }
}

function staleCache(cached, cause) {
  const reason =
    cause instanceof Error && cause.message
      ? cause.message
      : "本次实时抓取失败";
  return {
    ...cached,
    stale: true,
    partial: true,
    sources: (cached.sources || []).map((source) => ({
      ...source,
      status: source.status === "ok" ? "stale" : source.status,
      message:
        source.status === "ok"
          ? `${reason}，当前显示上次缓存`
          : source.message,
    })),
  };
}

export default async function feedHandler(request) {
  const url = new URL(request?.url || "https://local/api/feeds");
  const force = url.searchParams.get("force") === "1";
  const store = getFeedStore();
  const cached = await readCachedFeeds(store);
  const cacheIsToday =
    cached?.refreshedAt &&
    beijingDayKey(cached.refreshedAt) === beijingDayKey();

  if (cacheIsToday && !force) {
    return jsonResponse({ ...cached, stale: false }, { cacheStatus: "hit" });
  }

  let live = null;
  let refreshError = null;
  try {
    live = await getLiveFeeds();
  } catch (error) {
    refreshError = error;
    console.error("Feed refresh failed:", error);
  }

  if (live?.items?.length) {
    const payload = { ...live, stale: false };
    await writeCachedFeeds(store, payload);
    return jsonResponse(payload, {
      cacheStatus: "refreshed",
      force,
    });
  }

  if (cached) {
    return jsonResponse(staleCache(cached, refreshError || live), {
      cacheStatus: "stale",
      force,
    });
  }

  return jsonResponse(
    live || {
      items: [],
      refreshedAt: new Date().toISOString(),
      fallback: true,
      partial: true,
      stale: false,
      sources: [],
    },
    {
      cacheStatus: "miss",
      force,
    },
  );
}
