import { getLiveFeeds } from "../server/feeds-core.mjs";

export default async function handler(_request, response) {
  try {
    const feeds = await getLiveFeeds();
    response.setHeader(
      "Cache-Control",
      "public, max-age=900, stale-while-revalidate=86400",
    );
    response.status(200).json({ ...feeds, stale: false });
  } catch (error) {
    response.setHeader("Cache-Control", "no-store");
    response.status(200).json({
      items: [],
      refreshedAt: new Date().toISOString(),
      fallback: true,
      partial: true,
      stale: false,
      sources: [],
      message: error.message,
    });
  }
}
