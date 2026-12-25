import { getNews, cardData } from "../../lib/news";
import { Frame } from "../Frame";
import { Stories } from "../Stories";

export const revalidate = 0;
export const metadata = {
  title: "Новости Дома-2 — свежие события и участники",
  description: "Свежие новости Дома-2 из Telegram, истории пар, жизнь участников на поляне и за периметром.",
  alternates: { canonical: "/news" },
};

export default async function NewsPage() {
  const { all } = await getNews();
  return <Frame section="news" refresh><Stories news={all.map(cardData)}/></Frame>;
}
