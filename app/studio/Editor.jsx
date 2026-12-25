"use client";
import {useEffect,useRef,useState} from "react";
import Image from "next/image";
import {catalog,itemById,packs,price,sections} from "../../lib/studio/catalog";

import {Icon} from "../icons";
import s from "./studio.module.css";

async function api(action,data,headers={}) {
  const resp=await fetch("/api/studio/"+action,{cache:"no-store",method:data?"POST":"GET",
    headers:{"X-Photo-Studio":"1",...headers}, body:data instanceof Blob ? data : data?JSON.stringify(data):undefined});
  const result=await resp.json().catch(()=>({}));
  if(!resp.ok)throw Error(result.error||"Нет ответа от студии. Проверь подключение.");
  return result;
}
function resultUrl(photo,download=false) {
  return "/api/studio/photo?id="+photo.id+"&version="+(photo.watermark?"free":"full")+(download?"&download=1":"");
}

function Lock(){
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></svg>;
}
function StylePreview({o}) {
  if(!o.color)return <Image src={"/studio/"+(o.preview||o.id)+".webp"} style={{filter:o.filter}} fill alt="" unoptimized/>;
  if(o.section==="Цвет волос")return <span className={s.hairColor} style={{backgroundColor:o.color}}/>;
  return <span className={s.tooth}>
    <svg width="75%" height="67%" viewBox="0 0 72 60" aria-hidden="true" fill={o.color}>
      <path d="M6 8Q16 1 29 4L36 9L43 4Q56 1 66 8Q71 13 66 45Q64 54 57 54H42Q37 54 36 49Q35 54 30 54H15Q7 54 6 44Q1 14 6 8Z" stroke="#0002" strokeWidth="1.4"/>
      <path d="M36 10V49" stroke="#493f412f" strokeWidth="2"/>
    </svg>
  </span>;
}

function PurchaseCode({order}) {
  const [copied,setCopied]=useState(false);
  return <details className={s.recovery}>
    <summary>Сохранить код покупки · {order.count} фото</summary>
    <p>По этому коду можно перенести остаток на другое устройство. Сами фотографии не переносятся. Никому не отправляй код.</p>
    <code>{order.code}</code>
    <button className={s.link} onClick={async()=>{try{await navigator.clipboard.writeText(order.code);setCopied(true)}catch{setCopied(false)}}}>{copied?"Скопировано":"Скопировать код"}</button>
  </details>;
}

