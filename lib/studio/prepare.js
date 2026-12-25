import { faceIds } from "./catalog";

let detectorPromise;
async function loadFaceDetector() {
  const {FaceLandmarker, FilesetResolver} = await import("@mediapipe/tasks-vision");
  return FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks("/studio/vision-0.10.35"), {
    baseOptions: { modelAssetPath: "/studio/face-v1.task", delegate: "CPU" },
    runningMode:"IMAGE", numFaces: 2, minFaceDetectionConfidence: 0.5,
  });
}

export async function prepare(file) {
  if (!file || !["image/jpeg","image/png","image/webp"].includes(file.type)) throw Error("Выбери фото JPG, PNG или WebP.");
  if (file.size > 12*1024*1024) throw Error("Размер фото должен быть до 12 МБ.");
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src=url;
    await img.decode();
  } catch {
    throw Error("Не получилось прочитать фото. Попробуй другой файл.");
  } finally {
    URL.revokeObjectURL(url);
  }
  if (Math.min(img.naturalWidth,img.naturalHeight)<240 || img.naturalWidth*img.naturalHeight > 55000000) {
    throw Error("Выбери фото от 240 пикселей по короткой стороне и до 55 мегапикселей.");
  }
  const canvas=document.createElement("canvas");
  const scale=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.round(img.naturalWidth*scale);
  canvas.height=Math.round(img.naturalHeight*scale);
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#fff";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  let faces;
  try {
    detectorPromise ||= loadFaceDetector();
    faces=(await detectorPromise).detect(canvas).faceLandmarks;
  } catch {
    detectorPromise=undefined;
    throw Error("Не загрузилась проверка лица. Проверь интернет и открой фото ещё раз.");
  }
  if (faces.length!==1) throw Error(faces.length ? "На фото должно быть только твоё лицо." : "Лицо не найдено. Выбери чёткий портрет анфас.");
  const points = faceIds.map(i=>[Math.round(faces[0][i].x*canvas.width),Math.round(faces[0][i].y*canvas.height)]);
  const p=Object.fromEntries(faceIds.map((id,i)=>[id,points[i]]));
  const width=p[454][0]-p[234][0];
  if (width<100 || points.some(([x,y])=>x<0 || y<0 || x>=canvas.width || y>=canvas.height))
    throw Error("Возьми портрет покрупнее, чтобы в кадре было всё лицо.");
  if (Math.abs((p[1][0]-p[234][0])/width-.5)>.19 || Math.abs(p[33][1]-p[263][1])>.24*width)
    throw Error("Для примерки нужно фото без сильного наклона и поворота головы.");
  // Examine only the inner lip opening on device, never send a mouth crop.
  const upper=faces[0][13],lower=faces[0][14];
  const mouthGap=(lower.y-upper.y)*canvas.height;
  let neutral=0, pixels=0;
  if(mouthGap>width*.025) {
    const left=Math.round(Math.min(upper.x,lower.x)*canvas.width-width*.075);
    const data=ctx.getImageData(left,Math.round(upper.y*canvas.height+mouthGap*.12),
      Math.max(1,Math.round(width*.15)),Math.max(1,Math.round(mouthGap*.6))).data;
    for(let i=0;i<data.length;i+=4) {
      const [r,g,b]=[data[i],data[i+1],data[i+2]];
      if(g>96 && r-g<48 && g-b<64 && b>72)neutral++;
      pixels++;
    }
  }
  const teethVisible=neutral>pixels*.24;
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.92));
  if (!blob || blob.size>1250000) throw Error("Не удалось подготовить снимок. Попробуй другое фото.");
  return {blob,points,teethVisible};
}
