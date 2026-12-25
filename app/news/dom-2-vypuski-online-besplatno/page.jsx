import { Article } from "../../Article";

export const metadata = {
  title: "Смотреть выпуски Дома-2 онлайн бесплатно",
  description:
    "Где смотреть свежие выпуски Дома-2 онлайн бесплатно: на канале YouTube и в архиве сайта.",
  alternates: {
    canonical: "https://dom2-live.ru/news/dom-2-vypuski-online-besplatno",
  },
  openGraph: {
    title: "Смотреть выпуски Дома-2 онлайн бесплатно",
    description:
      "Свежие выпуски Дома-2, стримы, обсуждения, споры и прямые эфиры.",
    url: "https://dom2-live.ru/news/dom-2-vypuski-online-besplatno",
    siteName: "Дом 2 Live",
    locale: "ru_RU",
    type: "article",
    images: ["/news/news-dom2-online-free.jpg"],
  },
};

export default function NewsArticlePage() {
  return <Article title="Смотреть выпуски Дома-2 онлайн бесплатно" date="04.06.2026" tag="Новости" image="/news/news-dom2-online-free.jpg">
    <p>В разделе <a className="d-more" href="/archive">«Видео»</a> собраны выпуски «Дома-2», прямые эфиры и их записи. Нажми на обложку, чтобы открыть плеер.</p>
    <h2>Где искать новые серии</h2>
    <p>Когда на канале выходит новая серия, она появляется на сайте. Если ты пропустил эфир, выбери его в архиве. Для коротких роликов есть отдельный раздел Shorts.</p>
    <p>Последние события на поляне и новости участников можно найти в разделе «Новости».</p>
  </Article>;
}
