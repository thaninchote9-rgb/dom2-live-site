import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {readFileSync} from "node:fs";
import path from "node:path";
import {database,transaction,keyForStudio,reject,throttle,freeSlots} from "./store";
import {packs} from "./catalog";

const sandbox=()=>process.env.STUDIO_PAY_ENV==="sandbox";
const prefix=()=>sandbox()?"d2t_":"d2s_";
const key=()=>process.env.VPN_SITE_SECRET||"";
function sign(raw,purpose) {
  if(key().length<32)reject(503,"Касса не подключена.");
  return createHmac("sha256",key()).update("dom2-studio-v1/"+purpose+"\n"+raw).digest("hex");
}

export function paymentsOn(){
  if(!process.env.STUDIO_ROOT||key().length<32)return false;
  if(sandbox())return true;
  try{return readFileSync(path.join(process.env.STUDIO_ROOT,"payments.enabled"),"utf8").trim()==="live"}catch{return false}
}
const codeFor=(o)=>sign(o.id+":"+o.owner+":"+o.revision,"restore").slice(0,32);
const codeHash=(code)=>sign(code,"lookup");
const publicOrder=o=>o?{
  id:o.id,count:o.qty,state:o.state,created:o.created,expires:o.expires,
  code:codeFor(o),remaining:o.remaining,unlocked:!!o.unlocked,photo:o.photo,
  ...(o.state==="pending"?{url:o.url}:{}),
}:null;

