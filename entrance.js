(() => {
  'use strict';

  // Wording and timing live here; names and the date come from the existing page.
  const entranceConfig = {
    welcome: 'With love, we welcome you',
    invitationLead: 'You are warmly invited to',
    celebration: 'The Wedding Celebration of',
    tapLabel: 'Tap to open',
    openLabel: 'Open Invitation',
    doorsMs: 2400,
    invitationMs: 1100,
    reducedMs: 180,
    assetWaitMs: 3500
  };

  const entrance = document.getElementById('wedding-entrance');
  const heading = document.getElementById('couple-names');
  if (!entrance || !heading || typeof entrance.showModal !== 'function') return;

  const doorButton = document.getElementById('entrance-open-doors');
  const cardButton = document.getElementById('entrance-open-card');
  const skipButton = document.getElementById('entrance-skip');
  const card = document.getElementById('entrance-card');
  const status = document.getElementById('entrance-status');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const page = document.documentElement;
  const body = document.body;
  const scrollY = window.scrollY;
  const savedStyles = { position: body.style.position, top: body.style.top, width: body.style.width };
  let state = 'closed';
  let ready = false;
  let transitionTimer;
  let assetTimer;
  let focusFrame;
  let welcomeTimer;

  function text(selector, value) {
    entrance.querySelectorAll(selector).forEach((element) => { element.textContent = value; });
  }

  const bride = heading.firstChild.textContent.trim();
  const groom = heading.querySelector('em').textContent.trim();
  const weddingDate = document.querySelector('#invitation-date time');
  text('#entrance-title', `Welcome to ${bride} and ${groom}’s wedding`);
  text('[data-entrance-bride]', bride);
  text('[data-entrance-groom]', groom);
  text('[data-entrance-bride-initial]', bride.charAt(0));
  text('[data-entrance-groom-initial]', groom.charAt(0));
  text('[data-entrance-welcome]', entranceConfig.welcome);
  text('[data-entrance-lead]', entranceConfig.invitationLead);
  text('[data-entrance-celebration]', entranceConfig.celebration);
  text('[data-entrance-tap]', entranceConfig.tapLabel);
  text('[data-entrance-open]', entranceConfig.openLabel);
  text('[data-entrance-date]', weddingDate.textContent.trim());
  entrance.querySelector('[data-entrance-date]').dateTime = weddingDate.dateTime;
  entrance.style.setProperty('--entrance-doors-duration', `${entranceConfig.doorsMs}ms`);
  entrance.style.setProperty('--entrance-card-duration', `${entranceConfig.invitationMs}ms`);
  entrance.style.setProperty('--entrance-reduced-duration', `${entranceConfig.reducedMs}ms`);

  function setState(next) {
    state = next;
    entrance.dataset.state = next;
  }

  function finish() {
    if (state === 'complete') return;
    setState('complete');
    window.clearTimeout(transitionTimer);
    window.clearTimeout(assetTimer);
    window.cancelAnimationFrame(focusFrame);
    motion.removeEventListener('change', onMotionChange);
    document.removeEventListener('focusin', keepFocusInside);
    page.classList.remove('entrance-active');
    body.style.position = savedStyles.position;
    body.style.top = savedStyles.top;
    body.style.width = savedStyles.width;
    if (entrance.open) entrance.close();
    entrance.remove();
    window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' });
    const hero = heading.closest('.hero');
    hero.classList.add('is-welcoming');
    heading.focus({ preventScroll: true });
    welcomeTimer = window.setTimeout(() => hero.classList.remove('is-welcoming'), 1600);
  }

  function revealInvitation() {
    if (state !== 'doorsOpening') return;
    setState('invitationVisible');
    card.inert = false;
    card.removeAttribute('aria-hidden');
    cardButton.disabled = false;
    status.textContent = 'The doors are open. Your wedding invitation is ready.';
    cardButton.focus({ preventScroll: true });
  }

  function openDoors() {
    if (state !== 'closed' || !ready) return;
    setState('doorsOpening');
    // Keep focus on a usable control while the door button disappears.
    skipButton.focus({ preventScroll: true });
    doorButton.disabled = true;
    doorButton.setAttribute('aria-hidden', 'true');
    status.textContent = 'Opening the wedding doors.';
    transitionTimer = window.setTimeout(revealInvitation,
      motion.matches ? entranceConfig.reducedMs : entranceConfig.doorsMs);
  }

  function openInvitation() {
    if (state !== 'invitationVisible') return;
    setState('invitationOpening');
    cardButton.disabled = true;
    skipButton.focus({ preventScroll: true });
    status.textContent = 'Welcome to our wedding celebration.';
    heading.closest('.hero').classList.add('is-welcoming');
    transitionTimer = window.setTimeout(finish,
      motion.matches ? entranceConfig.reducedMs : entranceConfig.invitationMs);
  }

  // A preference change during either animation also settles the current stage.
  function onMotionChange() {
    if (!motion.matches) return;
    window.clearTimeout(transitionTimer);
    if (state === 'doorsOpening') transitionTimer = window.setTimeout(revealInvitation, entranceConfig.reducedMs);
    if (state === 'invitationOpening') transitionTimer = window.setTimeout(finish, entranceConfig.reducedMs);
  }

  function markReady() {
    if (ready || state === 'complete') return;
    ready = true;
    window.clearTimeout(assetTimer);
    entrance.dataset.ready = 'true';
    doorButton.disabled = false;
    text('[data-entrance-tap]', entranceConfig.tapLabel);
  }

  function keepFocusInside(event) {
    if (state !== 'complete' && entrance.open && !entrance.contains(event.target)) {
      skipButton.focus({ preventScroll: true });
    }
  }

  entrance.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...entrance.querySelectorAll('button:not(:disabled)')].filter((button) =>
      !button.closest('[inert]') && getComputedStyle(button).visibility !== 'hidden');
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  });

  doorButton.addEventListener('click', openDoors);
  // The artwork and floor around the button can also be tapped.
  entrance.querySelector('.entrance-stage').addEventListener('click', (event) => {
    if (!event.target.closest('button')) openDoors();
  });
  cardButton.addEventListener('click', openInvitation);
  skipButton.addEventListener('click', finish);
  entrance.addEventListener('cancel', (event) => {
    event.preventDefault();
    finish();
  });
  entrance.addEventListener('close', finish);
  motion.addEventListener('change', onMotionChange);
  document.addEventListener('focusin', keepFocusInside);

  try {
    // Native modal semantics contain keyboard focus and make the page underneath inert.
    // Fixed-body locking also covers mobile Safari and restores the original scroll.
    entrance.showModal();
    page.classList.add('entrance-active');
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';
    focusFrame = window.requestAnimationFrame(() => skipButton.focus({ preventScroll: true }));

    const images = [...entrance.querySelectorAll('img')];
    const loaded = images.map((img) => new Promise((resolve) => {
      function settle() {
        if (!img.naturalWidth) {
          img.hidden = true;
          if (img.classList.contains('entrance-frame-art')) entrance.classList.add('entrance-frame-fallback');
        }
        resolve();
      }
      if (img.complete) settle();
      else {
        img.addEventListener('load', settle, { once: true });
        img.addEventListener('error', settle, { once: true });
      }
    }).then(() => img.decode ? img.decode().catch(() => {}) : undefined));
    // All artwork is local. CSS doors, frame and paper remain usable on failed/slow loads.
    assetTimer = window.setTimeout(markReady, entranceConfig.assetWaitMs);
    Promise.all(loaded).then(markReady);
  } catch {
    window.clearTimeout(welcomeTimer);
    finish();
  }
})();
