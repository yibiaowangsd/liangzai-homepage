import type { DayRecord, Episode, Metric } from "./archive";

const assertions = new Map(Object.entries({
  RECORDED: "已记录", CONFIRMED: "本人确认", INFERRED: "推测", PLANNED: "计划", UNKNOWN: "待确认",
}));
const sources = new Map(Object.entries({
  SENSOR: "传感器", PHOTO: "照片", MEDIA: "相册", USAGE: "应用使用",
  LOCATION: "位置", CALENDAR: "日历", HEALTH: "健康来源", NOTIFICATION: "通知",
}));
export const assertionName = (key: string) => assertions.get(key) ?? "待确认";
export const sourceName = (key: string) => sources.get(key) ?? key;

export function findEpisodes(days: DayRecord[], query: string) {
  const terms = query.trim().toLowerCase().split(/\s+/);
  const results: { date: string; episode: Episode }[] = [];
  let total = 0;
  if (terms[0]) {
    for (const { date, episodes } of days) {
      for (const episode of episodes) {
        const fields = [date, episode.title, episode.assertion, assertionName(episode.assertion),
          ...episode.sources, ...episode.sources.map(sourceName), episode.favorite ? "已收藏" : ""];
        const searchable = fields.join(" ").toLowerCase();
        if (terms.every(term => searchable.includes(term))) {
          total++;
          if (results.length < 100) results.push({ date, episode });
        }
      }
    }
  }
  return { results, total };
}

// A metric whose unit changed between snapshots is a different series.
export const metricId = ({ key, unit }: Metric) => JSON.stringify([key, unit]);
export function compareDays(days: DayRecord[]) {
  const metrics = new Map<string, Metric>();
  const maxima = new Map<string, number>();
  const rows = days.map(day => {
    const values = new Map<string, number | null>();
    for (const item of day.metrics) {
      const id = metricId(item);
      if (!metrics.has(id)) metrics.set(id, item);
      values.set(id, item.value);
      if (item.value !== null) maxima.set(id, Math.max(maxima.get(id) ?? 0, item.value));
    }
    return { date: day.date, count: day.episodes.length, values };
  });
  return { metrics: Array.from(metrics), maxima, rows };
}
