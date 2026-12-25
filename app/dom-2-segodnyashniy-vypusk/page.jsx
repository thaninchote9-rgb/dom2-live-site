import { Frame } from "../Frame";
import { Videos } from "../Videos";
import { getEpisodeFeed, siteOrigin, todayEpisodeInfo, todayPath } from "../../lib/episode-pages.js";

export const revalidate = 0;

export async function generateMetadata() {
  const { current } = await getEpisodeFeed();
  const { title, description } = todayEpisodeInfo(current);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: todayPath },
    openGraph: {
      title, description, url: `${siteOrigin}${todayPath}`, type: "website",
      images: [current?.image || "/og-cover.jpg"],
    },
    twitter: { card: "summary_large_image", title, description, images: [current?.image || "/og-cover.jpg"] },
  };
}

export default async function TodayEpisodePage() {
  const { current, episodes } = await getEpisodeFeed();
  const { isToday } = todayEpisodeInfo(current);
  return <Frame section="video" refresh><Videos items={episodes.slice(0,4)} today isToday={isToday}/></Frame>;
}
