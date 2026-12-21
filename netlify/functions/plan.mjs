function extractJson(content) {
  const cleaned = String(content || "")
    .replace(/^```json\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first === -1 || last === -1) throw new Error("Model returned no JSON object");
  return JSON.parse(cleaned.slice(first, last + 1));
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { Allow: "POST", "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Method not allowed" }),
    };
  }

  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "local",
        message: "未配置 DeepSeek API，当前显示本地规则生成计划。",
      }),
    };
  }

  const baseUrl = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").replace(
    /\/$/,
    "",
  );
  const model = process.env.DEEPSEEK_MODEL || "deepseek-chat";
  let metrics = {};
  try {
    metrics = event.body ? JSON.parse(event.body) : {};
  } catch {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Invalid JSON body" }),
    };
  }
  const prompt = `
你是研究生的学习与科研规划助手。请根据下面的真实周数据生成下一周可执行计划。
只输出 JSON，不要输出 Markdown。JSON 结构必须为：
{
  "summary": "80字以内总结",
  "focus": ["三个本周重点"],
  "week": [
    {"day": "周一", "theme": "主题", "tasks": ["任务1", "任务2"]},
    {"day": "周二", "theme": "主题", "tasks": ["任务1", "任务2"]},
    {"day": "周三", "theme": "主题", "tasks": ["任务1", "任务2"]},
    {"day": "周四", "theme": "主题", "tasks": ["任务1", "任务2"]},
    {"day": "周五", "theme": "主题", "tasks": ["任务1", "任务2"]},
    {"day": "周六", "theme": "主题", "tasks": ["任务1", "任务2"]},
    {"day": "周日", "theme": "复盘与恢复", "tasks": ["复盘", "轻量学习"]}
  ],
  "checkpoints": ["三个可量化检查点"],
  "risks": ["两个风险提醒"]
}
数据：${JSON.stringify(metrics).slice(0, 12000)}
要求：任务具体、单日总量克制、兼顾每日口语/外刊、运动和复盘；根据 competitions 中的状态、比赛日期和备赛阶段加入真实竞赛任务，不能只泛泛写“准备竞赛”；不要虚构用户数据。
如果 examPlanningEnabled 为 false，不要生成任何雅思、四六级、考试专项或考试词汇任务；考试模块只保留为日志中的预留状态。
`.trim();

  try {
    const aiResponse = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "你只输出可供程序解析的 JSON。",
          },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!aiResponse.ok) {
      const detail = await aiResponse.text();
      throw new Error(`DeepSeek returned ${aiResponse.status}: ${detail.slice(0, 300)}`);
    }
    const result = await aiResponse.json();
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "deepseek",
        model,
        plan: extractJson(result?.choices?.[0]?.message?.content),
      }),
    };
  } catch (error) {
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "local",
        message: `DeepSeek 调用失败，已保留本地计划：${error.message}`,
      }),
    };
  }
}
