// Serve pinned MediaPipe locally. No third-party image or camera requests.
import { mkdirSync, copyFileSync } from 'node:fs';
const dest = 'public/studio/vision-0.10.35';
mkdirSync(dest, {recursive: true});
for (const suffix of ['', '_nosimd']) {
  for (const ext of ['js', 'wasm']) {
    const file = 'vision_wasm' + suffix + '_internal.' + ext;
    copyFileSync('node_modules/@mediapipe/tasks-vision/wasm/' + file, dest + '/' + file);
  }
}
