import { getStore } from "@netlify/blobs";
import { getLiveFeeds } from "../../server/feeds-core.mjs";

const CACHE_KEY = "daily-feeds";

export const config = {
  // Netlify cron uses UTC. 00:00 UTC is 08:00 in Asia/Shanghai.
  schedule: "0 0 * * *",
};

export default async function dailyFeeds() {
  const feeds = await getLiveFeeds();

  if (feeds.items.length) {
    try {
      const store = getStore({
        name: "research-workbench",
        consistency: "strong",
      });
      await store.setJSON(CACHE_KEY, {
        ...feeds,
        stale: false,
      });
    } catch (error) {
      console.error("Daily feed cache write failed:", error);
    }
  }

  return new Response(
    JSON.stringify({
      refreshedAt: feeds.refreshedAt,
      items: feeds.items.length,
      partial: feeds.partial,
      fallback: feeds.fallback,
      sources: feeds.sources,
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}
