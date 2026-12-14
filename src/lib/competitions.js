export const competitionStatuses = ["规划中", "备赛中", "报名中", "进行中", "已结束"];

export const BLUEBRIDGE_COMPETITION = {
  id: "bluebridge-18-data-visualization",
  name: "第十八届蓝桥杯",
  shortName: "蓝桥杯",
  track: "人工智能赛 · 数据分析与可视化科目",
  level: "国家级",
  status: "备赛中",
  target: "全国选拔赛奖项",
  registrationDate: "2026-10-08",
  competitionDate: "2027-04-24",
  officialUrl: "https://dasai.lanqiao.cn/notices/846",
  description:
    "依据第十八届蓝桥杯数据分析与可视化科目官方大纲、竞赛规则、附录样题和历年真题资源编排的寒假备赛计划。",
  builtin: true,
  accent: "orange",
  plan: {
    title: "官方大纲与历年真题适配版",
    startDate: "2027-01-15",
    coreEndDate: "2027-02-25",
    endDate: "2027-03-11",
    totalHours: "110-120",
    pdfUrl: "/bluebridge-winter-plan.pdf",
    sourceFiles: [
      {
        label: "官方竞赛大纲",
        url: "https://dasai.lanqiao.cn/notices/846",
      },
      {
        label: "历届真题（第 13 届至今）",
        url: "https://www.lanqiao.cn/courses/67522",
      },
      {
        label: "历届真题（第 1-12 届）",
        url: "https://www.lanqiao.cn/courses/2786",
      },
      {
        label: "第 18 届赛项资源",
        url: "https://www.lanqiao.cn/paths/3361/",
      },
    ],
    scoring: [
      { label: "数据预处理", value: 15, hint: "清洗、类型、去重、结果文件" },
      { label: "数据分析", value: 30, hint: "留存、活跃度、完成度、Top N" },
      { label: "数据可视化", value: 30, hint: "图表类型、横纵轴、xlsx 嵌入" },
      { label: "数据价值挖掘", value: 25, hint: "推荐、聚类、基础模型" },
    ],
    weeks: [
      {
        week: "W1",
        dates: "01/15-01/21",
        title: "Python + NumPy",
        output: "环境核验、数组与向量化练习",
      },
      {
        week: "W2",
        dates: "01/22-01/28",
        title: "数据预处理",
        output: "官方样题 + 真题预处理模块",
      },
      {
        week: "W3",
        dates: "01/29-02/04",
        title: "数据分析与统计",
        output: "官方分析题 + 真题分析模块",
      },
      {
        week: "W4",
        dates: "02/05-02/11",
        title: "数据可视化",
        output: "官方图表题 + 真题可视化模块",
      },
      {
        week: "W5",
        dates: "02/12-02/18",
        title: "数据价值挖掘",
        output: "推荐、聚类与基础模型",
      },
      {
        week: "W6",
        dates: "02/19-02/25",
        title: "样题与真题集成",
        output: "4 小时完整官方样题",
      },
      {
        week: "W7",
        dates: "02/26-03/04",
        title: "全真模拟",
        output: "2 套真题模拟 + 错误分类",
      },
      {
        week: "W8",
        dates: "03/05-03/11",
        title: "稳定性验收",
        output: "2 套真题模拟 + 大纲覆盖",
      },
    ],
    milestones: [
      { date: "2027-01-15", label: "寒假集训开始" },
      { date: "2027-02-06", label: "春节减量日" },
      { date: "2027-02-25", label: "六周核心训练结束" },
      { date: "2027-03-11", label: "八周强化结束" },
      { date: "2027-04-01", label: "复核官网赛程与提交规则" },
      { date: "2027-04-24", label: "预计全国选拔赛，以官网为准" },
    ],
  },
};

export function createCompetitionTemplate(values) {
  return {
    id: `competition-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: values.name,
    shortName: values.name,
    track: values.track || "未填写赛道",
    level: values.level || "其他",
    status: values.status || "规划中",
    target: values.target || "待设置目标",
    registrationDate: values.registrationDate || "",
    competitionDate: values.competitionDate || "",
    officialUrl: values.officialUrl || "",
    description: values.description || "尚未填写竞赛说明。",
    builtin: false,
    accent: values.accent || "blue",
    plan: null,
    createdAt: Date.now(),
  };
}
