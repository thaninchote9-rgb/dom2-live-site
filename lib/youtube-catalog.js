import { YOUTUBE_CHANNEL_ID, YOUTUBE_CHANNEL_URL } from "./youtube-channel.js";

const sections = ["videos", "streams", "shorts"];
const validId = /^[\w-]{11}$/;
const agent = "Mozilla/5.0 (compatible; dom2-live-site/1.0)";

async function request(url, init = {}) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(6500),
    ...init,
    headers: { "User-Agent": agent, "Accept-Language": "en-US", ...init.headers },
  });
  if (!response.ok) throw new Error("YouTube HTTP " + response.status);
  return response;
}

function sectionOf(tab) {
  const path = tab.endpoint?.commandMetadata?.webCommandMetadata?.url || "";
  return path.split("?")[0].split("/").filter(Boolean).at(-1);
}

// When a tab doesn't exist YouTube returns another tab with HTTP 200.
// Check the channel AND the selected tab before reading its grid.
export function readPage(html, channelId = YOUTUBE_CHANNEL_ID) {
  const text = html.match(/var ytInitialData\s*=\s*([\s\S]*?);\s*<\/script>/)?.[1];
  if (!text) throw new Error("Нет данных канала YouTube");
  const data = JSON.parse(text);
  const renderer = data.contents?.twoColumnBrowseResultsRenderer;
  if (data.metadata?.channelMetadataRenderer?.externalId !== channelId || !renderer?.tabs?.length ||
      data.alerts?.some(a => a.alertRenderer?.type === "ERROR")) {
    throw new Error("Недоступна страница канала YouTube");
  }
  const tabs = renderer.tabs.map(t => t.tabRenderer).filter(Boolean);
  const current = tabs.find(tab => tab.selected);
  if (!current) throw new Error("Не найдена открытая вкладка YouTube");
  return {
    available: tabs.map(sectionOf).filter(s => sections.includes(s)),
    section: sectionOf(current),
    grid: current.content?.richGridRenderer?.contents,
    clientVersion: html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1],
  };
}

function ageSeconds(label) {
  const match = label?.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s? ago/i);
  if (!match) return null;
  const seconds = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800, month: 2592000, year: 31536000 };
  return Number(match[1]) * seconds[match[2].toLowerCase()];
}

function readVideo(item, section) {
  const model = item.lockupViewModel;
  const old = item.videoRenderer || item.gridVideoRenderer;
  if (model?.contentType && model.contentType !== "LOCKUP_CONTENT_TYPE_VIDEO") return null;
  const videoId = model?.contentId || old?.videoId;
  if (!validId.test(videoId || "")) return null;
  const meta = model?.metadata?.lockupMetadataViewModel;
  const title = meta?.title?.content || old?.title?.simpleText || old?.title?.runs?.map(run => run.text).join("");
  const parts = meta?.metadata?.contentMetadataViewModel?.metadataRows?.flatMap(row => row.metadataParts || []) || [];
  const age = parts.map(p => p.accessibilityLabel || p.text?.content).join(" ") || old?.publishedTimeText?.simpleText;
  const overlays = model?.contentImage?.thumbnailViewModel?.overlays || [];
  const badges = overlays.flatMap(entry => entry.thumbnailBottomOverlayViewModel?.badges || []).map(b => b.thumbnailBadgeViewModel);
  const legacyBadge = old?.thumbnailOverlays?.find(b => b.thumbnailOverlayTimeStatusRenderer)?.thumbnailOverlayTimeStatusRenderer;
  const live = Boolean(badges.some(b => /_LIVE(?:_NOW)?$/.test(b?.badgeStyle) || b?.text === "LIVE") ||
    legacyBadge?.style === "LIVE" || old?.badges?.some(b => b.metadataBadgeRenderer?.style === "BADGE_STYLE_TYPE_LIVE_NOW"));
  const upcoming = !live && Boolean(old?.upcomingEventData || legacyBadge?.style === "UPCOMING" ||
    badges.some(b => /UPCOMING/.test(b?.badgeStyle)) || /scheduled|premieres in/i.test(age));
  const duration = badges.map(b => b?.text).find(t => /^\d+(:\d\d){1,2}$/.test(t)) || old?.lengthText?.simpleText;
  return {
    section, videoId, title: title?.trim().slice(0, 300) || "Видео",
    ...(live && { live }), ...(upcoming && { upcoming }), ...(duration && { duration }),
    age: ageSeconds(age),
  };
}

function readShort(item) {
  const model = item.shortsLockupViewModel;
  const old = item.reelItemRenderer;
  const videoId = model?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId || old?.videoId ||
    model?.entityId?.match(/^shorts-shelf-item-([\w-]{11})$/)?.[1];
  if (!validId.test(videoId || "")) return null;
  const title = model?.overlayMetadata?.primaryText?.content || old?.headline?.simpleText;
  return { section: "shorts", videoId, title: title?.trim().slice(0, 300) || "Shorts" };
}

export function readGrid(grid, section) {
  if (!Array.isArray(grid)) throw new Error("Не найдена сетка " + section);
  const items = [];
  let next;
  for (const row of grid) {
    const content = row.richItemRenderer?.content;
    const continuation = row.continuationItemRenderer?.continuationEndpoint?.continuationCommand;
    if (continuation?.token) next = continuation.token;
    if (!content) continue;
    const entry = section === "shorts" ? readShort(content) : readVideo(content, section);
    if (entry) items.push(entry);
  }
  if (!items.length && grid.some(r => r.richItemRenderer)) throw new Error("Изменился формат " + section);
  return { items, next };
}

