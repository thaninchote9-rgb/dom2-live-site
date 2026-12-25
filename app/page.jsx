import { getNews, cardData } from "../lib/news";
import { getEpisodeFeed } from "../lib/episode-pages";
import { HubBanner } from "./HubBanner";
import { Frame } from "./Frame";
import { Recent, Stories } from "./Stories";
import { Videos, Shorts } from "./Videos";
import { Studio } from "./studio/Studio";

export const metadata = {
  title: { absolute: "Дом-2 Live — свежие новости, выпуски и прямые эфиры" },
  description: "Новости участников Дома-2, отношения на проекте и за его пределами. Смотри новые выпуски онлайн бесплатно, прямые эфиры, архив и Shorts.",
  alternates: { canonical: "/" },
};

export const revalidate = 0;

export default async function HomePage() {
  const [news, feed] = await Promise.all([getNews(), getEpisodeFeed()]);
  const cards = news.all.map(cardData);
  const showRecent = feed.episodes.length < 2;
  return <Frame section="home" refresh>
    <Videos items={feed.episodes.slice(0,4)} home>
      {showRecent && <Recent news={cards.slice(0,4)}/>}
    </Videos>
    <HubBanner/>
    <Studio/>
    <Stories news={cards} home offset={showRecent ? 4 : 0}/>
    <Shorts items={feed.shorts.slice(0,6)} home/>
  </Frame>;
}
