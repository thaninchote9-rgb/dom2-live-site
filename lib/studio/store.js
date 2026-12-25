import {createHash, randomBytes} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {mkdirSync,readFileSync} from "node:fs";
import path from "node:path";
import {clientIp} from "../client-ip";
import {spend,purchases,paymentsOn} from "./billing";

export const cookieName="d2_photo_session";
const lifetime=180*86400;
const hour=3600000;
const digest=s=>createHash("sha256").update(s).digest("hex");
const dataDir=()=> process.env.STUDIO_ROOT || (process.env.NODE_ENV!=="production" ? path.join(process.cwd(),".studio-data") : "");
export const keyForStudio=()=>{
  if(!dataDir())return "";
  try {
    const key=readFileSync(path.join(dataDir(),"openai.key"),"utf8").trim();
    return /^sk-[a-zA-Z0-9_-]{30,500}$/.test(key)?key:"";
  } catch{return ""}
};

export class StudioError extends Error {
  constructor(status,message){super(message);this.status=status}
}
export function reject(status,message){throw new StudioError(status,message)}

let db;
let lastSweep=0;
function sweep() {
  const now=Date.now();
  if(!db || lastSweep>now-60000)return;
  db.prepare("DELETE FROM photos WHERE expires<=?").run(now);
  db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  db.prepare("DELETE FROM users WHERE credits=0 AND created<? AND NOT EXISTS(SELECT 1 FROM sessions WHERE owner=users.id) AND NOT EXISTS(SELECT 1 FROM photos WHERE owner=users.id) AND NOT EXISTS(SELECT 1 FROM jobs WHERE owner=users.id) AND NOT EXISTS(SELECT 1 FROM orders WHERE owner=users.id)").run(now-lifetime*1000);
  db.prepare("DELETE FROM limits WHERE until<=?").run(now);
  db.prepare("DELETE FROM jobs WHERE started<?").run(now-180000);
  lastSweep=now;
}
export function database() {
  if(!dataDir())reject(503,"Хранилище студии пока недоступно.");
  if(!db){
    mkdirSync(dataDir(),{mode:0o700,recursive:true});
    const connection=new DatabaseSync(path.join(dataDir(),"studio.sqlite"));
    connection.exec(`
      PRAGMA busy_timeout=3000;
      PRAGMA journal_mode=WAL;
      PRAGMA secure_delete=ON;
      PRAGMA journal_size_limit=4194304;
      PRAGMA wal_autocheckpoint=256;
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        trial INTEGER NOT NULL DEFAULT 1, credits INTEGER NOT NULL DEFAULT 0, full_catalog INTEGER NOT NULL DEFAULT 0,
        created INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, owner INTEGER UNIQUE NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id), style TEXT NOT NULL, created INTEGER NOT NULL,
        expires INTEGER NOT NULL, marked BLOB, clean BLOB NOT NULL, engine TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS photo_owner ON photos(owner,created);
      CREATE INDEX IF NOT EXISTS photo_expiry ON photos(expires);
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id), qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 5),
        payment TEXT UNIQUE, url TEXT, state TEXT NOT NULL, photo TEXT NOT NULL DEFAULT '',
        created INTEGER NOT NULL, expires INTEGER NOT NULL, checked INTEGER NOT NULL DEFAULT 0,
        credited INTEGER NOT NULL DEFAULT 0, unlocked INTEGER NOT NULL DEFAULT 0,
        remaining INTEGER NOT NULL DEFAULT 0 CHECK(remaining>=0 AND remaining<=qty),
        revision INTEGER NOT NULL DEFAULT 0, restore TEXT NOT NULL UNIQUE
      );
      CREATE INDEX IF NOT EXISTS order_owner ON orders(owner,created);
      CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, owner INTEGER UNIQUE NOT NULL, started INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS limits (name TEXT PRIMARY KEY, uses INTEGER NOT NULL, until INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS totals (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
      INSERT OR IGNORE INTO totals VALUES ('apiReservedCents',0),('freePhotos',0),('paidPhotos',0),('unlocks',0);
    `);
    db=connection;
    setInterval(()=>{try{sweep()}catch{/* Retry on the next request. */}},60000).unref();
  }
  sweep();
  return db;
}
export function transaction(task) {
  const d=database();
  d.exec("BEGIN IMMEDIATE");
  try {
    const result=task(d);
    d.exec("COMMIT");
    return result;
  } catch(e){ d.exec("ROLLBACK");throw e }
}
function count(d,name,amount=1) {
  d.prepare("UPDATE totals SET value=value+? WHERE name=?").run(amount,name);
}
export function throttle(bucket,cap,period) {
  const d=database(),now=Date.now();
  const key=digest("studio-v2|"+bucket);
  const row=d.prepare(`INSERT INTO limits(name,uses,until) VALUES(?,1,?)
   ON CONFLICT(name) DO UPDATE SET uses=CASE WHEN until<=? THEN 1 ELSE uses+1 END,
     until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING uses,until`).get(key,now+period,now,now);
  if(row.uses>cap) {
    const seconds=Math.max(1,Math.ceil((row.until-now)/1000));
    reject(429,"Частые запросы. Подожди "+seconds+" сек. Бесплатное фото не списано.");
  }
}
function sessionHash(req){return digest(req.cookies.get(cookieName)?.value || "")}
export function current(req){
  return database().prepare("SELECT u.id,trial,credits,full_catalog FROM users u JOIN sessions s ON s.owner=u.id WHERE s.hash=? AND s.expires>?").get(sessionHash(req),Date.now());
}
export function needUser(req){
  const user=current(req);
  if(!user)reject(401,"Для сохранения твоего фото нужны cookies. Разреши их на сайте и попробуй ещё раз.");
  return user;
}
// The random credential stays in an HttpOnly cookie. No login, address or image URLs in localStorage.
export function startSession(req,response) {
  if(current(req))return response;
  // Only a short burst guard for new sessions. Shared networks never share a trial.
  const client=clientIp(req.headers);
  if(client!=="unknown")throttle("new|"+client,30,60000);
  const token=randomBytes(32).toString("hex");
  const now=Date.now();
  transaction(d=>{
    const id=d.prepare("INSERT INTO users(created) VALUES(?)").run(now).lastInsertRowid;
    d.prepare("INSERT INTO sessions VALUES (?,?,?)").run(digest(token),id,now+lifetime*1000);
  });
  const secure=!["localhost","127.0.0.1"].includes(req.nextUrl.hostname);
  response.cookies.set(cookieName,token,{httpOnly:true,secure,sameSite:"strict",path:"/api/studio",maxAge:lifetime});
  return response;
}

