# 研途 AI 工作台

面向研究生日常的个人工作台，包含每日待办、英语学习、雅思/四六级训练、运动、复盘、资讯与论文推荐、周计划生成。

运动模块内置个人减脂塑形模板：3 个上肢日 + 1 个腿日 + 周二游泳课，包含动作、组数、次数、有氧和恢复规则。

英语学习分为口语练习和外刊阅读，每日目标分别是 15 分钟和精读 1 篇；雅思/CET-6 页面保留为出分后的备考入口。

考试模块目前处于封存状态：等待 2027 年 2 月出分后再启用，当前不记录进度，也不会进入每日或每周计划。

竞赛模块内置第十八届蓝桥杯数据分析与可视化备赛计划，并支持继续添加其他竞赛、状态、目标、日期和官方链接。

阅读与博客模块提供读物和博客推荐，支持自动加入或手动填写当天阅读计划、完成勾选和本地保存。

## 运行

```powershell
npm.cmd install
npm.cmd run dev
```

浏览器打开 `http://127.0.0.1:5173`。

## 桌面启动

桌面快捷方式“研途 AI 工作台”会调用 `launch-workbench.ps1`：如果服务尚未运行，就在后台启动，然后用 Chrome 的独立应用窗口打开工作台。

生产构建：

```powershell
npm.cmd run build
npm.cmd start
```

## 数据存储

待办、学习记录、考试分数、运动、复盘和收藏默认保存在浏览器 `localStorage` 中，不依赖数据库。

## iPad 与局域网访问

电脑和 iPad 连接同一 Wi-Fi 后，先启动工作台，再在 iPad Safari 打开：

```text
http://电脑局域网IP:5173
```

可通过 Safari 的“分享 → 添加到主屏幕”安装为独立页面。电脑需要保持开机并运行工作台；不同设备使用各自的浏览器本地数据，当前不会自动跨设备同步。

## 接入 DeepSeek

项目支持 OpenAI 兼容的 DeepSeek 接口。根目录创建 `.env`，配置：

```env
DEEPSEEK_API_KEY=your_key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

未配置密钥时，周计划使用本地规则生成；模型调用失败时也会自动回退到本地计划。

## Supabase 云同步

校外跨设备同步使用 Supabase：

1. 创建 Supabase 项目。
2. 在 SQL Editor 执行 `supabase/schema.sql`。
3. 在工作台点击顶部“开启云同步”。
4. 填写 Project URL 与 Publishable key（`sb_publishable_...`），注册或登录账号。

登录后，工作台会自动上传本地数据，并通过 Supabase Realtime 拉取其他设备的更新。

云同步使用数据库 revision 检测并发写入。互不冲突的记录会自动合并；同一内容在多台设备被同时修改时，会暂停同步并让用户选择本机或云端冲突字段，同时保留其他可合并修改。云同步窗口也提供工作台 JSON 备份导出和恢复。

## 公网部署

项目包含 `render.yaml`，可部署到 Render Web Service：

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/SCHHHHH-coder/research-ai-workbench)

1. 将项目加入 GitHub 仓库。
2. 在 Render 创建 Blueprint 或 Web Service，连接该仓库。
3. 使用 `npm install && npm run build` 构建，`npm start` 启动。
4. 部署成功后，用 Render 提供的 HTTPS 地址在电脑和 iPad 打开。

登录同一个 Supabase 账号后，各设备会同步到同一份云端数据。

### Netlify 部署

项目也包含 `netlify.toml` 和 `netlify/functions`，已部署在：

`https://research-ai-workbench-219.netlify.app`

Netlify 版本包含静态页面、AI 计划接口、资讯接口和 Supabase 云同步，适合在 iPad 校外访问。

### 自动同步

推送 `main` 分支后，Netlify 会通过 GitHub Webhook 自动构建并发布公网站点。

本地修改可运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\sync-workbench.ps1
```

脚本会依次执行构建、提交变更、推送到 GitHub。Netlify 收到推送后自动上线。

## 当前数据源

- Nature 官方 RSS：科研资讯、新闻与观点文章。
- OpenAlex：从 Nature Human Behaviour、Nature Machine Intelligence、Computers & Education、British Journal of Educational Technology、Journal of Computer Assisted Learning 等精选期刊抓取已发表论文，并明确标记“同行评审”。
- arXiv 官方 API：近期 `cs.HC`、`cs.AI`、`cs.CL` 预印本，页面明确标记“预印本”，不会冒充同行评审论文。

Netlify 定时函数 `daily-feeds` 每天 UTC 00:00（北京时间 08:00）抓取三个来源，并将当日结果写入 Netlify Blobs。页面优先读取当日缓存；手动刷新会强制重新抓取。若实时抓取失败，会显示上次缓存及更新时间并标记“缓存”，不会用静态示例冒充当日内容。
