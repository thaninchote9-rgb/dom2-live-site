import { getEpisodeFeed } from "../../lib/episode-pages";
import { Frame } from "../Frame";
import { Shorts } from "../Videos";

export const revalidate = 0;
export const metadata = {
  title: "Shorts — короткие видео Дома-2",
  description: "Короткие видео канала и архив YouTube Shorts.",
  alternates: { canonical: "/shorts" },
};

export default async function ShortsPage() {
  const { shorts } = await getEpisodeFeed();
  return <Frame section="shorts" refresh><Shorts items={shorts}/></Frame>;
}
