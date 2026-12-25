// Single-use decoder isolated from the web process. No image files on disk.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const jpeg = require("jpeg-js");
const templates = require("./faces.json");

const clamp = (x, min=0, max=1) => Math.max(min,Math.min(max,x));
const smooth = x => {const t=clamp(x);return t*t*(3-2*t)};
function decode(buf, max=1.6) {
  if (buf[0]!==255 || buf[1]!==216) throw Error("jpeg");
  return jpeg.decode(buf, {useTArray:true, maxResolutionInMP:max, maxMemoryUsageInMB:48,tolerantDecoding:false});
}
const asset = id => decode(fs.readFileSync(path.join(__dirname, id+".jpg")));
function sample(frame,x,y,c) {
  const {data,width,height}=frame;
  x=clamp(x,0,width-2);y=clamp(y,0,height-2);
  const ix=Math.floor(x),iy=Math.floor(y), dx=x-ix, dy=y-iy;
  const p=(iy*width+ix)*4+c,q=p+width*4;
  return (data[p]*(1-dx)+data[p+4]*dx)*(1-dy)+(data[q]*(1-dx)+data[q+4]*dx)*dy;
}
function faceFrame(p) {
  const a=p[33], b=p[263], length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2, ex=(b[0]-a[0])/length,ey=(b[1]-a[1])/length;
  const height=([x,y])=>(y-my)*ex-(x-mx)*ey;
  const from=([u,v])=>[mx+u*ex-v*ey,my+u*ey+v*ex];
  const local=(x,y)=>[(x-mx)*ex+(y-my)*ey,(y-my)*ex-(x-mx)*ey];
  return {local,from,half:(p[454][0]-p[234][0])/2,lip:(height(p[61])+height(p[291]))/2,
    top:-height(p[10]),bottom:height(p[152]),eye:length};
}
function cheeks(frame,p){
  const sum=[0,0,0];
  for(const n of [205,425,117,346]){
    for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++)for(let c=0;c<3;c++)
      sum[c]+=sample(frame,p[n][0]+x,p[n][1]+y,c)/196;
  }
  return sum;
}
function tryOn(frame,source,id) {
  if(!Object.hasOwn(templates,id))throw Error("template");
  const dest=asset(id), target=templates[id], s=faceFrame(source), t=faceFrame(target);
  if(s.top<=10||s.half<=35||s.lip<15||s.lip>=s.bottom||s.eye<35)throw Error("portrait");
  const a=cheeks(frame,source), b=cheeks(dest,target);
  const diff=b.map((v,i)=>clamp(v-a[i],-85,85));
  // Anchor the eyes and mouth, feather edges and match cheek illumination.
  const center=target[1];
  for(let y=Math.max(0,Math.floor(center[1]-t.bottom));y<Math.min(dest.height,center[1]+t.bottom);y++){
    for(let x=Math.floor(center[0]-t.half*1.2);x<=center[0]+t.half*1.2;x++){
      const [u,v]=t.local(x,y);
      const ry=(v-t.bottom*.18)/(v<0 ? t.top+t.bottom*.18 : t.bottom*.82);
      const radius=Math.hypot(u/(t.half*.98),ry);
      if(radius>=1)continue;
      const opacity=smooth((1-radius)/.24);
      const widthScale=(s.half/t.half)*.38+(s.eye/t.eye)*.62;
      const lipScale=s.lip/t.lip;
      const vIn=v<0?v*(s.top/t.top*.65+widthScale*.35):
        v<t.lip?v*lipScale:s.lip+(v-t.lip)*(s.bottom-s.lip)/(t.bottom-t.lip);
      const [sx,sy]=s.from([u*widthScale,vIn]);
      const k=(y*dest.width+x)*4;
      for(let c=0;c<3;c++){
        const value=sample(frame,sx,sy,c);
        const adjusted=clamp(value+diff[c]*(.58+.38*radius),0,255);
        dest.data[k+c]=Math.round(dest.data[k+c]*(1-opacity)+opacity*adjusted);
      }
    }
  }
  return dest;
}
function stamp(frame) {
  const mask=asset("signature");
  const {width:w,height:h,data}=frame;
  const sw=Math.round(w*.37), sh=Math.round(sw*mask.height/mask.width);
  const x0=Math.round(w*.566), y0=Math.round(h*.862);
  for(let y=-3;y<sh+3;y++)for(let x=-3;x<sw+3;x++){
    const i=((y+y0)*w+x+x0)*4, u=x*mask.width/sw, v=y*mask.height/sh;
    const alpha=sample(mask,u,v,0)/255*.9;
    const shade=Math.max(sample(mask,u-2,v-5,0),sample(mask,u+2,v-3,0),sample(mask,u,v+2,0))/255*.56;
    for(let c=0;c<3;c++) data[i+c]=Math.round(data[i+c]*(1-shade)*(1-alpha)+255*alpha);
  }
}
async function edit(frame,job) {
  const form=new FormData();
  // The Images API accepts "store" only for JSON edits, not for multipart uploads.
  const options={model:"gpt-image-2.6-flare",size:"1024x1536",quality:"medium",n:"1",output_format:"jpeg",output_compression:"92",moderation:"auto",safety_identifier:job.safety,prompt:job.prompt};
  for(const [k,v] of Object.entries(options))form.set(k,v);
  form.append("image[]",new Blob([jpeg.encode(frame,94).data],{type:"image/jpeg"}),"portrait.jpg");
  const response=await fetch("https://api.openai.com/v1/images/edits",{
    method:"POST",redirect:"error",headers:{Authorization:"Bearer "+job.key},body:form,signal:AbortSignal.timeout(115000),
  });
  if(!response.ok){
    const {error}=await response.json().catch(()=>({}));
    const safeCode=value=>typeof value==="string" && /^[a-z][a-z0-9_]{1,40}$/.test(value)?value:"none";
    process.stderr.write(["image_api",response.status,safeCode(error?.code),safeCode(error?.param)].join(" "));
    throw Error("provider");
  }
  const {data}=await response.json();
  if(!data?.[0]?.b64_json)throw Error("provider");
  const output=decode(Buffer.from(data[0].b64_json,"base64"));
  if(output.width!==1024||output.height!==1536)throw Error("provider");
  return output;
}
async function main() {
  let input="";
  process.stdin.setEncoding("utf8");
  for await(const part of process.stdin)input+=part;
  const job=JSON.parse(input);
  const frame=decode(Buffer.from(job.image,"base64"),1.05);
  if(frame.width>1024 || frame.height>1024 || Math.min(frame.width,frame.height)<160 ||
     Object.values(job.points).some(([x,y])=> x<0 || y<0 || x>=frame.width || y>=frame.height)) throw Error("portrait");
  const output=job.key ? await edit(frame,job):tryOn(frame,job.points,job.id);
  const clean=jpeg.encode(output,94).data.toString("base64");
  if(job.free)stamp(output);
  process.stdout.write(JSON.stringify({clean,marked:job.free?jpeg.encode(output,92).data.toString("base64"):null}));
}
main().catch(()=>{process.exitCode=1});
