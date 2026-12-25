import { Brand, Icon } from "./icons";
import { TELEGRAM_URL, YOUTUBE_CHANNEL_URL } from "../lib/youtube-channel";
import { Refresh } from "./Refresh";
import "./magazine.css";

const links = [["home", "/", "Главная"], ["news", "/news", "Новости"], ["video", "/archive", "Видео"], ["shorts", "/shorts", "Shorts"], ["studio", "/studio", "Фотостудия"]];

export function Frame({ section = "", refresh = false, children }) {
  return <div className="dom2">
    <header className="d-header">
      <div className="d-wrap d-bar">
        <Brand/>
        <nav aria-label="Разделы сайта">
          {links.map(([key, url, text]) => <a key={key} aria-current={key === section ? "page" : undefined} href={url}>{text}</a>)}
        </nav>
        <div className="d-actions">
          <a href="/search" className="d-search" aria-label="Поиск по сайту"><Icon name="search" size={23}/></a>
          <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="d-btn d-telegram"><Icon name="telegram" size={18}/>Telegram</a>
        </div>
      </div>
    </header>
    <main className="d-wrap">{children}</main>
    <footer className="d-footer" id="about">
      <div className="d-wrap">
        <div className="d-footer-links">
          <Brand/>
          <nav aria-label="Дополнительные ссылки">
            <a href="/news">Новости</a><a href="/dom-2-segodnyashniy-vypusk">Сегодняшний выпуск</a>
            <a href="/archive">Видео</a><a href="/shorts">Shorts</a><a href="/vpn">VPN</a>
            <a href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noreferrer">YouTube <Icon name="out" size={15}/></a>
            <a href={TELEGRAM_URL} target="_blank" rel="noreferrer">Telegram <Icon name="out" size={15}/></a>
          </nav>
        </div>
        <p>Неофициальный сайт о телешоу «Дом-2». Права на материалы принадлежат их владельцам. Видео воспроизводятся через YouTube.</p>
        <span>Дом-2 Live · Max Brabus</span>
      </div>
    </footer>
    {refresh && <Refresh/>}
  </div>;
}

export function Heading({ title, icon, href, more, page = false }) {
  const Level = page ? "h1" : "h2";
  return <div className="d-heading">
    <Level>{icon && <Icon name={icon} size={28}/>} {title}</Level>
    {href && <a className="d-more" href={href}>{more}<Icon name="right" size={18}/></a>}
  </div>;
}