async function continuationGrid(token, clientVersion) {
  if (!clientVersion) throw new Error("Нет версии веб-клиента YouTube");
  const response = await request("https://www.youtube.com/youtubei/v1/browse?prettyPrint=false", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Origin": "https://www.youtube.com" },
    body: JSON.stringify({ context: { client: { clientName: "WEB", clientVersion, hl: "en" } }, continuation: token }),
  });
  const data = await response.json();
  const actions = data.onResponseReceivedActions || data.onResponseReceivedEndpoints;
  const more = actions?.find(a => a.appendContinuationItemsAction);
  return more?.appendContinuationItemsAction?.continuationItems;
}

async function readSection(root, section, previous, full) {
  if (!root.available.includes(section)) return [];
  const page = root.section === section ? root :
    readPage(await (await request(YOUTUBE_CHANNEL_URL + "/" + section + "?hl=en")).text());
  if (page.section !== section) throw new Error("Вместо " + section + " открыта другая вкладка");
  const { items, next } = readGrid(page.grid, section);
  const tokens = new Set();
  let token = next;
  // Only revisit the entire archive during a full sync. Stop at a known
  // boundary in the hot path, keeping older items in their original order.
  while (token) {
    const boundary = previous.findIndex(v => v.videoId === items.at(-1)?.videoId);
    if (!full && boundary >= 0 && boundary < previous.length - 1) {
      items.push(...previous.slice(boundary + 1));
      break;
    }
    if (tokens.has(token)) throw new Error("Повтор страницы " + section);
    tokens.add(token);
    try {
      const more = readGrid(await continuationGrid(token, page.clientVersion), section);
      items.push(...more.items);
      token = more.next;
    } catch (error) {
      if (full) throw error;
      // A failed archive page must not suppress a new upload on page one.
      items.push(...previous);
      console.warn("Прервано чтение архива", section, error.message);
      break;
    }
  }
  return items;
}

// The feed is optional. Empty feeds and 503s must never hide public tabs.
async function publishedTimes() {
  const dates = new Map();
  try {
    const xml = await (await request("https://www.youtube.com/feeds/videos.xml?channel_id=" + YOUTUBE_CHANNEL_ID,
      { signal: AbortSignal.timeout(3000) })).text();
    for (const [entry] of xml.matchAll(/<entry>[\s\S]*?<\/entry>/g)) {
      const id = entry.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1];
      const published = entry.match(/<published>([^<]+)<\/published>/)?.[1];
      if (id && Number.isFinite(Date.parse(published))) dates.set(id, new Date(published).toISOString());
    }
  } catch { /* the channel itself is authoritative */ }
  return dates;
}

// The RSS feed can be empty or unavailable. Use the public metadata of
// new watch pages to recover precise dates, without guessing from titles.
async function watchDate(id) {
  try {
    const page = await (await request("https://www.youtube.com/watch?v=" + id + "&hl=en",
      { signal: AbortSignal.timeout(3500) })).text();
    const published = page.match(/itemprop="datePublished" content="([^"]+)"/)?.[1]
      || page.match(/"publishDate":"([^"]+)"/)?.[1];
    if (published && Number.isFinite(Date.parse(published))) return new Date(published).toISOString();
  } catch { /* An undated entry can still be watched. */ }
  return null;
}

export async function fetchCatalog(previous = [], { full = false } = {}) {
  const root = readPage(await (await request(YOUTUBE_CHANNEL_URL + "?hl=en")).text());
  const [tabs, times] = await Promise.all([
    Promise.all(sections.map(async section => {
      const old = previous.filter(v => v.section === section);
      try {
        return await readSection(root, section, old, full);
      } catch (error) {
        if (full) throw error;
        console.warn("Не удалось обновить вкладку", section, error.message);
        return old;
      }
    })),
    root.available.some(s => s !== "shorts") ? publishedTimes() : new Map(),
  ]);
  const prior = new Map(previous.map(v => [v.videoId, v]));
  const newItems = tabs.slice(0,2).flatMap(items => items.filter(v =>
    !v.upcoming && !v.live && !times.has(v.videoId) && !prior.get(v.videoId)?.publishedAt
  ).slice(0, full ? 4 : 1));
  await Promise.all(newItems.map(async ({ videoId }) => {
    const published = await watchDate(videoId);
    if (published) times.set(videoId, published);
  }));
  const seen = new Set();
  const catalog = [];
  for (const item of tabs.flat()) {
    if (seen.has(item.videoId)) continue;
    seen.add(item.videoId);
    const known = prior.get(item.videoId);
    const date = times.get(item.videoId) || known?.publishedAt;
    const { age, ...record } = item;
    if (date) {
      delete record.sortTime;
      record.publishedAt = date;
    }
    else if (item.section !== "shorts") {
      // Keep an approximate sorting timestamp separate from real publication dates.
      record.sortTime = known?.sortTime ?? (Date.now() - (age ?? 0) * 1000);
    }
    catalog.push(record);
  }
  return catalog;
}
