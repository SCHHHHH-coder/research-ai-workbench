export default function handler(_request, response) {
  response.status(200).json({
    aiConfigured: Boolean(process.env.DEEPSEEK_API_KEY),
    model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
    mode: process.env.DEEPSEEK_API_KEY ? "deepseek" : "local",
  });
}
