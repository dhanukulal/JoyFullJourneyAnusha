(() => {
  'use strict';
  // Names/date come from the existing page. Other wording and timings live here.
  const entranceConfig = {
    welcome: 'With love, we welcome you', invitationLead: 'You are cordially invited',
    celebration: 'Wedding Celebration', tapLabel: 'Open', openLabel: 'View Invitation',
    doorsMs: 3600, invitationMs: 1100, reducedMs: 180, assetWaitMs: 6000
  };
  let entrance = document.getElementById('wedding-entrance');
  const template = entrance?.cloneNode(true);
  const heading = document.getElementById('couple-names');
  const replay = document.getElementById('entrance-replay');
  if (!entrance || !heading || typeof entrance.showModal !== 'function') return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let state = 'welcomePage';
  let timer, assetTimer, focusFrame, scrollY, savedStyles, ready = false, runId = 0;
  let doorButton, cardButton, closeButton, skipButton, card, status;
  const text = (selector, value) => entrance.querySelectorAll(selector).forEach(el => { el.textContent = value; });
  const setState = next => { state = next; entrance.dataset.state = next; };
  const duration = () => motion.matches ? entranceConfig.reducedMs : entranceConfig.doorsMs;
  function finish() {
    if (state === 'welcomePage') return;
    setState('welcomePage'); ++runId;
    clearTimeout(timer); clearTimeout(assetTimer); cancelAnimationFrame(focusFrame);
    document.removeEventListener('focusin', keepFocusInside);
    document.documentElement.classList.remove('entrance-active');
    Object.assign(document.body.style, savedStyles);
    if (entrance.open) entrance.close();
    entrance.remove();
    window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' });
    heading.closest('.hero').classList.add('is-welcoming');
    heading.focus({ preventScroll: true });
    setTimeout(() => heading.closest('.hero').classList.remove('is-welcoming'), 1600);
  }
  function settleOpened() {
    if (state !== 'opening') return;
    setState('opened'); card.inert = false; card.removeAttribute('aria-hidden'); cardButton.disabled = false;
    closeButton.hidden = false; closeButton.disabled = false;
    status.textContent = 'The doors are open. Open the invitation or close the doors.';
    cardButton.focus({ preventScroll: true });
  }
  function settleClosed() {
    if (state !== 'closing') return;
    setState('closed'); doorButton.disabled = false; doorButton.removeAttribute('aria-hidden'); closeButton.hidden = true;
    status.textContent = 'The doors are closed. Open Doors to begin again.';
    doorButton.focus({ preventScroll: true });
  }
  function openDoors() {
    if (state !== 'closed' || !ready) return;
    setState('opening'); skipButton.focus({ preventScroll: true }); doorButton.disabled = true; doorButton.setAttribute('aria-hidden', 'true');
    status.textContent = 'Opening the wedding doors.'; timer = setTimeout(settleOpened, duration());
    document.dispatchEvent(new CustomEvent('wedding:doors-open'));
  }
  function closeDoors() {
    if (state !== 'opened') return;
    setState('closing'); card.inert = true; card.setAttribute('aria-hidden', 'true'); cardButton.disabled = true; closeButton.disabled = true;
    skipButton.focus({ preventScroll: true }); status.textContent = 'Closing the wedding doors.'; timer = setTimeout(settleClosed, duration());
  }
  function openInvitation() {
    if (state !== 'opened') return;
    setState('invitationOpening'); cardButton.disabled = true; closeButton.disabled = true;
    skipButton.focus({ preventScroll: true }); status.textContent = 'Welcome to our wedding celebration.';
    heading.closest('.hero').classList.add('is-welcoming');
    timer = setTimeout(finish, motion.matches ? entranceConfig.reducedMs : entranceConfig.invitationMs);
  }
  function keepFocusInside(event) { if (state !== 'welcomePage' && entrance.open && !entrance.contains(event.target)) skipButton.focus({ preventScroll: true }); }
  function trapFocus(event) {
    if (event.key !== 'Tab') return;
    const controls = [...entrance.querySelectorAll('button:not(:disabled)')].filter(el => !el.hidden && !el.closest('[inert]') && getComputedStyle(el).visibility !== 'hidden');
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus({ preventScroll: true }); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus({ preventScroll: true }); }
  }
  motion.addEventListener('change', () => {
    if (!motion.matches) return;
    clearTimeout(timer);
    if (state === 'opening') timer = setTimeout(settleOpened, entranceConfig.reducedMs);
    if (state === 'closing') timer = setTimeout(settleClosed, entranceConfig.reducedMs);
    if (state === 'invitationOpening') timer = setTimeout(finish, entranceConfig.reducedMs);
  });
  function start() {
    if (state !== 'welcomePage') return;
    if (!entrance.isConnected) { entrance = template.cloneNode(true); document.body.append(entrance); }
    const currentRun = ++runId; ready = false; scrollY = window.scrollY;
    savedStyles = { position: document.body.style.position, top: document.body.style.top, width: document.body.style.width };
    doorButton = entrance.querySelector('#entrance-open-doors'); cardButton = entrance.querySelector('#entrance-open-card');
    closeButton = entrance.querySelector('#entrance-close-doors'); skipButton = entrance.querySelector('#entrance-skip');
    card = entrance.querySelector('#entrance-card'); status = entrance.querySelector('#entrance-status');
    const bride = heading.firstChild.textContent.trim(), groom = heading.querySelector('em').textContent.trim();
    const date = document.querySelector('#invitation-date time');
    text('#entrance-title', `Welcome to ${bride} and ${groom}’s wedding`);
    text('[data-entrance-bride]', bride); text('[data-entrance-groom]', groom); text('[data-entrance-welcome]', entranceConfig.welcome);
    text('[data-entrance-lead]', entranceConfig.invitationLead); text('[data-entrance-celebration]', entranceConfig.celebration);
    text('[data-entrance-tap]', 'Preparing your welcome…'); text('[data-entrance-open]', entranceConfig.openLabel);
    text('[data-entrance-date]', date.textContent.trim()); entrance.querySelector('[data-entrance-date]').dateTime = date.dateTime;
    entrance.style.setProperty('--entrance-doors-duration', `${entranceConfig.doorsMs}ms`);
    entrance.style.setProperty('--entrance-card-duration', `${entranceConfig.invitationMs}ms`);
    entrance.style.setProperty('--entrance-reduced-duration', `${entranceConfig.reducedMs}ms`);
    setState('closed');
    doorButton.addEventListener('click', openDoors); cardButton.addEventListener('click', openInvitation);
    closeButton.addEventListener('click', closeDoors); skipButton.addEventListener('click', finish);
    entrance.querySelector('.entrance-stage').addEventListener('click', event => { if (!event.target.closest('button')) openDoors(); });
    entrance.addEventListener('keydown', trapFocus);
    entrance.addEventListener('cancel', event => { event.preventDefault(); finish(); });
    entrance.addEventListener('close', () => { if (currentRun === runId) finish(); });
    document.addEventListener('focusin', keepFocusInside);
    document.dispatchEvent(new CustomEvent('wedding:entrance-start'));
    try {
      entrance.showModal(); document.documentElement.classList.add('entrance-active');
      Object.assign(document.body.style, { position: 'fixed', top: `-${scrollY}px`, width: '100%' });
      focusFrame = requestAnimationFrame(() => skipButton.focus({ preventScroll: true }));
      const images = [...entrance.querySelectorAll('img')];
      function markReady() {
        if (currentRun !== runId || ready) return;
        ready = true; clearTimeout(assetTimer);
        const missingDoors = images.some(img => img.closest('.entrance-door') && !img.naturalWidth);
        if (missingDoors) {
          entrance.dataset.artwork = 'unavailable';
          const message = entrance.querySelector('.entrance-asset-status'); message.hidden = false;
          message.textContent = 'The door artwork could not load. You can still open your invitation.';
        }
        images.filter(img => !img.naturalWidth).forEach(img => { img.hidden = true; });
        entrance.dataset.ready = 'true'; doorButton.disabled = false;
        text('[data-entrance-tap]', missingDoors ? 'View Invitation' : entranceConfig.tapLabel);
      }
      assetTimer = setTimeout(markReady, entranceConfig.assetWaitMs);
      Promise.all(images.map(img => img.decode().catch(() => {}))).then(markReady);
    } catch { finish(); }
  }
  replay.hidden = false; replay.addEventListener('click', start); start();
})();
