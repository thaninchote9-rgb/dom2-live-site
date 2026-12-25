"use client";

import { useState } from "react";
import { Icon } from "./icons";
import { Photo } from "./Photo";

const month = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

export function Stamp({ item, withClock = true }) {
  const [day, m, year] = item.date.split(".");
  return <time className="d-date" dateTime={item.publishedAt}>
    {withClock && <Icon name="clock" size={15}/>}
    {Number(day)} {month[Number(m)-1]}{item.time ? ", " + item.time : " " + year}
  </time>;
}

export function Recent({ news }) {
  return <aside className="d-recent" aria-labelledby="latest">
      <div className="d-heading">
        <h2 id="latest"><span className="d-signal"/>Свежие новости</h2>
        <a className="d-more" href="/news">Все <Icon name="right" size={17}/></a>
      </div>
      {news.map(item => <a key={item.slug} href={item.href} className="d-brief">
        <span className="d-thumb"><Photo src={item.image}/></span>
        <div><Stamp item={item}/><h3>{item.title}</h3></div>
      </a>)}
    </aside>;
}

export function StoryCard({ item }) {
  return <a className="d-card" href={item.href}>
    <div className="d-cover-img">
      <Photo src={item.image}/>
      <span className="d-tag">{item.tag}</span>
    </div>
    <div className="d-card-body">
      <Stamp item={item}/>
      <h3>{item.title}</h3>
    </div>
  </a>;
}

const topics = ["Все", "Отношения", "Участники", "Семья", "Скандалы", "Мнения", "Конкурсы"];
const groups = { "Скандал": "Скандалы", "Мнение": "Мнения", "Обсуждения": "Мнения", "Конкурс": "Конкурсы" };
function topic(item) {
  return groups[item.tag] || item.tag;
}

export function Stories({ news, home = false, offset = 0 }) {
  const [filter, setFilter] = useState("Все");
  const [limit, setLimit] = useState(12);
  const choices = topics.filter(f => f === "Все" || news.some(n => topic(n) === f));
  const list = filter === "Все" ? news.slice(offset) : news.filter(n => topic(n) === filter);
  const items = list.slice(0,home ? 4 : limit);
  return <section className="d-stories" id="news">
    <div className="d-heading">
      {home ? <h2>Новости проекта</h2> : <h1>Новости Дома-2</h1>}
      <div className="d-filters" aria-label="Темы новостей">
        {choices.slice(0,home ? 5 : undefined).map(f => <button type="button" key={f} onClick={() => {setFilter(f);setLimit(12);}} aria-pressed={filter === f}>{f}</button>)}
      </div>
      {home && <a className="d-more" href="/news">Все новости <Icon name="right" size={18}/></a>}
    </div>
    <div className="d-grid">{items.map(n => <StoryCard item={n} key={n.slug}/>)}</div>
    {!home && list.length > limit && <button className="d-btn d-more-btn" onClick={() => setLimit(v => v + 12)}>Показать ещё</button>}
  </section>;
}