export default function Editor() {
  const [step,setStep]=useState("edit");
  const [tab,setTab]=useState("Причёски");
  const [item,setItem]=useState(itemById("waves"));
  const [state,setState]=useState(null);
  const [portrait,setPortrait]=useState(null);
  const [consent,setConsent]=useState(false);
  const [photoId,setPhotoId]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState("");
  const [paymentMessage,setPaymentMessage]=useState("");
  const [invoice,setInvoice]=useState("");
  const [recovery,setRecovery]=useState("");
  const [removeMark,setRemoveMark]=useState(false);
  const [family,setFamily]=useState("Все");
  const [expanded,setExpanded]=useState(false);
  const [useTemplate,setUseTemplate]=useState(false);
  const grid=useRef(null);
  const actionPanel=useRef(null);
  const [back,setBack]=useState("edit");
  const [size,setSize]=useState(1);
  const [confirm,setConfirm]=useState(false);
  const input=useRef(null);
  const top=useRef(null);
  const user=state?.account;
  const free=item.access==="trial" && (!user || (user.trial&&user.credits===0));
  const hasCredit=user?.credits>0 && (item.access!=="pack"||user.full) && state?.ai;
  const allowed=free||hasCredit;
  const chosen=state?.photos.find(o=>o.id===photoId);
  const all=catalog.filter(o=>o.section===tab);
  const families=[...new Set(all.map(o=>o.family).filter(Boolean))];
  const rows=family==="Все"?all:all.filter(o=>o.family===family);
  const needSmile=tab==="Тон зубов" && portrait && !portrait.teethVisible;
  const hasTrial=!user||user.trial&&user.credits===0;
  const target=back==="result"&&chosen?.watermark&&removeMark?chosen.id:"";
  const payable=state?.payments && (size<=state.maxPack || (target&&size===1));
  const pending=state?.pending;
  const packSection=tab==="Причёски"||tab==="Платья";
  const locked=o=>!(o.access==="trial" && hasTrial) && !(user?.credits>0 && (o.access!=="pack"||user.full)&&state?.ai);
  const mode=state?.ai&&!(free&&useTemplate)?"openai":"template";
  const working=!!busy;
  function go(page) {
    setStep(page);setError("");setConfirm(false);
    if(top.current)top.current.scrollIntoView({behavior:"instant",block:"start"});
  }
  async function refresh(){
    const next=await api("state");
    setState(next);
    return next;
  }
  useEffect(()=>{
    let alive=true;
    const order=new URLSearchParams(window.location.search).get("order");
    api("state").then(next=>{
      if(!alive)return;
      setState(next);
      if(order&&/^d2[st]_[0-9a-f]{32}$/.test(order)){
        setInvoice(order);setStep("photos");
        window.history.replaceState(null,"","/studio");
      } else if(next.pending?.id) setInvoice(next.pending.id);
    }).catch(()=>{if(alive)setError("Не удалось открыть студию. Проверь подключение и попробуй ещё раз.")});
    return ()=>{alive=false};
  },[]);
  useEffect(()=>{
    if(!invoice)return;
    let stopped=false,checking=false;
    async function check(){
      if(document.hidden||checking||stopped)return;
      checking=true;
      try {
        const info=await api("check",{id:invoice});
        if(stopped)return;
        if(info.state==="paid"){
          const next=await refresh();
          if(stopped)return;
          setInvoice("");setConsent(false);setError("");
          setPaymentMessage(info.unlocked?"Оплата прошла. Фото без водяного знака готово.":"Оплата прошла. Доступно фото: "+next.account.credits+".");
          if(info.unlocked){
            const result=next.photos.find(o=>!o.watermark&&o.id===info.photo);
            if(result){setPhotoId(result.id);go("result")}else go("photos");
          } else go("edit");
        } else if(!["starting","pending"].includes(info.state)||info.expires<Date.now()){
          await refresh();setInvoice("");setPaymentMessage("Оплата не завершена. Если деньги списаны, проверь заказ по коду покупки.");
        }
      }catch(e){
        if(!stopped)setPaymentMessage(e.message);
      }finally{checking=false}
    }
    check();
    const timer=setInterval(check,7000);
    window.addEventListener("focus",check);
    return ()=>{stopped=true;clearInterval(timer);window.removeEventListener("focus",check)};
  },[invoice]);
  useEffect(()=>{
    if (!state?.busy) return;
    const interval=setInterval(()=>refresh().catch(()=>{}),3500);
    return ()=>clearInterval(interval);
  },[state?.busy]);
  useEffect(()=>()=>{
    if(portrait?.url)URL.revokeObjectURL(portrait.url);
  },[portrait]);
  function rates(from="edit",count=1) {
    setSize(count);setBack(from);setRemoveMark(false);go("prices");
  }
  async function run(note,task) {
    if(working)return;
    setBusy(note);setError("");
    try{await task()}catch(e){setError(e instanceof TypeError?"Проверь интернет и открой «Мои фото». Если снимок готов, он будет там.":e.message)}
    finally{setBusy("")}
  }
  function selectFile(e) {
    const file=e.target.files?.[0];
    e.target.value="";
    if(!file)return;
    setConsent(false);
    setPortrait(null);
    run("Проверяем лицо на твоём устройстве…",async()=>{
      const {prepare}=await import("../../lib/studio/prepare");
      const data=await prepare(file);
      setPortrait({...data,url:URL.createObjectURL(data.blob)});
    });
  }
  function create() {
    if(!allowed)return rates("edit",item.access==="pack"?5:1);
    if(!portrait)return input.current?.click();
    if(needSmile)return setError("Выбери селфи с открытой улыбкой, чтобы были видны зубы.");
    if(!consent)return setError("Подтверди согласие на обработку фото.");
    run(mode==="openai"?"Создаём образ. Это может занять до двух минут…":"Примеряем образ…",async()=>{
      try {
        if(!user)await api("start",{});
        const r=await api("create",portrait.blob,{"Content-Type":"image/jpeg","x-engine":mode,"x-style":item.id,"x-consent":"portrait-v1","x-points":JSON.stringify(portrait.points)});
        const next=await refresh();
        setPhotoId(r.id);setPortrait(null);setConsent(false);
        go(next.photos.some(p=>p.id===r.id)?"result":"photos");
      } catch(e) {
        const next=await refresh().catch(()=>null);
        if(next?.ai!==state.ai)setConsent(false);
        if(next?.photos?.[0] && !state.photos.some(o=>o.id===next.photos[0].id)){
          setPhotoId(next.photos[0].id);setPortrait(null);setConsent(false);go("result");return;
        }
        throw e;
      }
    });
  }
  function remove() {
    if(!confirm)return setConfirm(true);
    run("Удаляем…",async()=>{await api("remove",{id:chosen.id});await refresh();go("photos")});
  }
  function orderPhotos(){
    run("Готовим счёт…",async()=>{
      if(!user)await api("start",{});
      const order=await api("checkout",{count:size,photo:target});
      await refresh();setInvoice(order.id);setPaymentMessage("");go("photos");
    });
  }
  function recoverPurchase(){
    run("Проверяем покупку…",async()=>{
      if(!user)await api("start",{});
      const r=await api("recover",{code:recovery});
      await refresh();setRecovery("");setConsent(false);setPaymentMessage("Доступно фото по коду: "+r.restored+".");go("photos");
    });
  }
  function unlock(){
    if(!user?.credits){rates("result");setRemoveMark(true);return}
    run("Готовим оригинал…",async()=>{await api("unlock",{id:chosen.id});await refresh()});
  }
  function chooseTab(name) {
    setTab(name);setError("");setFamily("Все");setExpanded(false);
    if(grid.current)grid.current.scrollTop=0;
    setItem(catalog.find(o=>o.section===name));
  }
  const message=error||busy||(!state?"Открываем студию…":state.busy?"Предыдущее фото ещё создаётся. Результат появится в «Моих фото».":"");
  const notice=message?<p className={error?s.error:s.note} role={error?"alert":"status"}>{busy&&<span className={s.spinner}/>}{message}</p>:null;
  const cost=packSection?price(5):price(1);
  return <div className={s.shell} ref={top}>
    <div className={s.head}>
      <h1><button className={s.logo} disabled={working} onClick={()=>go("edit")}><Icon name="star" size={28}/>Фотостудия</button></h1>
      <button disabled={working} className={s.nav} onClick={()=>rates(step==="result"?step:"edit")}>Цены</button>
      <button disabled={working} className={s.nav} onClick={()=>{go("photos");refresh().catch(()=>setError("Проверь подключение."))}}>Мои фото</button>
    </div>
    {paymentMessage&&<p role="status" className={s.received}>{paymentMessage}<button onClick={()=>setPaymentMessage("")} aria-label="Скрыть сообщение">×</button></p>}
    {step==="edit"&&<p className={s.intro}>{user?.credits?"Без водяного знака · Доступно фото: "+user.credits+".":hasTrial?"Одно бесплатное фото на выбор. Примерь голливудские волны, алое платье или образ звезды реалити-шоу.":"Бесплатная примерка использована. Снимки хранятся 24 часа."} <button className={s.link} onClick={()=>rates("edit")}>От $1 / 100 ₽</button></p>}
    {pending&&step!=="photos"&&<button className={s.resume} disabled={working} onClick={()=>go("photos")}>Перейти к счёту · {price(pending.count)} →</button>}
    <div className={s.inner} aria-busy={working}>
    {step==="edit"&& <div className={s.columns}>
      <div className={s.tools}>
        <h2>Выбери раздел</h2>
        <div className={s.tabs} aria-label="Категории образов">
          {sections.map(name=>{
            const first=catalog.find(o=>o.section===name);
            return <button key={name} aria-pressed={name===tab} disabled={working} onClick={()=>chooseTab(name)}>
              <span className={s.mini}><StylePreview o={first}/></span>
              <span>{name}<small>{first.access==="trial"&&hasTrial?"Пробный образ":price(1)}</small></span>
              <Icon name="next" size={16}/>
            </button>
          })}
        </div>
        <button className={s.priceLink} disabled={working} onClick={()=>rates("edit",5)}><Lock/>5 фото · {price(5)}</button>
      </div>
      <div className={s.upload}>
        <div className={s.between}><h2>Твоё фото</h2><span className={s.badge}>{free?"1 бесплатно":allowed?"Осталось: "+user.credits:"После оплаты"}</span></div>
        <input ref={input} hidden onChange={selectFile} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Загрузить селфи"/>
        <button type="button" disabled={working} className={s.canvas} onClick={()=>input.current?.click()}>
          {portrait?<Image src={portrait.url} unoptimized fill alt="Твой исходный портрет"/>:<>
            <span className={s.plus}><svg width="31" height="31" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M9 4H5a2 2 0 0 0-2 2v13c0 1 .9 2 2 2h14c1 0 2-1 2-2v-5M3 17l6-6 5 5 3-3 4 4M17 2v8m-4-4h8"/><circle cx="8.5" cy="8" r="1"/></svg></span>
            <strong>Загрузить селфи</strong>
            <small>JPG, PNG, WebP · до 12 МБ</small>
          </>}
          {portrait&&<span className={s.swap}>Заменить фото</span>}
        </button>
        {!portrait&&<p className={s.hint}>Одно лицо крупным планом. Смотри прямо в камеру, без очков и сильных теней.</p>}
        {portrait&&!working&&<button className={s.reset} onClick={()=>{setConsent(false);setPortrait(null);setError("")}}>Убрать селфи</button>}
        {notice}
      </div>
      <div className={s.picker}>
        <div className={s.between}><h2>{tab}</h2><span className={s.counter}>{rows.length}</span></div>
        {families.length>0&&<div className={s.chips}>
          {["Все",...families].map(f=><button key={f} aria-pressed={family===f} disabled={working} onClick={()=>{setFamily(f);setExpanded(false);grid.current.scrollTop=0}}>{f}</button>)}
        </div>}
        {tab==="Тон зубов"&&<p className={s.explain}>{needSmile?"Зубы не видны. Для этого эффекта выбери фото с открытой улыбкой.":"Для этого эффекта нужна улыбка с видимыми зубами. Оттенки на экране примерные."}</p>}
        {tab==="Цвет волос"&&<p className={s.explain}>Оттенок волос без изменения длины и стрижки.</p>}
        <div ref={grid} className={s.grid} data-many={rows.length>4} data-wide={tab==="Одежда"} data-all={expanded}>
          {rows.map(o=>{
            const disabled=locked(o), active=o.id===item.id&&!disabled;
            return <button key={o.id} className={s.card} aria-pressed={active} data-locked={disabled}
              title={disabled?"После оплаты · "+price(o.access==="pack"?5:1):o.name}
              onClick={()=>{setError("");setItem(o);if(window.innerWidth<691){if(portrait)actionPanel.current?.scrollIntoView({block:"center"});else input.current?.click()}}} disabled={working||disabled}>
              <span className={s.picture} data-color={!!o.color}>
                <StylePreview o={o}/>
                {active&&<span className={s.tick}>✓</span>}
                {disabled&&<span className={s.shade}><Lock/><small>{o.access==="pack"?"В пакете":"100 ₽ / $1"}</small></span>}
              </span>
              <strong>{o.name}</strong>
            </button>})}
        </div>
        {rows.length>6&&<button className={s.expand} data-short={rows.length<=12} aria-expanded={expanded}
          onClick={()=>{setExpanded(!expanded);if(expanded)grid.current.scrollIntoView({block:"start"})}}>
          {expanded?"Свернуть ↑":"Показать все ("+rows.length+") ↓"}
        </button>}
        <button className={s.pack} disabled={working} onClick={()=>rates("edit",packSection?5:1)}>
          <Lock/><span>{packSection?"Вся коллекция · 5 фото":"Без водяного знака · 1 фото"}<b>{cost}</b></span><Icon name="next" size={18}/>
        </button>
      </div>
        <div className={s.footer} ref={actionPanel}>
          {free?<p><b>{item.name}</b> · Первое фото бесплатно с водяным знаком Дом-2 Live.</p>:
            <p><b>{tab}</b> · {!allowed?(item.access==="trial"?"Бесплатная примерка уже использована.":"Эта категория доступна после оплаты."):"Фото без водяного знака."}</p>}
          {allowed && <p className={s.mode}>{mode==="openai"?"Образ создаст OpenAI по твоему фото.":"Студия совместит твоё лицо с готовым образом."} Без регистрации. Фото доступно в этом браузере 24 часа.</p>}
          {free&&state?.ai&&(useTemplate||error)&&<button className={s.link} disabled={working}
            onClick={()=>{setUseTemplate(!useTemplate);setError("");setConsent(false)}}>
            {useTemplate?"Вернуться к OpenAI":"Попробовать по шаблону без OpenAI"}</button>}
          {portrait&&allowed&&<label className={s.consent}><input checked={consent} disabled={working} type="checkbox" onChange={e=>setConsent(e.target.checked)}/>
            <span>Мне есть 18 лет. Разрешаю обработать моё селфи {mode==="openai"?"на сайте и в OpenAI":"на сайте"}. <a target="_blank" rel="noreferrer" href="/studio/privacy">Подробнее</a></span>
          </label>}
          <button className={s.primary} disabled={working||!state||(!!portrait&&allowed&&(!consent||state.busy||!!needSmile))} onClick={create}>
            {!allowed?"Посмотреть тариф · "+price(item.access==="pack"?5:1):!portrait?"Выбрать фото":free?"Создать бесплатно":"Создать за 1 фото"}<Icon name="right" size={18}/>
          </button>
          {!allowed&&!state?.payments&&<span className={s.hint}>Приём платежей временно приостановлен.</span>}
          {!allowed&&hasTrial&&<button className={s.link} disabled={working} onClick={()=>chooseTab("Причёски")}>Вернуться к бесплатному образу</button>}
          {!!state?.photos?.length&&<button className={s.link} disabled={working} onClick={()=>go("photos")}>Посмотреть мои фото</button>}
        </div>
    </div>}
    {step==="photos"&&state&&<div className={s.photos}>
      <h2>Мои фото</h2>
      {pending&&<div className={s.bill}>
        <strong>Счёт за {pending.count} фото · {price(pending.count)}</strong>
        <p>Сохрани код покупки. Оплата откроется в новой вкладке. Когда вернёшься сюда, студия проверит платёж автоматически.</p>
        <PurchaseCode order={pending}/>
        {pending.url&&<a className={s.primary} href={pending.url} target="_blank" rel="noreferrer noopener">Оплатить {pending.count*100} ₽</a>}
        <button className={s.link} disabled={working} onClick={()=>run("Проверяем…",async()=>{const o=await api("check",{id:pending.id});await refresh();if(o.state==="paid"){setInvoice("");setPaymentMessage("Оплата подтверждена.")}else setPaymentMessage("Касса ещё не подтвердила оплату.")})}>Проверить оплату</button>
      </div>}
      {!!user?.credits&&<p className={s.note}>Осталось фото без водяного знака: {user.credits}</p>}
      {state.purchases?.filter(o=>o.remaining>0).map(o=><PurchaseCode key={o.id} order={o}/>)}
      <details className={s.recovery}><summary>Восстановить покупку по коду</summary><p>Перенесутся только неиспользованные фото. Старый код перестанет действовать.</p>
        <input type="password" maxLength={60} autoComplete="off" aria-label="Код покупки" value={recovery} placeholder="Вставь код покупки" onChange={e=>setRecovery(e.target.value)}/>
        <button className={s.link} disabled={working||!recovery} onClick={recoverPurchase}>Восстановить</button>
      </details>
      <p>Твои снимки видны только в этом браузере и хранятся 24 часа. На общем устройстве удали их сразу после скачивания. Очистка cookies закроет доступ.</p>
      {notice}
      {state.photos.length?<div className={s.saved}>{state.photos.map(o=><button className={s.card} key={o.id} onClick={()=>{setPhotoId(o.id);go("result")}}>
        <span className={s.picture}><Image src={resultUrl(o)} alt="" fill unoptimized/></span>
        <strong>{itemById(o.style)?.name}</strong><small>{o.watermark?"С водяным знаком":"Без водяного знака"}</small>
      </button>)}</div>:<p>{user?.trial||!user?"Здесь появится твой снимок. Твоя бесплатная примерка ещё доступна.":"Сохранённых фото нет. Бесплатная примерка уже использована."}</p>}
      <button className={s.primary} disabled={working} onClick={()=>go("edit")}>К образам</button>
    </div>}
    {step==="photos"&&!state&&notice}
    {step==="result"&&chosen&&<div className={s.result}>
      <div className={s.finished}><Image alt="Твоя примерка" src={resultUrl(chosen)} unoptimized fill/></div>
      <div className={s.footer}>
        <div className={s.eyebrow}><Icon name="star" size={20}/> Твоё фото</div>
        <h2>{itemById(chosen.style)?.name}</h2>
        <p>Скачай до {new Date(chosen.expires).toLocaleString("ru-RU",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})} по твоему времени.</p>
        {notice}
        <a className={s.primary} href={resultUrl(chosen,true)} download="dom2-live.jpg">Скачать фото ↓</a>
        {chosen.watermark&&<button className={s.outline} disabled={working} onClick={unlock}>Без водяного знака · {user?.credits?"1 фото":price(1)}</button>}
        {chosen.watermark&&!user.credits&&<small>Сними водяной знак на этом фото без повторной генерации.</small>}
        <small>На общем устройстве скачай снимок и удали его из студии.</small>
        <button className={s.link} disabled={working} onClick={()=>go("edit")}>Другие образы</button>
        <button className={s.back} disabled={working} onClick={remove}>{confirm?"Подтвердить удаление навсегда":"Удалить фото"}</button>
        {confirm&&<button className={s.link} onClick={()=>setConfirm(false)}>Отмена</button>}
      </div>
    </div>}
    {step==="prices"&&<div className={s.narrow}>
      <button className={s.back} onClick={()=>go(back)}><Icon name="back" size={16}/>Назад</button>
      <h2>{target?"Снять водяной знак":"Фото без водяного знака"}</h2>
      {target?<p>Одна обработка откроет этот снимок без знака. Остальные останутся на балансе. Если снимок удалён, сохраним все оплаченные обработки.</p>:<p>Выбери количество снимков. Оплата разовая, без подписки.</p>}
      <div className={s.rates}>
      {packs.map(p=><button key={p.count} disabled={working} aria-pressed={p.count===size} onClick={()=>setSize(p.count)}>
        <span>{p.count} фото {p.count===5&&<small>Все причёски и платья</small>}</span><b>${p.usd} / {p.rub} ₽</b>
      </button>)}
      </div>
      <p>За одно оплаченное фото можно получить чистую версию готового снимка или создать новый образ. Смена фона всегда платная.</p>
      <p>Пакет на 5 фото открывает все 18 причёсок и 10 платьев. Комбинируй образы по своему выбору.</p>
      <small>Доллары указаны для ориентира по тарифу студии. Счёт выставляется в рублях. На странице оплаты выбери доступный способ, например СБП или криптовалюту.</small>
      {notice}
      {pending?<button className={s.primary} onClick={()=>go("photos")}>Открыть текущий счёт</button>:payable?
        <button className={s.primary} disabled={working} onClick={orderPhotos}>Получить счёт на {size*100} ₽</button>:
        <p className={s.note}>{state?.payments?"Нет свободных обработок для этого пакета. Новый счёт не выставлен.":"Приём платежей временно приостановлен."}</p>}
      <button className={s.link} disabled={working} onClick={()=>go("edit")}>К образам</button>
    </div>}
    </div>
  </div>;
}
