const SITE_YOUTUBE_API = process.env.SITE_YOUTUBE_API_URL || 'https://bot.rpl-live.ru/api/site-youtube';

function validVideo(item) {
  return item && typeof item.videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(item.videoId);
}

export async function getSiteVideos() {
  try {
    const response = await fetch(SITE_YOUTUBE_API, { next: { revalidate: 30 }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`YouTube admin API returned ${response.status}`);
    const data = await response.json();
    return {
      current: validVideo(data.current) ? data.current : null,
      recent: Array.isArray(data.recent) ? data.recent.filter(validVideo).slice(0, 3) : [],
    };
  } catch (error) {
    console.error('Не удалось получить видео из админки:', error);
    return { current: null, recent: [] };
  }
}

export function formatAdminVideo(item) {
  const dateSource = typeof item.episodeDate === 'string'
    ? item.episodeDate.match(/^\d{4}-\d{2}-\d{2}(?=T|$)/)?.[0]
    : null;
  const parsedDate = dateSource ? new Date(dateSource) : null;
  const episodeDate = parsedDate && Number.isFinite(parsedDate.valueOf())
    && parsedDate.toISOString().slice(0, 10) === dateSource ? dateSource : null;
  const date = episodeDate ? episodeDate.split('-').reverse().join('.') : null;
  const addedAt = item.addedAt ? new Date(item.addedAt) : null;

  return {
    videoId: item.videoId,
    episodeDate,
    date,
    addedAt: addedAt && Number.isFinite(addedAt.valueOf()) ? addedAt.toISOString() : null,
    title: (typeof item.title === 'string' && item.title.trim()) || (date ? `Дом 2 — выпуск от ${date}` : 'Дом 2 — запись эфира'),
    section: 'manual',
    videoUrl: `https://www.youtube.com/watch?v=${item.videoId}`,
    image: `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
  };
}

// Keep unlisted links and temporary outages. A missing poster on its own
// doesn't mean that the administrator's link is unavailable.
export async function videoAvailable(videoId) {
  try {
    const video = encodeURIComponent('https://www.youtube.com/watch?v=' + videoId);
    const info = await fetch('https://www.youtube.com/oembed?format=json&url=' + video,
      { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (info.status !== 404 && info.status !== 410) return true;
    const poster = await fetch('https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg',
      { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(3000) });
    return poster.status !== 404 && poster.status !== 410;
  } catch {
    return true;
  }
}

function orderByPublication(a, b) {
  const order = item => Date.parse(item.addedAt) || item.sortTime || 0;
  return Number(Boolean(a.upcoming)) - Number(Boolean(b.upcoming)) ||
    Number(Boolean(b.live)) - Number(Boolean(a.live)) || order(b) - order(a);
}

export function combineVideos(admin, catalog, today) {
  const manual = new Map(admin.map(v => [v.videoId, formatAdminVideo(v)]));
  const shorts = [];
  const episodes = [];
  const seen = new Set();
  for (const source of catalog) {
    if (!validVideo(source) || seen.has(source.videoId)) continue;
    seen.add(source.videoId);
    const id = source.videoId;
    const published = source.publishedAt;
    const entry = {
      ...source,
      ...formatAdminVideo({
        videoId: id, title: source.title, addedAt: published,
        episodeDate: published ? new Date(Date.parse(published) + 10800000).toISOString().slice(0, 10) : null,
      }),
      ...manual.get(id),
      section: source.section,
    };
    if (source.section === 'shorts') {
      shorts.push({ ...entry, videoUrl: 'https://www.youtube.com/shorts/' + id });
    } else {
      episodes.push(entry);
    }
  }
  for (const item of manual.values()) {
    if (!seen.has(item.videoId)) episodes.push(item);
  }
  episodes.sort(orderByPublication);
  // An admin selection takes precedence on the day it is made (Moscow).
  const selected = episodes.find(v => v.videoId === admin[0]?.videoId);
  const isNewSelection = Date.parse(selected?.addedAt) >= Date.parse(today + 'T00:00:00+03:00');
  if (isNewSelection && !selected.upcoming) {
    episodes.splice(episodes.indexOf(selected), 1);
    episodes.unshift(selected);
  }
  return { current: episodes.find(e => !e.upcoming) || null, episodes, shorts };
}
