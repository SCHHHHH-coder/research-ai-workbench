export function getTrackedWorkItems(data) {
  const tasks = (data.tasks || []).map((task) => ({
    ...task,
    kind: "task",
    sourceId: task.id,
  }));
  const readingPlans = (data.readingBlog?.plans || []).map((plan) => ({
    id: `reading:${plan.id}`,
    sourceId: plan.id,
    kind: "reading",
    date: plan.date,
    title: plan.title,
    category: plan.type === "blog" ? "博客" : "阅读",
    priority: "medium",
    time: "",
    estimate: null,
    done: Boolean(plan.done),
    planType: plan.type,
  }));

  return [...tasks, ...readingPlans];
}
