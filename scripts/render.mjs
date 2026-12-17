import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const START = Number(process.env.START_FRAME ?? 0);
const END = Number(process.env.END_FRAME ?? 1439);
const OUT_DIR = process.env.OUT_DIR || 'frames';
const WIDTH = Number(process.env.VIDEO_W ?? 720);
const HEIGHT = Number(process.env.VIDEO_H ?? 1280);

fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const webRoot = path.resolve('web');
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const filePath = path.join(webRoot, urlPath === '/' ? 'index.html' : urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
  ],
});

const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
await page.goto(`http://127.0.0.1:${port}/?w=${WIDTH}&h=${HEIGHT}`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.ready === true);

console.log(`Rendering frames ${START}..${END} at ${WIDTH}x${HEIGHT}`);
for (let f = START; f <= END; f++) {
  const dataUrl = await page.evaluate((frame) => window.renderFrame(frame), f);
  const b64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
  const outName = path.join(OUT_DIR, `f${String(f).padStart(4, '0')}.jpg`);
  fs.writeFileSync(outName, Buffer.from(b64, 'base64'));
  if ((f - START) % 60 === 0 || f === END) {
    console.log(`Frame ${f}/${END} done`);
  }
}

await browser.close();
server.close();
