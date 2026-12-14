export async function handler() {
  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      aiConfigured: Boolean(process.env.DEEPSEEK_API_KEY),
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
      mode: process.env.DEEPSEEK_API_KEY ? "deepseek" : "local",
    }),
  };
}
