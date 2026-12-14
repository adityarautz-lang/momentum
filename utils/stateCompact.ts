/*
 * Keeps the uploaded app state small.
 *
 * `archive` keeps full copies of finished tasks. `insightsHistory`
 * only feeds the Insights charts, so it is reduced to the few fields
 * those charts use, plus a short lowercase text snippet used for
 * task-type keyword matching.
 */

const TITLE_LIMIT = 200;
const TYPE_TEXT_LIMIT = 600;

export const MAX_PLANNING_EVENTS = 200;

const asText = (value: unknown) =>
  typeof value === "string" ? value : "";

export const compactInsightsItem = (item: any) => {
  if (!item || typeof item !== "object") {
    return item;
  }

  const title = asText(item.title);

  const overflow =
    title.length > TITLE_LIMIT
      ? title.slice(TITLE_LIMIT)
      : "";

  const typeText = [
    overflow,
    asText(item.notes),
    asText(item.whyThisMatters),
    asText(item.aiReason),
    asText(item.typeText),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .slice(0, TYPE_TEXT_LIMIT);

  const compact: Record<string, unknown> = {
    id: item.id,
    sourceTaskId: item.sourceTaskId,
    title: title.slice(0, TITLE_LIMIT),
    category: item.category,
    priority: item.priority,
    completedAt: item.completedAt,
    archivedAt: item.archivedAt,
    createdAt: item.createdAt,
    dueDate: item.dueDate,
    typeText: typeText || undefined,
  };

  Object.keys(compact).forEach((key) => {
    if (compact[key] === undefined) {
      delete compact[key];
    }
  });

  return compact;
};

export const compactInsightsHistory = (
  history: unknown
) =>
  Array.isArray(history)
    ? history.map(compactInsightsItem)
    : history;

/* Keep only the most recent planning events. */
export const capPlanningEvents = (
  events: unknown
) => {
  if (
    !Array.isArray(events) ||
    events.length <= MAX_PLANNING_EVENTS
  ) {
    return events;
  }

  return [...events]
    .sort(
      (a: any, b: any) =>
        new Date(a?.occurredAt || 0).getTime() -
        new Date(b?.occurredAt || 0).getTime()
    )
    .slice(-MAX_PLANNING_EVENTS);
};
