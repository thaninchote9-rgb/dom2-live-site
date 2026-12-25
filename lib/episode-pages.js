import { cache } from "react";
import { unstable_cache } from "next/cache";
import { combineVideos, getSiteVideos, videoAvailable } from "./site-videos.js";
import { channelCatalog } from "./home-media.js";
import { fetchCatalog } from "./youtube-catalog.js";
import { YOUTUBE_CHANNEL_ID } from "./youtube-channel.js";

export const siteOrigin = "https://dom2-live.ru";
export const todayPath = "/dom-2-segodnyashniy-vypusk";

const readChannel = unstable_cache(
  () => fetchCatalog(channelCatalog),
  ["dom2-channel-v1", YOUTUBE_CHANNEL_ID],
  { revalidate: 120 },
);
const checkVideo = unstable_cache(videoAvailable, ["dom2-video-v1"], { revalidate: 900 });

async function readManual() {
  const { current, recent } = await getSiteVideos();
  const items = [current, ...recent].filter(Boolean);
  const ready = await Promise.all(items.map(item => checkVideo(item.videoId, item.addedAt)));
  return items.filter((_, i) => ready[i]);
}

export const getEpisodeFeed = cache(async () => {
  const [admin, catalog] = await Promise.all([
    readManual(),
    readChannel().catch(error => {
      console.warn("Резервная копия YouTube:", error.message);
      return channelCatalog;
    }),
  ]);
  return combineVideos(admin, catalog, moscowDate());
});

export function moscowDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Moscow",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function todayEpisodeInfo(episode, now = new Date()) {
  const isToday = Boolean(episode?.episodeDate && episode.episodeDate === moscowDate(now));
  const title = isToday
    ? `Дом 2 сегодняшний выпуск от ${episode.date} — смотреть онлайн бесплатно`
    : "Дом 2 сегодняшний выпуск — смотреть онлайн бесплатно";
  const description = isToday
    ? `Смотри сегодняшний выпуск Дома-2 от ${episode.date} бесплатно в плеере. Предыдущие выпуски собраны в архиве.`
    : episode?.episodeDate
      ? `Смотри последний доступный выпуск Дома-2 от ${episode.date} бесплатно. Новый выпуск появится здесь после публикации.`
      : "Смотри выпуски Дома-2 бесплатно. Новый выпуск появится на этой странице после публикации.";
  return { isToday, title, description };
}
