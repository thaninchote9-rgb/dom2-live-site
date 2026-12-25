import { getNews, cardData } from "../../lib/news";
import { getEpisodeFeed } from "../../lib/episode-pages";
import { Frame } from "../Frame";
import { StoryCard } from "../Stories";
import { Icon } from "../icons";
import { Shorts, Videos } from "../Videos";

export const metadata = { title: "Поиск по сайту", robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0,100) : "";
  const normalize = s => s.toLowerCase().replaceAll("ё","е");
  const words = normalize(query).split(/\s+/);
  const match = i => words.every(w => normalize([i.title,i.date,i.text,i.tag].join(" ")).includes(w));
  const [news,feed] = query ? await Promise.all([getNews(), getEpisodeFeed()]) : [{ all: [] }, { episodes: [], shorts: [] }];
  const articles = news.all.filter(match);
  const videos = feed.episodes.filter(match);
  const shorts = feed.shorts.filter(match);
  return <Frame>
    <section className="d-find">
      <h1>Поиск по сайту</h1>
      <form action="/search" role="search">
        <input type="search" name="q" aria-label="Запрос" defaultValue={query} maxLength={100} placeholder="Участник, событие или дата" required/>
        <button className="d-btn" aria-label="Найти"><Icon name="search"/><span>Найти</span></button>
      </form>
      {query && !articles.length && !videos.length && !shorts.length && <p>Ничего не нашлось. Попробуй другое имя или дату.</p>}
      {!!articles.length && <><h2 className="d-subtitle">Новости</h2><div className="d-grid">{articles.map(a => <StoryCard key={a.slug} item={cardData(a)}/>)}</div></>}
    </section>
    {!!videos.length && <Videos items={videos}/>}
    {!!shorts.length && <Shorts items={shorts}/>}
  </Frame>;
}
