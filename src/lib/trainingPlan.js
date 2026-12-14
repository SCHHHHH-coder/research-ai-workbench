export const TRAINING_PLAN_ID = "lean-shape-3-upper-1-leg";

export const TRAINING_PLAN = [
  {
    key: "upper-a",
    day: "周一",
    title: "上肢 A",
    subtitle: "胸 · 背 · 肩 · 手臂 · 腹",
    type: "力量",
    duration: 55,
    intensity: "较高",
    cardio: "力量后爬坡 20-25 分钟",
    exercises: [
      { name: "上斜史密斯推胸", sets: "3 组", reps: "6-10 次" },
      { name: "胸支撑划船或坐姿绳索划船", sets: "3 组", reps: "8-12 次" },
      { name: "器械或史密斯坐姿推肩", sets: "3 组", reps: "8-12 次" },
      { name: "蝴蝶机夹胸", sets: "2 组", reps: "12-15 次" },
      { name: "绳索侧平举", sets: "2 组", reps: "12-15 次" },
      { name: "绳索三头下压", sets: "2 组", reps: "10-15 次" },
      { name: "坐姿哑铃或绳索弯举", sets: "2 组", reps: "10-15 次" },
      { name: "器械坐姿卷腹", sets: "2 组", reps: "12-15 次" },
    ],
  },
  {
    key: "swim",
    day: "周二",
    title: "游泳课",
    subtitle: "有氧 · 技术与肩背耐力",
    type: "游泳",
    duration: 60,
    intensity: "中等",
    cardio: "按课堂要求完成",
    exercises: [
      { name: "游泳课", sets: "1 次", reps: "约 60 分钟" },
      { name: "课后恢复", sets: "按需", reps: "不额外练背" },
    ],
  },
  {
    key: "legs",
    day: "周三",
    title: "腿日",
    subtitle: "腿举 · 臀推 · 腿后侧 · 髋外展 · 小腿",
    type: "力量",
    duration: 50,
    intensity: "较高",
    cardio: "腿日后不加爬坡",
    exercises: [
      { name: "腿举，中脚位", sets: "3 组", reps: "8-12 次" },
      { name: "史密斯或器械臀推", sets: "3 组", reps: "8-12 次" },
      { name: "坐姿腿弯举", sets: "2 组", reps: "10-15 次" },
      { name: "坐姿髋外展", sets: "2 组", reps: "12-15 次" },
      { name: "坐姿提踵或腿举机提踵", sets: "2 组", reps: "12-20 次" },
    ],
  },
  {
    key: "rest-1",
    day: "周四",
    title: "休息",
    subtitle: "恢复 · 可选轻松步行",
    type: "恢复",
    duration: 0,
    intensity: "低",
    cardio: "完全休息；状态好时轻松走 20-30 分钟",
    exercises: [
      { name: "完全休息", sets: "优先", reps: "不安排正式训练" },
      { name: "可选散步", sets: "按状态", reps: "20-30 分钟" },
    ],
  },
  {
    key: "upper-b",
    day: "周五",
    title: "上肢 B",
    subtitle: "背 · 胸 · 肩后束 · 手臂 · 核心",
    type: "力量",
    duration: 55,
    intensity: "较高",
    cardio: "力量后爬坡 20-25 分钟",
    exercises: [
      { name: "宽距高位下拉", sets: "3 组", reps: "8-12 次" },
      { name: "平板器械或史密斯平板推胸", sets: "3 组", reps: "8-12 次" },
      { name: "胸支撑划船或坐姿绳索划船", sets: "3 组", reps: "8-12 次" },
      { name: "反向蝴蝶机", sets: "3 组", reps: "12-15 次" },
      { name: "绳索面拉", sets: "2 组", reps: "12-15 次" },
      { name: "绳索三头下压", sets: "2 组", reps: "10-15 次" },
      { name: "坐姿锤式弯举", sets: "2 组", reps: "10-15 次" },
      { name: "绳索抗旋转推 Pallof Press", sets: "2 组", reps: "每侧 10-12 次" },
    ],
  },
  {
    key: "upper-c",
    day: "周六",
    title: "上肢 C",
    subtitle: "背部宽度 · 肩中束 · 手臂",
    type: "力量",
    duration: 50,
    intensity: "中等",
    cardio: "力量后爬坡 20-25 分钟",
    exercises: [
      { name: "宽距高位下拉", sets: "3 组", reps: "8-12 次" },
      { name: "直臂绳索下压", sets: "3 组", reps: "12-15 次" },
      { name: "器械推肩", sets: "2 组", reps: "8-12 次" },
      { name: "绳索侧平举", sets: "3 组", reps: "12-15 次" },
      { name: "反向蝴蝶机", sets: "2 组", reps: "12-15 次" },
      { name: "绳索三头下压", sets: "2 组", reps: "10-15 次" },
      { name: "坐姿锤式弯举", sets: "2 组", reps: "10-15 次" },
    ],
  },
  {
    key: "rest-2",
    day: "周日",
    title: "休息",
    subtitle: "恢复 · 可选轻松步行",
    type: "恢复",
    duration: 0,
    intensity: "低",
    cardio: "完全休息；状态好时轻松走 30 分钟左右",
    exercises: [
      { name: "完全休息", sets: "优先", reps: "不安排正式训练" },
      { name: "可选散步", sets: "按状态", reps: "30 分钟左右" },
    ],
  },
];

export const TRAINING_PRINCIPLES = [
  "每个正式动作留 1-2 次余力，不每组都练到力竭。",
  "上肢日控制在 45-55 分钟，腿日控制在 40-50 分钟。",
  "周一、周五、周六力量后做 20-25 分钟爬坡。",
  "腿日后不额外爬坡，周四和周日优先恢复。",
  "日常步数目标 10000-12000，减重速度每周约 0.4-0.8kg。",
];

export function getTrainingPlanDay(dateValue) {
  const [year, month, day] = String(dateValue).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const index = date.getDay();
  return TRAINING_PLAN[index === 0 ? 6 : index - 1];
}