// One shared, persistent budget. Never reset after restart, failure, deletion or key replacement.
// Reserve a conservative 25 cents per fixed-size request, including timeouts. No retries.
const reserveCents=25, maxCents=5000;
function slots(d){
  const spent=d.prepare("SELECT value FROM totals WHERE name='apiReservedCents'").get().value;
  return Math.floor((maxCents-spent)/reserveCents);
}
export function freeSlots(d){
  const reserved=d.prepare(`SELECT coalesce(sum(CASE WHEN state='paid' THEN remaining ELSE qty END),0) AS n
    FROM orders WHERE state='paid' OR (state IN ('starting','pending') AND expires>?)`).get(Date.now()).n;
  return Math.max(0,slots(d)-reserved);
}
export function status(req) {
  const d=database(), user=current(req);
  const available=keyForStudio()?freeSlots(d):0;
  const ai=available>0||!!(user?.credits&&keyForStudio()&&slots(d)>0);
  const settings={ai,payments:paymentsOn(),maxPack:Math.max(0,Math.min(5,available-1))};
  if(!user)return {...settings,account:null,photos:[]};
  const photos=d.prepare("SELECT id,style,created,expires,marked IS NOT NULL AS watermark,engine FROM photos WHERE owner=? AND expires>? ORDER BY created DESC").all(user.id,Date.now());
  const busy=!!d.prepare("SELECT id FROM jobs WHERE owner=? AND started>?").get(user.id,Date.now()-180000);
  return {...settings,...purchases(d,user),busy,account:{trial:!!user.trial,credits:user.credits,full:!!user.full_catalog},photos};
}
export function getPhoto(user,id) {
  const row=database().prepare("SELECT COALESCE(marked,clean) AS jpeg FROM photos WHERE owner=? AND id=? AND expires>?").get(user.id,id,Date.now());
  if(!row)reject(404,"Фото не найдено или срок хранения истёк.");
  return row.jpeg;
}
export function removePhoto(user,id) {
  const removed=database().prepare("DELETE FROM photos WHERE owner=? AND id=?").run(user.id,id);
  if(!removed.changes)reject(404,"Фото не найдено.");
}
export function unlockPhoto(user,id) {
  transaction(d=>{
    const photo=d.prepare("SELECT marked IS NOT NULL AS locked FROM photos WHERE owner=? AND id=? AND expires>?").get(user.id,id,Date.now());
    if(!photo)reject(404,"Фото уже удалено.");
    if(!photo.locked)return;
    spend(d,user.id);
    d.prepare("UPDATE photos SET marked=NULL WHERE id=?").run(id);
    count(d,"unlocks");
  });
}
export function beginJob(user,item,engine) {
  return transaction(d=>{
    const row=d.prepare("SELECT trial,credits,full_catalog FROM users WHERE id=?").get(user.id);
    const free=item.access==="trial" && row.trial===1 && row.credits===0;
    if(!free && (!row.credits || (item.access==="pack" && !row.full_catalog)))
      reject(402,"Для этого образа нужен оплаченный пакет.");
    if(!free && engine!=="openai")reject(409,"Платная обработка пока недоступна.");
    const now=Date.now();
    d.prepare("DELETE FROM jobs WHERE started<?").run(now-180000);
    const active=d.prepare("SELECT owner FROM jobs").get();
    if(active)reject(409,active.owner===user.id?"Твоё фото уже создаётся. Результат появится в «Моих фото».":"Студия сейчас обрабатывает фото. Попробуй через минуту. Твоя попытка сохранена.");
    if(d.prepare("SELECT coalesce(sum(length(clean)+ifnull(length(marked),0)),0) AS bytes FROM photos").get().bytes>200*1024*1024)
      reject(503,"В студии временно нет свободного места. Попробуй позже.");
    const key=engine==="openai"?keyForStudio():"";
    if(engine==="openai"){
      if(!key||(free?freeSlots(d):slots(d))<1)reject(409,"Генерация временно недоступна. Обнови студию для примерки по шаблону.");
      // Real generation attempts have a per-session limit. Cost protection is independent.
      throttle("edits|"+user.id,4,60000);
      count(d,"apiReservedCents",reserveCents);
    }
    const id=randomBytes(16).toString("hex");
    d.prepare("INSERT INTO jobs VALUES(?,?,?)").run(id,user.id,now);
    return {id,free,key,owner:user.id,style:item.id,full:item.access==="pack",engine,safety:digest("dom2/studio/"+user.id)};
  });
}
export function cancelJob(job) {
  database().prepare("DELETE FROM jobs WHERE id=?").run(job.id);
}
export function finishJob(job,output) {
  const clean=Buffer.from(output.clean,"base64"),marked=job.free?Buffer.from(output.marked,"base64"):null;
  if(!clean.length || (job.free&&!marked?.length))reject(502,"Не удалось сохранить фото.");
  transaction(d=>{
    if(!d.prepare("DELETE FROM jobs WHERE id=? AND owner=?").run(job.id,job.owner).changes)
      reject(409,"Истекло время обработки. Повтори попытку.");
    if(job.free) {
      if(!d.prepare("UPDATE users SET trial=0 WHERE id=? AND trial=1").run(job.owner).changes)
        reject(402,"Бесплатное фото уже получено.");
    } else spend(d,job.owner,job.full);
    const now=Date.now();
    d.prepare("INSERT INTO photos(id,owner,style,created,expires,marked,clean,engine) VALUES(?,?,?,?,?,?,?,?)").run(
      job.id,job.owner,job.style,now,now+24*hour,marked,clean,job.engine);
    count(d,job.free?"freePhotos":"paidPhotos");
  });
}