export function purchases(d,user) {
  if(!user||key().length<32)return {};
  const items=d.prepare(`SELECT * FROM orders WHERE owner=? AND (state='paid' OR
    (state='pending' AND expires>?) OR (state='starting' AND created>?))
    ORDER BY created DESC LIMIT 20`).all(user.id,Date.now(),Date.now()-120000);
  return {pending:publicOrder(items.find(o=>o.state!=="paid")),
    purchases:items.filter(o=>o.state==="paid").map(publicOrder)};
}
function tally(d,owner){
  const totals=d.prepare("SELECT coalesce(sum(remaining),0) AS credits, coalesce(max(qty=5 AND remaining>0),0) AS full FROM orders WHERE owner=? AND state='paid'").get(owner);
  d.prepare("UPDATE users SET credits=?,full_catalog=? WHERE id=?").run(totals.credits,totals.full,owner);
}
export function spend(d,owner,full=false){
  const receipt=d.prepare("SELECT id FROM orders WHERE owner=? AND state='paid' AND remaining>0 AND qty>=? ORDER BY (qty=5),created LIMIT 1").get(owner,full?5:1);
  if(!receipt)reject(402,"Нет доступных фото. Выбери пакет в разделе «Цены».");
  d.prepare("UPDATE orders SET remaining=remaining-1 WHERE id=?").run(receipt.id);
  tally(d,owner);
}
async function bridge(o,action,paymentId){
  if(!o.id.startsWith(prefix()))reject(400,"Неподходящий тип заказа.");
  const body=JSON.stringify({order:o.id,action,count:o.qty,ts:Date.now(),paymentId});
  const auth=sign(body,"invoice");
  let r;
  try{
    const res=await fetch("http://backend:3000/api/site/studio-pay",{
      method:"POST",headers:{"Content-Type":"application/json","X-Studio-Signature":auth},
      body,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12500),
    });
    if(res.ok)r=await res.json();
  }catch{/* Never trust a browser redirect or customer-submitted amount. */}
  if(!r||r.test!==sandbox()||r.currency!=="RUB"||r.order!==o.id||r.amount!==o.qty*100||r.count!==o.qty||
    !r.paymentId||(paymentId&&paymentId!==r.paymentId))reject(503,"Не удалось связаться с кассой. Если ты уже оплатила заказ, проверь его в «Моих фото».");
  return r;
}
export async function checkout(user,count,photo) {
  if(!paymentsOn())reject(503,"Приём платежей временно приостановлен.");
  const pack=packs.find(p=>p.count===count);
  if(!pack||typeof photo!=="string"||photo.length>32)reject(400,"Выбери количество фото от 1 до 5.");
  // Do not create new generation orders when the project key has expired.
  if(!sandbox()&&(!photo||count>1)){
    const token=keyForStudio();
    const valid=token&&await fetch("https://api.openai.com/v1/models/gpt-image-2.6-flare",{
      headers:{Authorization:"Bearer "+token},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(6500),
    }).then(r=>r.ok).catch(()=>false);
    if(!valid)reject(503,"Генерация временно недоступна. Новый счёт не выставлен.");
  }
  const now=Date.now();
  const o=transaction(d=>{
    const active=d.prepare("SELECT * FROM orders WHERE owner=? AND ((state='pending' AND expires>?) OR (state='starting' AND created>?)) ORDER BY created DESC LIMIT 1").get(user.id,now,now-120000);
    if(active){
      if(active.state==="pending"&&active.qty===count&&active.photo===photo)return active;
      reject(409,"У тебя есть открытый счёт. Проверь его в «Моих фото».");
    }
    if(photo && !d.prepare("SELECT id FROM photos WHERE id=? AND owner=? AND expires>? AND marked IS NOT NULL").get(photo,user.id,now+120000))
      reject(409,"Это фото уже открыто или скоро будет удалено. Проверь раздел «Мои фото».");
    if((count>1||!photo)&&(!keyForStudio()||freeSlots(d)<count+1))reject(409,"Сейчас не хватает доступных генераций. Новые пакеты временно недоступны.");
    throttle("checkout|"+user.id,6,60000);
    const order={id:prefix()+randomBytes(16).toString("hex"),qty:count,owner:user.id,revision:0,photo};
    d.prepare("INSERT INTO orders(id,owner,qty,state,photo,created,expires,restore) VALUES(?,?,?,'starting',?,?,?,?)")
       .run(order.id,user.id,count,photo,now,now+120000,codeHash(codeFor(order)));
    return order;
  });
  if(o.url)return publicOrder(o);
  const d=database();
  try{
    const r=await bridge(o,"create");
    if(!/^https:\/\/pay\.rollypay\.io\/pay\//.test(r.url)||!Number.isSafeInteger(r.expires)||r.expires<=Date.now())reject(502,"Касса не вернула ссылку на оплату.");
    d.prepare("UPDATE orders SET payment=?,url=?,expires=?,state=CASE WHEN state='starting' THEN 'pending' ELSE state END WHERE id=? AND (payment IS NULL OR payment=?)")
      .run(r.paymentId,r.url,r.expires,o.id,r.paymentId);
    return publicOrder(d.prepare("SELECT * FROM orders WHERE id=?").get(o.id));
  } catch(e){
    d.prepare("UPDATE orders SET state='failed' WHERE id=? AND state='starting'").run(o.id);
    throw e;
  }
}
function applyVerified(d,o,r){
  const now=Date.now();
  if(o.payment && o.payment!==r.paymentId)reject(409,"Номер счёта не совпал.");
  d.prepare("UPDATE orders SET payment=?, checked=? WHERE id=?").run(r.paymentId,now,o.id);
  if(r.review)return;
  if(["refunded","reversed","chargeback","charged_back"].includes(r.status)){
    d.prepare("UPDATE orders SET state='refunded',remaining=0 WHERE id=?").run(o.id);
    tally(d,o.owner);
  } else if(r.status==="paid" && !o.credited && o.state!=="refunded") {
    const unlock=o.photo?d.prepare("UPDATE photos SET marked=NULL WHERE owner=? AND id=? AND marked IS NOT NULL AND expires>?").run(o.owner,o.photo,now).changes:0;
    d.prepare("UPDATE orders SET state='paid',credited=?,remaining=qty-?,unlocked=? WHERE id=?").run(now,unlock,unlock,o.id);
    if(unlock)d.prepare("UPDATE totals SET value=value+1 WHERE name='unlocks'").run();
    tally(d,o.owner);
  } else if(["expired","failed","canceled","cancelled"].includes(r.status) && !o.credited){
    d.prepare("UPDATE orders SET state='canceled' WHERE id=?").run(o.id);
  }
}
async function sync(o,paymentId) {
  if(!paymentId||!o)reject(404,"Счёт не найден.");
  const r=await bridge(o,"check",paymentId);
  return transaction(d=>{
    const row=d.prepare("SELECT * FROM orders WHERE id=?").get(o.id);
    applyVerified(d,row,r);
    return d.prepare("SELECT * FROM orders WHERE id=?").get(o.id);
  });
}
export async function checkOrder(user,id){
  if(typeof id!=="string"||!id.startsWith(prefix()))reject(404,"Счёт не найден.");
  const o=database().prepare("SELECT * FROM orders WHERE id=? AND owner=?").get(id,user.id);
  if(!o)reject(404,"Вернись в браузер, где оформляла заказ, или используй код покупки.");
  const row=o.payment&&!o.credited&&Date.now()-o.checked>2000?await sync(o,o.payment):o;
  if(row.owner!==user.id)reject(404,"Счёт не найден.");
  return publicOrder(row);
}
export async function notify(raw,sig) {
  if(sandbox()||!sig||!/^[a-f0-9]{64}$/.test(sig)||!timingSafeEqual(Buffer.from(sign(raw,"notify")),Buffer.from(sig)))reject(403,"Forbidden");
  const {order,paymentId,ts}=JSON.parse(raw);
  if(!Number.isSafeInteger(ts)||Math.abs(Date.now()-ts)>60000||typeof order!=="string"||!order.startsWith(prefix()))reject(400,"Invalid event");
  const o=database().prepare("SELECT * FROM orders WHERE id=?").get(order);
  if(!o || (o.payment&&o.payment!==paymentId))reject(404,"Unknown payment");
  await sync(o,paymentId);
}
export async function recover(user,value) {
  throttle("recover|"+user.id,10,60000);
  const code=typeof value==="string"?value.trim().toLowerCase().replace(/[- ]/g,""):"";
  if(!/^[a-f0-9]{32}$/.test(code))reject(400,"Вставь 32 символа кода покупки.");
  const hash=codeHash(code);
  let o=database().prepare("SELECT * FROM orders WHERE restore=?").get(hash);
  if(!o)reject(404,"Проверь код. После переноса действует новый код.");
  if(!o.credited&&o.payment)o=await sync(o,o.payment);
  return transaction(d=>{
    const current=d.prepare("SELECT * FROM orders WHERE restore=?").get(hash);
    if(!current||current.state!=="paid"||current.remaining<=0)reject(409,"В этой покупке нет доступных фото. Проверь оплату или остаток.");
    if(current.owner===user.id)return current.remaining;
    if(d.prepare("SELECT 1 FROM jobs WHERE owner=?").get(current.owner))reject(409,"Подожди завершения обработки.");
    const next={...current,owner:user.id,revision:current.revision+1};
    d.prepare("UPDATE orders SET owner=?,restore=?,revision=revision+1 WHERE id=?").run(user.id,codeHash(codeFor(next)),o.id);
    tally(d,current.owner);tally(d,user.id);
    return current.remaining;
  });
}
