"use client";

import Image from "next/image";
import { useState } from "react";
import { Icon } from "./icons";
import styles from "./hub.module.css";

export function HubBanner() {
  const [paused, setPaused] = useState(false);
  return <aside className={styles.banner} aria-label="Реклама Brabus Hub" data-paused={paused}>
    <a href="https://brabushub.ru/" rel="sponsored noopener" target="_blank">
      <div className={styles.art}>
        <svg viewBox="0 0 360 120" aria-hidden="true" fill="none" stroke="#ff8833">
          <path d="M1 15h54l25 25h52m-132 9h43l21 21h70M0 105h50l23-23h49m35-13h37l32-32h53l32-32h40M130 89h93l21-21h82m-199-12h63l31-31h34L278 2" strokeOpacity=".21"/>
          <path className={styles.pulse} d="M1 15h54l25 25h52m-132 9h43l21 21h70M0 105h50l23-23h49m35-13h37l32-32h53l32-32h40M130 89h93l21-21h82m-199-12h63l31-31h34L278 2"/>
          <g fill="#ffad60"><circle cx="55" cy="15" r="1.6"/><circle cx="64" cy="70" r="1.8"/><circle cx="73" cy="82" r="1.5"/><circle cx="194" cy="69" r="1.7"/><circle cx="223" cy="89" r="1.5"/></g>
        </svg>
        <picture>
          {!paused && <source media="(prefers-reduced-motion: no-preference)" srcSet="/hub/brand-brain-loop.webp"/>}
          <Image width={112} height={112} loading="eager" unoptimized alt="" src="/hub/brand-brain-still.webp"/>
        </picture>
      </div>
      <div className={styles.identity}><strong>BRABUS <span>HUB</span></strong><small>Реклама · brabushub.ru</small></div>
      <div className={styles.message}><strong>IT-услуги для бизнеса</strong><span>Разовая помощь и поддержка по подписке</span></div>
      <span className={styles.cta}>Выбрать услугу<Icon name="out" size={18}/></span>
    </a>
    <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Включить анимацию" : "Остановить анимацию"}>
      {paused ? <Icon name="play" size={13}/> : <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="3" y="2" width="3" height="12" rx="1"/><rect x="10" y="2" width="3" height="12" rx="1"/></svg>}
    </button>
  </aside>;
}
