"use client";
import {useEffect,useState} from "react";
import Image from "next/image";
import {Icon} from "../icons";
import s from "./banner.module.css";

const scenes=[
  ["Примерь","новый образ","Загрузи селфи и посмотри, какой ты можешь быть. Первое фото бесплатно.",["waves","scarlet","show"]],
  ["Смени","причёску","Гладкое каре, короткая пикси или голливудские волны? Посмотри, что тебе идёт.",["hair1","waves","hair2"]],
  ["Выбери","платье","От маленького чёрного до роскошного атласа. В коллекции десять фасонов.",["dress2","scarlet","dress3"]],
  ["Собери","гардероб","Спорт, уютные пижамы, образы для офиса и вечера. Выбирай под настроение.",["look5","look2","look10"]],
  ["Добавь","макияж","Попробуй нежный румянец, вечернюю помаду или лёгкую ретушь.",["makeup","glam","retouch"]],
  ["Подбери","фильтр","Тёплая плёнка, чёрно-белый портрет или настроение кино.",["makeup","makeup","makeup"]],
  ["Смени","фон","Солнечная фотостудия, вид на Париж или цветущий сад.",["loft","paris","flowers"]],
  ["Выбери","оттенок","Медь, блонд или шоколад? В студии 16 оттенков для волос и 6 тонов для улыбки.",["lookb4","lookb3","lookb2"]],
  ["Стань","звездой","Примерь образ звезды реалити-шоу или укрась обложку глянца.",["cover","show","date"]],
];
export function Studio(){
  const [current,setCurrent]=useState(0);
  const [paused,setPaused]=useState(false);
  useEffect(()=>{
    if(paused)return;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer=setInterval(()=>{
      if(!document.hidden&&!motion.matches)setCurrent(i=>(i+1)%scenes.length);
    },4300);
    return ()=>clearInterval(timer);
  },[paused]);
  const [title,accent,text,pictures]=scenes[current];
  return <section className={s.hero} id="studio" aria-label="Фотостудия">
    <a href="/studio" aria-label="Открыть фотостудию. Примерить образ по селфи">
      <div className={s.copy}>
        <div className={s.kicker}><Icon name="star" size={21}/> Фотостудия Дом-2 Live</div>
        <div key={current} className={s.title}>
          <h2>{title} <em>{accent}</em></h2><p>{text}</p>
        </div>
        <span className={s.cta}>Открыть фотостудию <Icon name="right" size={19}/></span>
      </div>
      <div className={s.art} aria-hidden="true">
        <div className={s.cards} key={current}>
          {pictures.map((src,i)=><span key={i}>
            <Image alt="" src={"/studio/"+src+".webp"} unoptimized fill style={{filter:current===5?["sepia(.55)","grayscale(1) contrast(1.2)","saturate(1.4)"][i]:"none"}}/>
          </span>)}
        </div>
        <Icon name="star" size={44} className={s.glint}/>
      </div>
    </a>
    <div className={s.controls}>
      <button aria-label={paused?"Запустить показ образов":"Остановить показ образов"} onClick={()=>setPaused(!paused)}>{paused?<Icon name="play" size={14}/>:<svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><rect x="3" y="2" width="3" height="12" rx="1"/><rect x="10" y="2" width="3" height="12" rx="1"/></svg>}</button>
      {scenes.map(([v,n],i)=><button key={n} onClick={()=>{setCurrent(i);setPaused(true)}} aria-label={v+" "+n} aria-pressed={current===i}><i/></button>)}
    </div>
  </section>;
}
