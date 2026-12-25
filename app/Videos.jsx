"use client";

import { useRef, useState } from "react";
import { Icon, LiveMark } from "./icons";
import { Photo } from "./Photo";
import { Heading } from "./Frame";
import { YOUTUBE_CHANNEL_URL, YOUTUBE_SHORTS_URL } from "../lib/youtube-channel";

function label(item) {
  if (item.live) return "Прямой эфир";
  if (item.upcoming) return "Анонс";
  if (item.section === "streams") return "Запись эфира";
  if (item.section === "manual") return "Выпуск";
  return "Видео";
}

function Player({ item, autoplay = false }) {
  return <iframe key={item.videoId} title={item.title}
    src={`https://www.youtube.com/embed/${item.videoId}?autoplay=${autoplay ? 1 : 0}&rel=0&playsinline=1`}
    referrerPolicy="strict-origin-when-cross-origin"
    allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>;
}

function Preview({ item }) {
  return <span className="d-preview">
    <Photo src={item.image}/>
    <span className="d-play"><Icon name="play" size={17}/></span>
    {item.duration && <span className="d-duration">{item.duration}</span>}
  </span>;
}

function VideoMeta({ item }) {
  return <span className={item.live ? "d-onair-text" : ""}>{label(item)}{item.date && " · " + item.date}</span>;
}

function EmptyShorts() {
  return <div className="d-empty">
    <svg aria-hidden="true" width="112" height="88" viewBox="0 0 112 88" fill="none">
      <g transform="rotate(-8 56 44)">
        <path d="M44 26 30 8m18 18 22-17M34 73l-2 7m32-7 3 7" stroke="#4d2843" strokeWidth="4" strokeLinecap="round"/>
        <rect x="15" y="21" width="74" height="52" rx="14" fill="#ff3663"/>
        <rect x="21" y="21" width="72" height="52" rx="14" fill="#ff779a"/>
        <rect x="27" y="27" width="48" height="39" rx="10" fill="#fff7f9"/>
        <path d="M51 59C29 45 44 31 51 40c8-9 22 5 0 19" fill="#fc295c"/>
        <path d="m50 44 6 4-6 4z" fill="white"/>
        <circle cx="83" cy="36" r="3.5" fill="#fff"/><circle cx="83" cy="46" r="3.5" fill="#ffdde7"/>
        <path d="M81 57h4m-4 4h4" stroke="#b72252" strokeWidth="2" strokeLinecap="round"/>
      </g>
      <path d="M94 22c-11-3-8-14-2-9 2-6 11-3 2 9M12 44C-2 38 3 29 9 34c3-6 10-2 3 10" fill="#ff5278"/>
    </svg>
    <div><h3>Скоро здесь появятся Shorts</h3>
      <p>Короткие ролики появятся после публикации на канале.</p>
    </div>
    <a className="d-btn" href={YOUTUBE_SHORTS_URL} target="_blank" rel="noreferrer"><Icon name="youtube"/>Канал на YouTube<Icon name="out" size={16}/></a>
  </div>;
}

