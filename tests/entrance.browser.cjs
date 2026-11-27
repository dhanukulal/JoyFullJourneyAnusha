// Dependency-free browser checks using the locally installed Chrome and CDP.
// Run: node tests/entrance.browser.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifacts = fs.mkdtempSync(path.join(os.tmpdir(), 'wedding-entrance-qa-'));
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
let blockArtwork = false;
const server = http.createServer((req, res) => {
  const requestPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, '.' + (requestPath === '/' ? '/index.html' : requestPath));
  if (!file.startsWith(root + path.sep) || (blockArtwork && /entrance[\\/](door-left|door-right|arch)\.webp$/.test(file))) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(file, (error, data) => {
    if (error) res.writeHead(404).end();
    else res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
  });
});

async function run() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-extensions', '--remote-debugging-port=0',
    `--user-data-dir=${path.join(artifacts, 'profile')}`, 'about:blank'
  ], { windowsHide: true, stdio: 'ignore' });
  let socket;
  try {
    const activePort = path.join(artifacts, 'profile', 'DevToolsActivePort');
    for (let i = 0; !fs.existsSync(activePort) && i < 150; i++) await delay(100);
    assert(fs.existsSync(activePort), 'Chrome did not expose its debugging port');
    const port = fs.readFileSync(activePort, 'utf8').split('\n')[0];
    const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
    socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let sequence = 0;
    const pending = new Map();
    const errors = [];
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
      if (!message.id) return;
      const handler = pending.get(message.id);
      if (!handler) return;
      pending.delete(message.id);
      clearTimeout(handler.timer);
      if (message.error) handler.reject(new Error(JSON.stringify(message.error)));
      else handler.resolve(message.result);
    };
    function command(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP command timed out: ${method}`)); }, 12000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    async function evaluate(expression) {
      const response = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
      return response.result.value;
    }
    async function waitFor(expression, label, timeout = 5500) {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (await evaluate(expression)) return;
        await delay(35);
      }
      const diagnostic = await evaluate("({state:document.querySelector('#wedding-entrance')?.dataset.state,focus:document.activeElement?.id,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches})");
      throw new Error(`Timed out: ${label}; ${JSON.stringify(diagnostic)}`);
    }
    async function click(selector) {
      const point = await evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        const rect = element.getBoundingClientRect();
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        const hit = document.elementFromPoint(x, y);
        return { x, y, clickable: element === hit || element.contains(hit) };
      })()`);
      assert(point.clickable, `${selector} is covered or outside the viewport`);
      await command('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
      await command('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
    }
    async function key(key, code, modifiers = 0) {
      await command('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers, text: key === 'Enter' ? '\r' : undefined, windowsVirtualKeyCode: key === 'Tab' ? 9 : key === 'Enter' ? 13 : key === 'Escape' ? 27 : 0 });
      await command('Input.dispatchKeyEvent', { type: 'keyUp', key, code, modifiers });
    }
    async function load(width = 1440, height = 1000, reduced = false, hash = '') {
      await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
      await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
      await command('Page.navigate', { url: url + hash });
      await waitFor("document.querySelector('#wedding-entrance')?.dataset.ready === 'true' && document.querySelector('#menu-toggle')?.hidden === false", 'entrance and existing page ready');
      await evaluate('document.fonts.ready');
    }
    async function screenshot(name) {
      const result = await command('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(artifacts, name + '.png'), Buffer.from(result.data, 'base64'));
    }
    async function completeCheck() {
      await waitFor("!document.getElementById('wedding-entrance')", 'overlay removed');
      assert.equal(await evaluate('document.activeElement.id'), 'couple-names', 'focus returns to welcome heading');
      assert.equal(await evaluate('document.body.style.position'), '', 'body unlocked');
      assert.equal(await evaluate("document.documentElement.classList.contains('entrance-active')"), false);
      assert.equal(await evaluate("document.querySelectorAll('dialog[open]').length"), 0, 'no remaining modal');
      await evaluate("window.scrollTo({ top: 700, behavior: 'instant' })");
      await waitFor('window.scrollY >= 650', 'normal page scrolling restored');
      assert(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'no horizontal overflow after entry');
    }
    async function openToCard() {
      await click('#entrance-open-doors');
      await waitFor("document.querySelector('#wedding-entrance').dataset.state === 'opened'", 'invitation revealed');
      await delay(650);
    }
    await command('Page.enable');
    await command('Runtime.enable');
    console.log('Chrome connected; starting entrance checks');

    if (!process.argv.includes('--accessibility-only')) {
    await load();
    assert(await evaluate("document.querySelector('#wedding-entrance').open"));
    assert.equal(await evaluate('document.activeElement.id'), 'entrance-skip');
    const seam = await evaluate("document.querySelector('.entrance-door-left').getBoundingClientRect().right - document.querySelector('.entrance-door-right').getBoundingClientRect().left");
    assert(seam >= 0 && seam <= 2, 'closed doors meet without a gap');
    await screenshot('desktop-closed');
    await click('#entrance-open-doors');
    await evaluate("for(let i=0;i<12;i++) document.querySelector('#entrance-open-doors').click()");
    assert.equal(await evaluate("document.querySelector('#wedding-entrance').dataset.state"), 'opening');
    await delay(650);
    await screenshot('desktop-doors-moving');
    await waitFor("document.querySelector('#wedding-entrance').dataset.state === 'opened'", 'doors finish');
    await delay(650);
    assert.equal(await evaluate('document.activeElement.id'), 'entrance-open-card');
    assert.equal(await evaluate("document.querySelector('[data-entrance-bride]').textContent"), 'Anusha');
    await screenshot('desktop-invitation');
    const fixedFrame = await evaluate("JSON.stringify(document.querySelector('.entrance-frame-art').getBoundingClientRect().toJSON())");
    for (let cycle = 0; cycle < 2; cycle++) {
      await click('#entrance-close-doors');
      assert.equal(await evaluate("document.querySelector('#wedding-entrance').dataset.state"), 'closing');
      await evaluate("for(let i=0;i<10;i++){document.querySelector('#entrance-close-doors').click();document.querySelector('#entrance-open-doors').click()}");
      await waitFor("document.querySelector('#wedding-entrance').dataset.state === 'closed'", 'doors close');
      assert.equal(await evaluate('document.activeElement.id'), 'entrance-open-doors');
      await waitFor("new DOMMatrix(getComputedStyle(document.querySelector('.entrance-door')).transform).isIdentity", 'closed doors are flat', 1000);
      await openToCard();
      assert.equal(await evaluate("JSON.stringify(document.querySelector('.entrance-frame-art').getBoundingClientRect().toJSON())"), fixedFrame, 'arch stays stationary');
    }
    console.log('PASS repeated open/close cycles, animation click lock, stationary frame');
    await click('#entrance-open-card');
    assert.equal(await evaluate("document.querySelector('#wedding-entrance').dataset.state"), 'invitationOpening');
    await delay(350);
    await screenshot('desktop-card-opening');
    await completeCheck();
    await evaluate("window.scrollTo({top:0,behavior:'instant'})");
    await screenshot('desktop-welcome');
    // Existing View invitation still works after the new intro completes.
    await click('[data-dialog="invitation-dialog"]');
    assert(await evaluate("document.getElementById('invitation-dialog').open"));
    await key('Escape', 'Escape');
    assert.equal(await evaluate('document.activeElement.dataset.dialog'), 'invitation-dialog', 'existing dialog returns focus to its trigger');
    console.log('PASS desktop sequence, repeated taps, existing invitation, focus and scroll restoration');
    for (let cycle = 0; cycle < 2; cycle++) {
      await evaluate("document.getElementById('entrance-replay').click()");
      await waitFor("document.querySelector('#wedding-entrance')?.dataset.ready === 'true'", 'replay ready');
      assert.equal(await evaluate("document.querySelectorAll('#wedding-entrance').length"), 1);
      await openToCard();
      await click('#entrance-open-card');
      await completeCheck();
    }
    console.log('PASS Replay Entrance twice, no duplicate overlays, focus and scrolling restored');

    for (const [width, height] of [[390,844], [320,568], [768,1024], [844,390]]) {
      await load(width, height);
      await screenshot(`closed-${width}x${height}`);
      assert(await evaluate("document.querySelector('.wedding-entrance').scrollWidth <= window.innerWidth"), `no entrance horizontal overflow at ${width}`);
      await openToCard();
      await screenshot(`invitation-${width}x${height}`);
      const fit = await evaluate(`(() => {
        const cover = document.querySelector('.entrance-card-cover');
        const button = document.querySelector('#entrance-open-card');
        const a = cover.getBoundingClientRect(), b = button.getBoundingClientRect();
        return { within: b.top >= a.top && b.bottom <= a.bottom && b.left >= 0 && b.right <= innerWidth,
          scrollable: cover.scrollHeight > cover.clientHeight, viewport: [innerWidth,innerHeight], cover: [a.width,a.height], button: [b.top,b.bottom] };
      })()`);
      console.log(`Layout ${width}x${height}: ${JSON.stringify(fit)}`);
      assert(fit.within, `Open Invitation visible at ${width}x${height}`);
      await click('#entrance-open-card');
      await completeCheck();
      console.log(`PASS responsive ${width}x${height}`);
    }

    for (const stage of ['closed', 'opening', 'opened', 'closing', 'invitationOpening']) {
      await load(390, 844);
      if (stage === 'opening') await click('#entrance-open-doors');
      if (['opened', 'closing', 'invitationOpening'].includes(stage)) await openToCard();
      if (stage === 'closing') await click('#entrance-close-doors');
      if (stage === 'invitationOpening') await click('#entrance-open-card');
      await click('#entrance-skip');
      await completeCheck();
      await delay(2500);
      assert.equal(await evaluate("document.querySelectorAll('dialog[open]').length"), 0, 'no delayed overlay after Skip');
      console.log(`PASS Skip during ${stage}`);
    }
    }

    await load(390, 844, true);
    await key('Tab', 'Tab');
    assert.equal(await evaluate('document.activeElement.id'), 'entrance-open-doors');
    await key('Tab', 'Tab');
    assert(await evaluate("document.getElementById('wedding-entrance').contains(document.activeElement)"), 'Tab stays within intro');
    await evaluate("document.getElementById('entrance-open-doors').focus()");
    await key('Enter', 'Enter');
    await waitFor("document.querySelector('#wedding-entrance').dataset.state === 'opened'", 'reduced motion doors', 1000);
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.entrance-door')).transform"), 'none');
    assert.equal(await evaluate('document.activeElement.id'), 'entrance-open-card');
    await evaluate("document.getElementById('entrance-close-doors').focus()");
    await key('Enter', 'Enter');
    await waitFor("document.querySelector('#wedding-entrance').dataset.state === 'closed'", 'reduced motion close', 1000);
    await key('Enter', 'Enter');
    await waitFor("document.querySelector('#wedding-entrance').dataset.state === 'opened'", 'reduced motion reopen', 1000);
    await key('Enter', 'Enter');
    await completeCheck();
    console.log('PASS keyboard-only sequence, focus containment and reduced-motion fades');

    await load();
    await key('Escape', 'Escape');
    await completeCheck();
    console.log('PASS Escape skips intro');

    await load(390, 844);
    await click('#entrance-open-doors');
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await waitFor("document.querySelector('#wedding-entrance').dataset.state === 'opened'", 'motion preference change settles doors', 1200);
    await click('#entrance-skip');
    await completeCheck();
    console.log('PASS reduced-motion preference change during animation');

    blockArtwork = true;
    await load(390, 844, true);
    assert(await evaluate("document.querySelector('.entrance-door img').hidden"));
    await openToCard();
    await screenshot('missing-artwork-fallback');
    await click('#entrance-open-card');
    await completeCheck();
    blockArtwork = false;
    console.log('PASS missing-artwork fallback');

    await command('Emulation.setScriptExecutionDisabled', { value: true });
    await command('Page.navigate', { url });
    await delay(800);
    await command('Emulation.setScriptExecutionDisabled', { value: false });
    assert.equal(await evaluate("document.getElementById('wedding-entrance').open"), false);
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.hero')).display === 'none'"), false);
    console.log('PASS JavaScript-disabled page access');
    assert.equal(errors.length, 0, `Uncaught browser errors: ${JSON.stringify(errors)}`);
  } finally {
    console.log(`Screenshots: ${artifacts}`);
    if (socket && socket.readyState === WebSocket.OPEN) socket.close();
    chrome.kill();
    server.close();
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
