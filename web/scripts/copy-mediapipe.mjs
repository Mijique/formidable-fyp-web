// Serve MediaPipe's WASM files from our own site (works offline as a PWA, no third-party CDN needed).
import { cpSync, existsSync, mkdirSync } from 'node:fs';

const from = 'node_modules/@mediapipe/tasks-vision/wasm';
const to = 'public/mediapipe/wasm';
if (!existsSync(from)) {
  console.error('MediaPipe is not installed. Run npm install first.');
  process.exit(1);
}
mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true });