export function Videos({ items, home = false, today = false, isToday = false, children }) {
  const [playing, setPlaying] = useState(null);
  const [limit, setLimit] = useState(12);
  const screen = useRef(null);
  const chosen = playing || items[0];
  const rest = items.filter(entry => entry.videoId !== chosen?.videoId);
  const pick = entry => {
    setPlaying(entry);
    screen.current?.scrollIntoView({block: "nearest"});
  };
  const title = today ? "Дом-2 — сегодняшний выпуск" : home ? "Видео и эфиры" : "Видео Дома-2";
  return <section className="d-videos" id="watch">
    <span id="archive" />
    {!home && <Heading title={title} icon={today ? undefined : "tv"} page
      href={today ? "/archive" : "/dom-2-segodnyashniy-vypusk"}
      more={today ? "Все видео" : "Сегодняшний выпуск"}/>}
    {today && chosen && !isToday && !chosen.live && !playing && <p className="d-note">Сегодняшний выпуск пока не опубликован. Ниже можно посмотреть предыдущие видео.</p>}
    <div className={home || rest.length ? "d-theater" : "d-theater d-solo"}>
      <div className="d-player" ref={screen}>
        {chosen ? <Player item={chosen} autoplay={!!playing}/> : <div className="d-standby">
          <div className="d-poster-logo" aria-hidden="true"><b>ДОМ-2</b><LiveMark/></div>
          <p>Новый выпуск появится здесь</p>
          <a className="d-btn" href={YOUTUBE_CHANNEL_URL} target="_blank" rel="noreferrer">
            <Icon name="youtube" size={23}/>Открыть YouTube<Icon name="out" size={16}/>
          </a>
        </div>}
        <div className="d-player-foot">
          {chosen ? <div>
            <VideoMeta item={chosen}/>
            {home ? <h1>{playing ? chosen.title : <a href="/dom-2-segodnyashniy-vypusk">{chosen.title}</a>}</h1> : <h2>{chosen.title}</h2>}
          </div> : home ? <h1><Icon name="tv" size={25}/><a href="/dom-2-segodnyashniy-vypusk">Последний выпуск Дома-2</a></h1> : <h2>Ждём публикации на YouTube</h2>}
          {chosen ? <a className="d-more" href={chosen.videoUrl} rel="noreferrer" target="_blank">YouTube<Icon name="out" size={17}/></a>
            : <a className="d-more" href={home || today ? "/archive" : "/news"}>{home || today ? "Архив выпусков" : "Свежие новости"}<Icon name="right" size={17}/></a>}
        </div>
        {home && chosen && !rest.length && <a className="d-more d-archive-link" href="/archive">Архив выпусков <Icon name="right" size={16}/></a>}
      </div>
      {rest.length > 0 ? <aside className="d-list"><h3>Архив выпусков</h3>
        {rest.slice(0,3).map(item => <button key={item.videoId} onClick={() => pick(item)}>
          <Preview item={item}/><span className="d-list-meta"><VideoMeta item={item}/><strong>{item.title}</strong></span>
        </button>)}
        <a href={home || today ? "/archive" : YOUTUBE_CHANNEL_URL} className="d-more">{home || today ? "Все видео" : "На YouTube"} <Icon name="right" size={16}/></a>
      </aside> : children}
    </div>
    {!home && !today && rest.length > 3 && <>
      <h2 className="d-subtitle">Архив видео</h2>
      <div className="d-grid">
        {rest.slice(3,3+limit).map(item => <button className="d-card" key={item.videoId} onClick={() => pick(item)}>
          <Preview item={item}/><span className="d-list-meta"><VideoMeta item={item}/><strong>{item.title}</strong></span>
        </button>)}
      </div>
      {rest.length > 3+limit && <button className="d-btn d-more-btn" onClick={() => setLimit(v=>v+12)}>Показать ещё</button>}
    </>}
  </section>;
}

export function Shorts({ items, home = false }) {
  const [index, setIndex] = useState(-1);
  const [limit, setLimit] = useState(18);
  const dialog = useRef(null);
  const active = items[index];
  return <section className="d-shorts" id="shorts">
    <Heading title="Shorts" icon="shorts" page={!home} href={home ? "/shorts" : YOUTUBE_SHORTS_URL} more={home ? "Все Shorts" : "На YouTube"}/>
    {!items.length ? <EmptyShorts/> : <div className={items.length === 1 ? "d-short-grid d-short-single" : "d-short-grid"}>
      {items.slice(0,limit).map((item,i) => <button key={item.videoId} onClick={() => {setIndex(i);dialog.current.showModal();}}>
        <Photo src={item.image}/>
        <span className="d-play"><Icon name="play" size={19}/></span>
        <strong>{item.title}</strong>
      </button>)}
    </div>}
    {items.length > limit && <button className="d-btn d-more-btn" onClick={() => setLimit(v=>v+18)}>Показать ещё</button>}
    <dialog aria-label="Смотреть Shorts" className="d-dialog" ref={dialog} onClose={() => setIndex(-1)} onClick={e => { if (e.target===dialog.current) dialog.current.close(); }}>
      {active && <div>
        <div className="d-dialog-bar">
          <a href={active.videoUrl} target="_blank" rel="noreferrer">YouTube <Icon name="out" size={16}/></a>
          {items.length > 1 && <>
            <button onClick={() => setIndex(index-1)} disabled={!index} aria-label="Предыдущий Shorts"><Icon name="prev"/></button>
            <button onClick={() => setIndex(index+1)} disabled={index===items.length-1} aria-label="Следующий Shorts"><Icon name="next"/></button>
          </>}
          <button aria-label="Закрыть" onClick={() => dialog.current.close()}><Icon name="close" size={25}/></button>
        </div>
        <Player item={active} autoplay/>
      </div>}
    </dialog>
  </section>;
}
