// One-off local preparation: optimize generated artwork and inspect the supplied video.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');
const source = 'C:/Users/parro/.codex/generated_images/01a21dea-95d0-7760-94d6-b51b1637ca0f';
const video = 'C:/Users/parro/Downloads/WhatsApp Video 2026-11-27 at 10.12.57 PM.mp4';
const assets = {
  scene: 'd64242ff-37cc-4b64-b3d5-03b213d60708', door: '9db359c3-3bfd-4e70-a90e-ef11c0140817',
  arch: 'df016b2a-4104-423a-9c19-4867d484aaa4', garlands: '221adf56-ef1f-4ec7-9031-6e6e23dde790',
  floor: 'e3965dde-f532-43e0-aad0-1a14290feece', lamps: '42224bd6-d378-4adb-b052-3cbfad9896da'
};
const output = path.resolve(__dirname, '../assets/entrance');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'entrance-assets-'));
const server = http.createServer((req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<html><body></body></html>');
  const key = req.url.slice(1);
  const file = key === 'video' ? video : assets[key] && path.join(source, `exec-${assets[key]}.png`);
  if (!file) return res.writeHead(404).end();
  const size = fs.statSync(file).size;
  const range = req.headers.range?.match(/bytes=(\d+)-(\d*)/);
  const headers = { 'Content-Type': key === 'video' ? 'video/mp4' : 'image/png', 'Accept-Ranges': 'bytes' };
  if (range) {
    const start = Number(range[1]), end = range[2] ? Number(range[2]) : size - 1;
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
  } else { res.writeHead(200, { ...headers, 'Content-Length': size }); fs.createReadStream(file).pipe(res); }
});
const delay = ms => new Promise(r => setTimeout(r, ms));
async function main() {
  fs.mkdirSync(output, { recursive: true });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${temp}/profile`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let ws;
  try {
    for (let i = 0; !fs.existsSync(`${temp}/profile/DevToolsActivePort`) && i < 150; i++) await delay(100);
    const port = fs.readFileSync(`${temp}/profile/DevToolsActivePort`, 'utf8').split('\n')[0];
    const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json());
    ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise(r => { ws.onopen = r; });
    let id = 0; const pending = new Map();
    ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); } };
    const cmd = (method, params = {}) => new Promise(r => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const evaluate = async expression => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
    await cmd('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
    await delay(300);
    for (const key of Object.keys(assets)) {
      const result = await evaluate(`(async () => {
        const img = new Image(); img.src = '/${key}'; await img.decode();
        const scale = Math.min(1, (${key === 'door' ? 1400 : 1400}) / img.height, 1600 / img.width);
        const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, c.width, c.height);
        const alpha = ctx.getImageData(Math.floor(c.width/2), Math.floor(c.height/2), 1, 1).data[3];
        const data = c.toDataURL('image/webp', .88);
        ctx.translate(c.width,0); ctx.scale(-1,1); ctx.drawImage(img,0,0,c.width,c.height);
        return {data, mirror:c.toDataURL('image/webp', .88), width:c.width,height:c.height,alpha};
      })()`);
      fs.writeFileSync(path.join(output, key === 'door' ? 'door-left.webp' : key + '.webp'), Buffer.from(result.data.split(',')[1], 'base64'));
      if (key === 'door') fs.writeFileSync(path.join(output, 'door-right.webp'), Buffer.from(result.mirror.split(',')[1], 'base64'));
      console.log(key, result.width, result.height, 'center alpha', result.alpha);
    }
    const info = await evaluate(`(async () => { window.v = document.createElement('video'); v.src='/video'; v.muted=true; document.body.append(v); await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve; v.onerror=reject;}); return {duration:v.duration,width:v.videoWidth,height:v.videoHeight}; })()`);
    console.log('Reference video:', info);
    const times = [0.1, 1, 2, 3, 5, 8, 12, Math.max(0.2, info.duration - 1)].filter(t => t < info.duration);
    for (let i=0; i<times.length; i++) {
      const data = await evaluate(`(async()=>{ v.currentTime=${times[i]}; await new Promise(r=>v.onseeked=r); const c=document.createElement('canvas'); c.width=400; c.height=Math.round(400*v.videoHeight/v.videoWidth); c.getContext('2d').drawImage(v,0,0,c.width,c.height); return c.toDataURL('image/jpeg',.85); })()`);
      fs.writeFileSync(`${temp}/video-${times[i]}.jpg`, Buffer.from(data.split(',')[1],'base64'));
    }
    console.log('Video frames:', temp);
  } finally { ws?.close(); chrome.kill(); server.close(); }
}
main().catch(e=>{console.error(e); process.exitCode=1;});
