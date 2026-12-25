export function Icon({ name, size = 20, ...rest }) {
  const paths = {
    right: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    back: <path d="M20 12H4m6-6-6 6 6 6"/>,
    prev: <path d="m14.5 6-6 6 6 6"/>,
    next: <path d="m9.5 6 6 6-6 6"/>,
    out: <path d="M6 18 18 6M6 6h12v12"/>,
    close: <path d="m6 6 12 12M6 18 18 6"/>,
    search: <><circle cx="10.7" cy="10.7" r="7.6"/><path d="m16.5 16.5 4.6 4.6"/></>,
    clock: <><circle cx="12" cy="12" r="9.3"/><path d="M12 6.6V12l3.6 2"/></>,
    heart: <path d="M12 21C10 19 2 14.5 2 8.4 2 2.7 9 .5 12 6 15 .5 22 2.7 22 8.4 22 14.5 14 19 12 21Z"/>,
    flash: <path fill="currentColor" d="m13.6 2-10 11.2h7.2l-1 8.8L21 9.2h-8.4z"/>,
    star: <path d="M10 4c.9 5.9 2.3 7.6 8 8.5-5.7.9-7.1 2.6-8 8.5-.9-5.9-2.3-7.6-8-8.5C7.7 11.6 9.1 9.9 10 4ZM19 2v5m-2.5-2.5h5"/>,
    news: <><path d="M4 4h14v14a2 2 0 0 0 4 0V8h-4M4 4v14a2 2 0 0 0 2 2h14M8 9h6M8 13h6M8 17h2"/></>,
    tv: <><rect x="2" y="4" width="20" height="14.5" rx="4"/><path d="M8 21.5h8"/><path fill="currentColor" strokeWidth="1" d="m10 8 5.5 3.2L10 14.5z"/></>,
    play: <path fill="currentColor" d="M7.4 4.6a.7.7 0 0 1 1.1-.55l11.2 7.3a.76.76 0 0 1 0 1.3l-11.2 7.3a.7.7 0 0 1-1.1-.55z"/>,
    shorts: <><path d="M10 3.8 6 6a4 4 0 0 0 .4 7.2l-.5.3a4.5 4.5 0 0 0 4.3 7.9l7.7-4.1a4 4 0 0 0-.3-7.1l.4-.2a4.5 4.5 0 0 0-4.2-8z"/><path d="m10.5 9.2 4.4 2.7-4.4 2.8z" fill="currentColor" strokeWidth="1"/></>,
    telegram: <path fill="currentColor" stroke="none" d="M21.8 3.2c.65.45.55 1.45.35 2.45l-3.07 14.4c-.24 1.27-1.03 1.64-2.16.91l-6.52-4.85c-.85-.59-.74-1.11-.17-1.67l7.52-7.07c.4-.39.16-.6-.31-.31L7.3 13.51c-.69.43-1.27.42-2.03.18L1.5 12.47c-1.23-.43-1.2-1.19.31-1.81L19.8 3.32c.8-.34 1.55-.44 2-.12Z"/>,
    youtube: <path fill="currentColor" fillRule="evenodd" stroke="none" d="M2.2 5.3C3.3 4 7.9 4 12 4s8.7 0 9.8 1.3c1 1.2 1.2 4.9 1.2 6.7s-.2 5.5-1.2 6.7C20.7 20 16.1 20 12 20s-8.7 0-9.8-1.3C1.2 17.5 1 13.8 1 12s.2-5.5 1.2-6.7Zm7.7 3.1v7.2l6-3.6z"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>{paths[name]}</svg>;
}

export function Brand() {
  return <a className="d-brand" href="/" aria-label="Дом-2 Live — главная">
    <svg aria-hidden="true" viewBox="0 0 52 49" width="49" height="46">
      <path fill="#ff705a" d="M2.5 26.9 10 8C13.2-.4 24.3-1.8 31 5L45 20 25 42Z"/>
      <path fill="#fa245d" d="M2 24C-3.5 11.9 10 1.5 20.4 8.1l5.4 3.6 5.7-4C42.8-.1 55.7 13.3 49 25 45.2 31.6 33.7 41 28.3 45.4a4 4 0 0 1-5 0C17.1 40.5 5.4 31.1 2 24Z"/>
      <path fill="#dc135b" d="M11.3 34.5C21 39 37 24 44.8 18c1.8-1.3 3.6-2.2 5.2-2.7 1.4 3 .5 7.1-1 9.7-4.5 7.6-14.1 14.9-20.7 20.4a4 4 0 0 1-5 0Z"/>
      <path fill="white" fillRule="evenodd" d="M12.5 24a1.3 1.3 0 0 1-.8-2.3L24.5 12a2 2 0 0 1 2.6 0l5.9 4.5v-3.3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v6.3l2.9 2.2A1.3 1.3 0 0 1 39 24h-3v7.8a2.2 2.2 0 0 1-2.2 2.2H18a2.2 2.2 0 0 1-2.2-2.2V24Zm10-3.2v9.4a.6.6 0 0 0 1 .5l7.4-4.6a.7.7 0 0 0 0-1.2l-7.4-4.6a.6.6 0 0 0-1 .5Z"/>
    </svg>
    <b>ДОМ-2</b>
    <LiveMark/>
  </a>;
}

export function LiveMark() {
  return <svg className="d-live" viewBox="0 0 76 49" fill="none" stroke="currentColor" strokeWidth="4.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 27C16 24 31 5 25 4 20 3 6 26 7 37c1 8 14-5 25-3M25 39c-8 2-18 4-21 2M32 23c-9 21 1 10 8 1m-5-9 .7-1m5 7c-3 15 0 19 9 2 4-8-2-5 1 0 3 5 13 1 14-3 1-5-9 0-10 7-1 8 10 5 18-3"/>
    </svg>;
}
