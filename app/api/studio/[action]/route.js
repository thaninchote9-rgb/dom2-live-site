import {NextResponse} from "next/server";
import {spawn} from "node:child_process";
import path from "node:path";
import {itemById,faceIds} from "../../../../lib/studio/catalog";
import {checkOrder,checkout,notify,recover} from "../../../../lib/studio/billing";
import {beginJob,cancelJob,finishJob,getPhoto,needUser,reject,removePhoto,
  startSession,status,StudioError,unlockPhoto} from "../../../../lib/studio/store";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0","Cross-Origin-Resource-Policy":"same-origin","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, noarchive","Referrer-Policy":"no-referrer"};
const json=(data,code=200)=>NextResponse.json(data,{status:code,headers});

function errorResponse(e){
  if(e instanceof StudioError)return json({error:e.message},e.status);
  console.error("[studio]",e.code || e.name || "failure");
  return json({error:"Фотостудия временно недоступна. Попробуй чуть позже."},503);
}
function checkOrigin(req) {
  let url;
  try{url=new URL(req.headers.get("origin"))}catch{reject(403,"Открой студию на сайте.")}
  const host=req.headers.get("host");
  const local=["127.0.0.1","localhost"].includes(url.hostname);
  if(url.host!==host || req.headers.get("x-photo-studio")!=="1" ||
    (!local && !["https://dom2-live.ru","https://www.dom2-live.ru"].includes(url.origin))) reject(403,"Неверный источник запроса.");
}
async function read(req,limit) {
  const size=Number(req.headers.get("content-length"));
  if(size>limit || !req.body)reject(413,"Слишком большой файл.");
  const reader=req.body.getReader();
  const blocks=[];
  let total=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    total+=value.byteLength;
    if(total>limit){await reader.cancel();reject(413,"Слишком большой файл.")}
    blocks.push(value);
  }
  return Buffer.concat(blocks,total);
}
function parse(data) {
  try{return JSON.parse(data)}catch{reject(400,"Ошибка формата запроса.")}
}
function description(item) {
  const scene={
    "Причёски":"Change only the hairstyle to "+item.detail+". Keep current background and clothes.",
    "Платья":"Create an accurate fashion portrait framed to the knees, wearing a "+item.detail+". Keep original hair.",
    "Смена фона":"Change ONLY the background to: "+item.detail+". Keep clothing, face, body and hair.",
    "Одежда":"Fashion lookbook portrait. Frame from head to shoes. Keep hair and natural proportions. Outfit: "+item.detail,
    "Макияж и ретушь":"Keep the setting, body and clothes. "+item.detail,
    "Цвет волос":"Change ONLY the hair pigment to "+item.detail+". Preserve the existing cut, length, strand texture, natural shadows, multidimensional highlights and realistic roots. Do not color the skin.",
    "Тон зубов":"Only adjust the shade of already visible tooth enamel towards "+item.detail+". Preserve exactly the existing smile, lips, teeth count, texture, edges, shadows and spacing. Do not invent teeth or change the mouth.",
    "Фильтры":"Only color grade this photograph. "+item.detail,
    "Фотосессии":item.detail,
  }[item.section];
  return "Photorealistic editorial photo edit of this one consenting adult. Preserve the exact face, age, facial features, natural skin tone, expression, proportions and identity. Fully clothed, tasteful. Portrait orientation. "+scene+" No extra people, captions or watermarks.";
}
function render(data){
  return new Promise((resolve,rejectPromise)=>{
    const child=spawn(process.execPath,["--max-old-space-size=108",path.join(process.cwd(),"studio-art","render.cjs")],
      {stdio:["pipe","pipe","pipe"],timeout:125000,windowsHide:true,env:{SystemRoot:process.env.SystemRoot}});
    child.stderr.on("data",chunk=>{
      const status=String(chunk);
      if(/^image_api [45]\d\d [a-z0-9_]{1,41} [a-z0-9_]{1,41}$/.test(status)) console.warn("[studio]",status);
    });
    const fail=()=>rejectPromise(new StudioError(502,data.key?"OpenAI не удалось создать фото. Попытка сохранена.":"Не удалось создать фото. Попробуй другой портрет. Попытка сохранена."));
    let result="";
    child.on("error",fail);
    child.stdin.on("error",fail);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data",part=>{result+=part;if(result.length>8500000)child.kill()});
    child.on("close",code=>{
      if(code!==0)return fail();
      try{resolve(JSON.parse(result))}catch{fail()}
    });
    child.stdin.end(JSON.stringify(data));
  });
}
async function makePhoto(req,user) {
  const item=itemById(req.headers.get("x-style"));
  const engine=req.headers.get("x-engine");
  if(!item||!["template","openai"].includes(engine)||req.headers.get("x-consent")!=="portrait-v1")
    reject(400,"Выбери образ и подтверди согласие на обработку своего фото.");
  if(req.headers.get("content-type")!=="image/jpeg")reject(415,"Нужен портрет JPEG.");
  const coords=parse(req.headers.get("x-points"));
  if(!Array.isArray(coords) || coords.length!==faceIds.length || !coords.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isInteger(n)&&n>=0&&n<1024)))
    reject(400,"Не получилось найти лицо. Выбери другой портрет.");
  const points=Object.fromEntries(faceIds.map((id,i)=>[id,coords[i]]));
  const buf=await read(req,1250000);
  if(buf.length<1024||buf[0]!==255||buf[1]!==216||points[454][0]-points[234][0]<100)reject(400,"Выбери портрет покрупнее.");
  const job=beginJob(user,item,engine);
  try {
    const output=await render({key:job.key,prompt:description(item),safety:job.safety,free:job.free,id:item.id,points,image:buf.toString("base64")});
    finishJob(job,output);
  }catch(e){cancelJob(job);throw e}
  return json({id:job.id});
}
export async function GET(req,{params}) {
  try {
    const {action}=await params;
    if(action==="state")return json(status(req));
    if(action==="photo"){
      const jpeg=getPhoto(needUser(req),req.nextUrl.searchParams.get("id")||"");
      const mode=req.nextUrl.searchParams.has("download")?"attachment":"inline";
      return new Response(jpeg,{headers:{...headers,"Content-Type":"image/jpeg","Content-Disposition":mode+'; filename="dom2-live.jpg"'}});
    }
    return json({},404);
  }catch(e){return errorResponse(e)}
}
export async function POST(req,{params}) {
  try {
    const {action}=await params;
    if(action==="notify"){
      await notify((await read(req,1024)).toString("utf8"),req.headers.get("x-studio-signature"));
      return json({ok:true});
    }
    checkOrigin(req);
    if(action==="start")return startSession(req,json({ok:true}));
    const user=needUser(req);
    if(["checkout","check","recover"].includes(action)) {
      const body=parse((await read(req,650)).toString("utf8")) || {};
      if(action==="checkout")return json(await checkout(user,body.count,body.photo||""));
      if(action==="check")return json(await checkOrder(user,body.id));
      return json({restored:await recover(user,body.code)});
    }
    if(action==="create")return await makePhoto(req,user);
    if(action==="unlock"||action==="remove"){
      const {id}=parse((await read(req,200)).toString("utf8"))||{};
      if(typeof id!=="string")reject(400,"Выбери фото.");
      if(action==="unlock")unlockPhoto(user,id);
      else removePhoto(user,id);
      return json({ok:true});
    }
    return json({},404);
  }catch(e){return errorResponse(e)}
}
