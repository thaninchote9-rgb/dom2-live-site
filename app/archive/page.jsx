import { getEpisodeFeed } from "../../lib/episode-pages";
import { Frame } from "../Frame";
import { Videos } from "../Videos";

export const revalidate = 0;
export const metadata = {
  title: "Видео Дома-2 — свежие серии, прямые эфиры и архив выпусков",
  description: "Выпуски Дома-2, прямые эфиры и записи трансляций на одном канале. Смотри онлайн бесплатно.",
  alternates: { canonical: "/archive" },
};

export default async function ArchivePage() {
  const { episodes } = await getEpisodeFeed();
  return <Frame section="video" refresh><Videos items={episodes}/></Frame>;
}
