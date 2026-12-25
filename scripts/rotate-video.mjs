import fs from "node:fs";
import { fetchCatalog } from "../lib/youtube-catalog.js";
import { channelCatalog } from "../lib/home-media.js";

// Плановая полная сверка, включая старые страницы и удаления.
// При ошибке загрузки не затираем последнюю успешную копию.
const next = await fetchCatalog(channelCatalog, { full: true });
if (JSON.stringify(next) !== JSON.stringify(channelCatalog)) {
  const src = "// Публичный резерв на случай недоступности YouTube. Обновляет scripts/rotate-video.mjs.\n" +
    "export const channelCatalog = " + JSON.stringify(next, null, 2) + ";\n";
  fs.writeFileSync("lib/home-media.js", src, "utf8");
}
console.log("Видео и эфиры:", next.filter(v => v.section !== "shorts").length,
  "Shorts:", next.filter(v => v.section === "shorts").length);
