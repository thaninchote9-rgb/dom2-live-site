import { Article } from "../../Article";

export const metadata = {
  title: "Карина Титуева покинула проект Дом-2 — Дом 2 Live",
  description: "Карина Титуева покинула телепроект Дом-2 после скандала и ушла за периметр, так и не построив любовь на проекте.",
  alternates: {
    canonical: "https://dom2-live.ru/news/karina-titueva-pokinula-proekt-dom-2",
  },
  openGraph: {
    title: "Карина Титуева покинула проект Дом-2 — Дом 2 Live",
    description: "Карина Титуева покинула телепроект Дом-2 после скандала и ушла за периметр, так и не построив любовь на проекте.",
    url: "https://dom2-live.ru/news/karina-titueva-pokinula-proekt-dom-2",
    images: ["https://dom2-live.ru/news/news-karina-titueva-left-project.jpg"],
    type: "article",
  },
};

export default function NewsArticlePage() {
  return <Article title="Карина Титуева покинула проект Дом-2" date="01.06.2026" tag="Участники" image="/news/news-karina-titueva-left-project.jpg">
    <p>Участница Дома-2 Карина Титуева покинула телепроект после скандала. Так и не построив любовь на проекте, Карина ушла за периметр.</p>
    <p>Новость быстро стала темой для обсуждения среди зрителей. Многие следили за развитием ситуации и теперь обсуждают, как уход Карины повлияет на дальнейшие события на поляне.</p>
    <p>Дом 2 Live собирает свежие новости участников в отдельном разделе, чтобы каждую важную публикацию можно было открыть по прямой ссылке, добавить в поиск и отслеживать через аналитику.</p>
  </Article>;
}
