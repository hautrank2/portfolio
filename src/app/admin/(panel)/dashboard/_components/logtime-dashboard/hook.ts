import { useQueryParams } from "~/hooks";
import { dayOf, shiftDay, today, weekdayOf } from "~/utils/admin-time";
import { computeLogtimeStats } from "~/utils/logtime-stats";
import type { DashboardRangeType, UseLogtimeDashboardProps } from "./type";

/** The range the dashboard opens on; it is left out of the URL. */
export const DEFAULT_RANGE: DashboardRangeType = "month";

export const RANGE_OPTIONS: { value: DashboardRangeType; label: string }[] = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "quarter", label: "This quarter" },
  { value: "year", label: "This year" },
  { value: "all", label: "All time" },
];

/** First day a range covers, up to `currentDay`; none for "all". Weeks start on Monday. */
export const rangeStart = (range: DashboardRangeType, currentDay: string) => {
  switch (range) {
    case "week":
      return shiftDay(currentDay, -weekdayOf(currentDay));
    case "month":
      return `${currentDay.slice(0, 7)}-01`;
    case "quarter": {
      const month = Number(currentDay.slice(5, 7));
      const first = month - ((month - 1) % 3);
      return `${currentDay.slice(0, 4)}-${String(first).padStart(2, "0")}-01`;
    }
    case "year":
      return `${currentDay.slice(0, 4)}-01-01`;
    case "all":
      return undefined;
  }
};

export const useLogtimeDashboard = ({
  from,
  logtimes,
  tasks,
  projects,
  categories,
}: UseLogtimeDashboardProps) => {
  const { setParams } = useQueryParams();
  const currentDay = today();

  // "All time" starts at the oldest entry. The list arrives newest first.
  const oldest = logtimes.at(-1);
  const firstDay = from ?? (oldest ? dayOf(oldest.loggedAt) : currentDay);

  const stats = computeLogtimeStats({
    logtimes,
    tasks,
    projects,
    categories,
    from: firstDay,
    to: currentDay,
    today: currentDay,
  });

  const handleRangeChange = (value: DashboardRangeType) =>
    setParams({ range: value === DEFAULT_RANGE ? null : value });

  return { stats, handleRangeChange };
};
