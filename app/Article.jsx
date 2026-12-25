import { Frame } from "./Frame";
import { Photo } from "./Photo";
import { Icon } from "./icons";
import { Stamp } from "./Stories";
import { TELEGRAM_URL } from "../lib/youtube-channel";

export function Article({ title, date, publishedAt, time, tag, image, postUrl, children }) {
  return <Frame section="news">
    <article className="d-article">
      <a className="d-more" href="/news"><Icon name="back" size={16}/>Все новости</a>
      <div className="d-meta">
        <span>{tag || "Новости"}</span><i/>
        <Stamp item={{date, publishedAt: publishedAt || date.split(".").reverse().join("-"), time}}/>
      </div>
      <h1>{title}</h1>
      <figure><Photo article eager alt={title} src={image}/></figure>
      <div className="d-prose">{children}</div>
      <div className="d-article-tools">
        <a className="d-btn" href="/archive"><Icon name="play" size={16}/>Смотреть выпуски</a>
        <a className="d-more" href={postUrl || TELEGRAM_URL} rel="noreferrer" target="_blank">
          <Icon name="telegram" size={17}/>{postUrl ? "Пост в Telegram" : "Telegram Max Brabus"}<Icon name="out" size={16}/>
        </a>
      </div>
    </article>
  </Frame>;
}
