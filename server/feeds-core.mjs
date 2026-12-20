import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: true,
  trimValues: true,
});

const SOURCE_DEFINITIONS = [
  {
    id: "nature",
    name: "Nature",
    url: "https://www.nature.com/nature.rss",
    description: "Nature 官方 RSS（研究、新闻与观点）",
  },
  {
    id: "openalex",
    name: "OpenAlex",
    url: "https://openalex.org/",
    description: "精选 AI、教育与语言类权威期刊论文，含 DOI",
  },
  {
    id: "arxiv",
    name: "arXiv",
    url: "https://export.arxiv.org/",
    description: "官方 API；条目为预印本，未经同行评审",
  },
];

const OPENALEX_CURATED_SOURCE_IDS = [
  "S2764866340", // Nature Human Behaviour
  "S2912241403", // Nature Machine Intelligence
  "S4210172634", // Computers & Education
  "S4210183364", // Computers and Education: Artificial Intelligence
  "S110346167", // British Journal of Educational Technology
  "S171267539", // International Journal of Artificial Intelligence in Education
  "S5743915", // Journal of Computer Assisted Learning
  "S204030396", // Computers in Human Behavior
  "S86672399", // Language Learning & Technology
  "S9731383", // Research Policy
  "S4210198061", // Patterns
];

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function textValue(value) {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object") return String(value["#text"] || "");
  return "";
}

