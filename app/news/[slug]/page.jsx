import { Article } from "../../Article";
import { Photo } from "../../Photo";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { cardData, findManual } from "../../../lib/news.js";
import { getTelegramPost, parseSlug } from "../../../lib/telegram.js";

export const revalidate = 30;

const getArticle = cache(async (slug) => {
  const manual = findManual(slug);
  if (manual) return manual;

  const parsed = parseSlug(slug);
  if (!parsed) return null;
  return getTelegramPost(parsed.channelKey, parsed.postId);
});

export async function generateMetadata(props) {
  const params = await props.params;
  const article = await getArticle(params.slug);
  if (!article) return { title: "Новость не найдена", robots: { index: false, follow: true } };

  const description = article.text.length > 200
    ? `${article.text.slice(0, 197).trimEnd()}…`
    : article.text;
  return {
    title: article.title,
    description,
    alternates: { canonical: `https://dom2-live.ru/news/${article.slug}` },
    openGraph: {
      title: article.title,
      description,
      images: article.rawImage || article.image,
      type: "article",
      url: `https://dom2-live.ru/news/${article.slug}`,
      publishedTime: article.publishedAt,
    },
    twitter: { card: "summary_large_image", title: article.title, description, images: [article.rawImage || article.image] },
  };
}

export default async function NewsArticlePage(props) {
  const params = await props.params;
  const article = await getArticle(params.slug);
  if (!article) notFound();
  if (params.slug !== article.slug) permanentRedirect(`/news/${article.slug}`);

  const paragraphs = article.paragraphs?.filter(Boolean) || [article.text];

  const schema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.text,
    datePublished: article.publishedAt,
    image: [new URL(article.rawImage || article.image, "https://dom2-live.ru").href],
    mainEntityOfPage: `https://dom2-live.ru/news/${article.slug}`,
    inLanguage: "ru-RU",
    publisher: { "@type": "Organization", name: "Дом 2 Live", url: "https://dom2-live.ru" },
  };

  return (
    <Article {...cardData(article)} postUrl={article.postUrl}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      {paragraphs.map((paragraph, i) => paragraph === article.title ? null : <p key={i}>{paragraph}</p>)}
      {article.gallery?.map((src, i) => <figure key={src} className="mt-5"><Photo article src={src} alt={article.title + " · " + (i + 2)}/></figure>)}
    </Article>
  );
}
