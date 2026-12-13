import { useSyncExternalStore } from "react";

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const subscribe = (onChange: () => void) => {
  const id = window.setInterval(onChange, 1000);
  return () => window.clearInterval(id);
};

// A string snapshot compares by value, so React re-renders once a minute, not every tick.
const getSnapshot = () => formatter.format(Date.now());
// The page is static: the server has no "now" worth rendering.
const getServerSnapshot = () => null;

const moodFor = (hour: number | null) => {
  if (hour === null) return "Checking the clock…";
  if (hour < 7) return "Asleep. The corgi too.";
  if (hour < 9) return "Coffee first.";
  if (hour < 18) return "Probably shipping UI.";
  if (hour < 22) return "Side quests o’clock.";
  return "Just one more episode.";
};

export const useSaigonClock = () => {
  const time = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [hours = "--", minutes = "--"] = time?.split(":") ?? [];
  return { hours, minutes, mood: moodFor(time ? Number(hours) : null) };
};