function decodeEntities(value = "") {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function stripHtml(value = "") {
  return decodeEntities(
    String(value)
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

function shortText(value, max = 220) {
  const clean = stripHtml(value);
  return clean.length > max ? `${clean.slice(0, max)}...` : clean;
}

function isoDateOffset(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function fetchBodyWithTimeout(url, options = {}, timeout = 9000, mode = "text") {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const { signal: outerSignal, ...fetchOptions } = options;
    if (outerSignal?.aborted) {
      controller.abort();
    } else if (outerSignal) {
      outerSignal.addEventListener("abort", () => controller.abort(), {
        once: true,
      });
    }
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        "User-Agent": "ResearchWorkbench/0.2 (personal research dashboard)",
        ...fetchOptions.headers,
      },
    });
    const data =
      mode === "json" ? await response.json() : await response.text();
    return { response, data };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNature() {
  const { response, data: xml } = await fetchBodyWithTimeout(SOURCE_DEFINITIONS[0].url, {
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml, */*",
    },
  });
  if (!response.ok) throw new Error(`Nature RSS returned ${response.status}`);
  const parsed = parser.parse(xml);
  const root = parsed["rdf:RDF"] || parsed.rss || {};
  const channel = root.channel || {};
  const items = asArray(root.item || channel.item);

  return items
    .map((item, index) => {
      const title = stripHtml(textValue(item.title || item["dc:title"]));
      const url =
        textValue(item.link || item["prism:url"] || item["@_rdf:about"]) || "";
      const author = asArray(item["dc:creator"]).map(textValue).filter(Boolean);
      const date = textValue(item["dc:date"] || item.pubDate);
      const content = textValue(item["content:encoded"] || item.description);
      const doi = textValue(item["prism:doi"] || item["dc:identifier"]);
      return {
        id: `nature-${index}-${doi || url}`,
        type: "news",
        title,
        source: "Nature · 官方 RSS",
        publishedAt: date || "最新",
        summary: shortText(content),
        tags: ["Nature", author[0] ? author[0] : "科研资讯"].filter(Boolean),
        url,
        saved: false,
      };
    })
    .filter(
      (item) =>
        item.title &&
        item.url &&
        !/^(Author Correction|Publisher Correction|Retraction Note|Correction to)/i.test(
          item.title,
        ),
    )
    .slice(0, 8);
}

function abstractFromInvertedIndex(index) {
  if (!index || typeof index !== "object") return "";
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of asArray(positions)) {
      words[position] = word;
    }
  }
  return words.filter(Boolean).join(" ");
}

async function fetchOpenAlex() {
  const fromDate = isoDateOffset(-30);
  const toDate = isoDateOffset(0);
  const query = new URLSearchParams({
    filter: [
      `from_publication_date:${fromDate}`,
      `to_publication_date:${toDate}`,
      "type:article",
      "has_abstract:true",
      "is_retracted:false",
      `primary_location.source.id:${OPENALEX_CURATED_SOURCE_IDS.join("|")}`,
    ].join(","),
    sort: "publication_date:desc",
    "per-page": "24",
  });
  const { response, data: result } = await fetchBodyWithTimeout(
    `https://api.openalex.org/works?${query.toString()}`,
    { headers: { Accept: "application/json" } },
    9000,
    "json",
  );
  if (!response.ok) throw new Error(`OpenAlex returned ${response.status}`);
  const today = toDate;

  return asArray(result.results)
    .filter(
      (work) =>
        work?.title &&
        work?.publication_date &&
        work.publication_date <= today,
    )
    .slice(0, 6)
    .map((work) => {
      const journal = work.primary_location?.source?.display_name;
      const field = work.primary_topic?.field?.display_name;
      const domain = work.primary_topic?.domain?.display_name;
      const abstract = abstractFromInvertedIndex(work.abstract_inverted_index);
      const url =
        work.doi ||
        work.primary_location?.landing_page_url ||
        work.open_access?.oa_url ||
        work.id;
      return {
        id: `openalex-${work.id}`,
        type: "paper",
        title: stripHtml(work.title),
        source: `OpenAlex · ${journal || "已发表论文"}`,
        publishedAt: work.publication_date,
        summary:
          shortText(abstract, 240) ||
          `已发表期刊论文${field ? `，研究方向：${field}` : ""}。`,
        tags: [
          ...new Set(
            [
              field,
              domain,
              "同行评审",
              work.open_access?.is_oa ? "开放获取" : "",
            ].filter(Boolean),
          ),
        ],
        url,
        saved: false,
      };
    });
}

async function loadArxiv(baseUrl, signal) {
  const query = new URLSearchParams({
    search_query: "cat:cs.HC OR cat:cs.AI OR cat:cs.CL",
    start: "0",
    max_results: "8",
    sortBy: "submittedDate",
    sortOrder: "descending",
  });
  const { response, data: xml } = await fetchBodyWithTimeout(
    `${baseUrl}/api/query?${query.toString()}`,
    {
      headers: { Accept: "application/atom+xml, application/xml, text/xml" },
      signal,
    },
    8500,
  );
  if (!response.ok) throw new Error(`arXiv API returned ${response.status}`);
  const parsed = parser.parse(xml);
  const entries = asArray(parsed?.feed?.entry).slice(0, 6);
  if (!entries.length) throw new Error("arXiv API returned 0 entries");
  return entries;
}

async function fetchArxiv() {
  const controllers = [new AbortController(), new AbortController()];
  let entries;
  try {
    entries = await Promise.any([
      loadArxiv("https://export.arxiv.org", controllers[0].signal),
      loadArxiv("https://arxiv.org", controllers[1].signal),
    ]);
  } catch (error) {
    const reasons = (error.errors || [])
      .map((item) => item.message)
      .filter(Boolean)
      .join("; ");
    throw new Error(`arXiv API unavailable${reasons ? `: ${reasons}` : ""}`);
  } finally {
    controllers.forEach((controller) => controller.abort());
  }
  return entries.map((entry, index) => {
    const link = asArray(entry.link).find((item) => item?.["@_rel"] === "alternate");
    const categories = asArray(entry.category)
      .slice(0, 2)
      .map((item) => item?.["@_term"])
      .filter(Boolean);
    const id = textValue(entry.id);
    return {
      id: `arxiv-${index}-${id}`,
      type: "paper",
      title: stripHtml(textValue(entry.title)),
      source: "arXiv · 预印本",
      publishedAt: textValue(entry.published) || "最新",
      summary: shortText(textValue(entry.summary), 240),
      tags: [...categories, "预印本"],
      url: link?.["@_href"] || id,
      saved: false,
    };
  });
}

async function settleSource(definition, loader) {
  try {
    const items = await loader();
    if (!items.length) throw new Error("数据源返回 0 条内容");
    return {
      status: "ok",
      items,
      source: {
        ...definition,
        status: "ok",
        count: items.length,
        message: "",
      },
    };
  } catch (error) {
    return {
      status: "error",
      items: [],
      source: {
        ...definition,
        status: "error",
        count: 0,
        message: error.message,
      },
    };
  }
}

export async function getLiveFeeds() {
  const results = await Promise.all([
    settleSource(SOURCE_DEFINITIONS[0], fetchNature),
    settleSource(SOURCE_DEFINITIONS[1], fetchOpenAlex),
    settleSource(SOURCE_DEFINITIONS[2], fetchArxiv),
  ]);

  const limits = [5, 4, 5];
  const selected = results.map((result, index) =>
    result.items.slice(0, limits[index]),
  );
  const nature = selected[0];
  const openAlex = selected[1];
  const arxiv = selected[2];
  const items = [...nature, ...openAlex, ...arxiv];
  const failedSources = results.filter((result) => result.status === "error");

  return {
    items,
    refreshedAt: new Date().toISOString(),
    fallback: items.length === 0,
    partial: failedSources.length > 0,
    sources: results.map((result, index) => ({
      ...result.source,
      count: selected[index].length,
    })),
  };
}

export { SOURCE_DEFINITIONS };
