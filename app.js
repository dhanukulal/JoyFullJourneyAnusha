(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const weddingStart = new Date(byId('wedding-start').dateTime);
  const wishesKey = 'wedding_wishes_anusha_rakshith_v1';
  const rsvpKey = 'wedding_rsvp_anusha_rakshith_v1';

  function readLocal(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function saveLocal(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  function downloadFile(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function initNavigation() {
    const header = byId('site-header') || document.querySelector('.site-header');
    const toggle = byId('menu-toggle');
    const nav = byId('site-nav');
    const mobile = window.matchMedia('(max-width: 43rem)');

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      toggle.querySelector('use').setAttribute('href', open ? '#icon-close' : '#icon-menu');
    }

    header.classList.add('has-mobile-menu');
    toggle.hidden = false;
    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    nav.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!link || !nav.classList.contains('is-open')) return;
      setOpen(false);
      const section = document.querySelector(link.hash);
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
    });
    document.addEventListener('click', (event) => {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    mobile.addEventListener('change', () => setOpen(false));
  }

  function initDialogs() {
    document.querySelectorAll('[data-dialog]').forEach((button) => {
      button.addEventListener('click', () => byId(button.dataset.dialog).showModal());
    });
    const map = byId('venue-map');
    document.querySelector('[data-dialog="map-dialog"]').addEventListener('click', () => {
      if (!map.hasAttribute('src')) map.src = map.dataset.src;
    });

    document.querySelectorAll('dialog.dialog').forEach((dialog) => {
      const surface = dialog.querySelector('.invitation-viewport') || dialog;
      dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const bounds = surface.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) {
          dialog.close();
        }
      });
    });
  }

  function initCountdown() {
    const timer = byId('countdown-timer');
    const displays = [...timer.querySelectorAll('[data-count]')];
    const complete = byId('countdown-complete');
    timer.hidden = false;

    function update() {
      const seconds = Math.ceil((weddingStart - Date.now()) / 1000);
      if (seconds <= 0) {
        timer.hidden = true;
        complete.hidden = false;
        return;
      }

      const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60, seconds % 60];
      displays.forEach((display, index) => {
        const value = String(values[index]).padStart(2, '0');
        if (display.textContent !== value) display.textContent = value;
      });
      window.setTimeout(update, 1000);
    }

    update();
  }

  function initCalendar() {
    const event = {
      title: 'Anusha & Rakshith’s Wedding',
      location: new URL(byId('venue-directions').href).searchParams.get('destination'),
      description: 'The wedding ceremony begins at 12:10 PM IST. The bride’s procession leaves her home at 8:30 AM IST.'
    };
    const calendarTime = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
    const start = calendarTime(weddingStart);
    const google = new URLSearchParams({
      action: 'TEMPLATE', text: event.title, dates: `${start}/${start}`,
      details: event.description, location: event.location
    });
    const yahoo = new URLSearchParams({
      v: '60', view: 'd', type: '20', title: event.title, st: start,
      desc: event.description, in_loc: event.location
    });
    byId('link-gcal').href = `https://calendar.google.com/calendar/render?${google}`;
    byId('link-yahoo-cal').href = `https://calendar.yahoo.com/?${yahoo}`;

    byId('btn-download-ics').addEventListener('click', () => {
      const escape = (text) => text.replace(/[\\,;]/g, (character) => `\\${character}`);
      const encoder = new TextEncoder();
      const fold = (line) => {
        let output = '';
        let bytes = 0;
        for (const character of line) {
          const size = encoder.encode(character).length;
          if (bytes + size > 75) {
            output += '\r\n ';
            bytes = 1;
          }
          output += character;
          bytes += size;
        }
        return output;
      };
      const data = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Anusha and Rakshith//Wedding Invitation//EN',
        'BEGIN:VEVENT', 'UID:wedding-anusha-rakshith-20270110@invitation',
        `DTSTAMP:${calendarTime(new Date())}`, `DTSTART:${start}`,
        `SUMMARY:${escape(event.title)}`, `LOCATION:${escape(event.location)}`,
        `DESCRIPTION:${escape(event.description)}`, 'END:VEVENT', 'END:VCALENDAR', ''
      ].map(fold).join('\r\n');
      downloadFile(new Blob([data], { type: 'text/calendar;charset=utf-8' }), 'anusha-rakshith-wedding.ics');
    });
  }

  function drawKeepsake(canvas, context) {
    const { width, height } = canvas;
    const center = width / 2;
    const names = byId('couple-names');
    const date = document.querySelector('#invitation-date time').textContent.trim();
    const place = document.querySelector('.hero-place').textContent.trim();
    const styles = getComputedStyle(canvas);
    const paper = styles.getPropertyValue('--paper').trim();
    const maroon = styles.getPropertyValue('--maroon').trim();
    const gold = styles.getPropertyValue('--gold').trim();
    const rust = styles.getPropertyValue('--rust').trim();
    const serif = styles.getPropertyValue('--serif').trim();
    const sans = styles.getPropertyValue('--sans').trim();

    const background = context.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, paper);
    background.addColorStop(1, '#e9d8bd');
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#ab8a68';
    context.lineWidth = 2;
    [64, 83].forEach((inset) => context.strokeRect(inset, inset, width - 2 * inset, height - 2 * inset));

    function traceArch(inset, bottom) {
      const shoulder = 725;
      context.beginPath();
      context.moveTo(inset, bottom);
      context.lineTo(inset, shoulder);
      context.arc(center, shoulder, center - inset, Math.PI, 2 * Math.PI);
      context.lineTo(width - inset, bottom);
      context.closePath();
    }

    traceArch(134, 1560);
    context.stroke();
    traceArch(154, 1540);
    context.fillStyle = maroon;
    context.fill();

    context.save();
    context.translate(center, 553);
    context.strokeStyle = gold;
    context.lineWidth = 2.5;
    for (let petal = 0; petal < 8; petal++) {
      context.beginPath();
      context.moveTo(0, -7);
      context.bezierCurveTo(-19, -31, -14, -53, 0, -66);
      context.bezierCurveTo(14, -53, 19, -31, 0, -7);
      context.stroke();
      context.rotate(Math.PI / 4);
    }
    context.restore();

    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = gold;
    context.font = `600 32px ${sans}`;
    context.fillText(date, center, 750, 660);
    context.fillStyle = paper;
    context.font = `176px ${serif}`;
    context.fillText(names.firstChild.textContent.trim(), center, 910, 660);
    context.fillStyle = gold;
    context.font = `italic 154px ${serif}`;
    context.fillText(names.querySelector('.hero-second').textContent.trim(), center, 1075, 660);
    context.fillRect(center - 55, 1175, 110, 2);
    context.fillStyle = paper;
    context.font = `36px ${sans}`;
    context.fillText(place, center, 1250, 650);

    context.fillStyle = rust;
    context.beginPath();
    context.moveTo(center, 1644);
    context.lineTo(center + 27, 1671);
    context.lineTo(center, 1698);
    context.lineTo(center - 27, 1671);
    context.closePath();
    context.fill();
  }

  function initKeepsake() {
    const trigger = byId('keepsake-trigger');
    const canvas = byId('keepsake-art');
    if (!trigger || !canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const download = byId('download-keepsake');
    const status = byId('keepsake-status');
    let image;
    trigger.hidden = false;
    trigger.addEventListener('click', async () => {
      status.textContent = 'Preparing your keepsake…';
      const styles = getComputedStyle(canvas);
      const serif = styles.getPropertyValue('--serif').trim();
      const sans = styles.getPropertyValue('--sans').trim();
      await Promise.allSettled([
        document.fonts.load(`176px ${serif}`),
        document.fonts.load(`italic 154px ${serif}`),
        document.fonts.load(`600 32px ${sans}`)
      ]);
      drawKeepsake(canvas, context);
      canvas.hidden = false;

      canvas.toBlob((blob) => {
        image = blob;
        download.disabled = !image;
        status.textContent = image ? '' : 'This browser couldn’t prepare the PNG.';
      }, 'image/png');
    }, { once: true });

    download.addEventListener('click', () => {
      if (image) downloadFile(image, 'anusha-rakshith-keepsake.png');
    });
  }

  function initGallery() {
    const stage = byId('coverflow-stage');
    const track = byId('coverflow-track');
    const cards = track ? [...track.querySelectorAll('.coverflow-card')] : [];
    const prevBtn = byId('coverflow-prev');
    const nextBtn = byId('coverflow-next');
    const counter = byId('coverflow-counter');
    const title = byId('coverflow-title');
    const dots = byId('coverflow-dots') ? [...byId('coverflow-dots').querySelectorAll('.coverflow-dot')] : [];

    const dialog = byId('gallery-dialog');
    const viewerImage = byId('viewer-image');
    const viewerCaption = byId('viewer-caption');
    const viewerCount = byId('viewer-count');
    const viewerPrev = byId('viewer-prev');
    const viewerNext = byId('viewer-next');

    if (!cards.length) return;

    let currentIndex = 0;
    const total = cards.length;
    let autoplayTimer = null;
    let isAutoplaying = true;
    const AUTO_INTERVAL = 3800; // ms

    // Extract photo list for Lightbox Dialog
    const photos = cards.map((card, i) => {
      const img = card.querySelector('img');
      return {
        index: i,
        src: img.src,
        alt: img.alt || '',
        caption: card.dataset.caption || ''
      };
    });

    // Assign 3D Coverflow rotation positions matching template
    function updateCoverflow(newIndex, restartAutoplay = true) {
      currentIndex = (newIndex + total) % total;

      cards.forEach((card, i) => {
        // Calculate wrapped shortest distance from current index
        let diff = (i - currentIndex) % total;
        if (diff > total / 2) diff -= total;
        if (diff < -total / 2) diff += total;

        // Clear previous position classes
        card.classList.remove('pos-center', 'pos-left-1', 'pos-right-1', 'pos-left-2', 'pos-right-2', 'pos-hidden');

        if (diff === 0) {
          card.classList.add('pos-center');
          card.setAttribute('aria-hidden', 'false');
        } else if (diff === -1) {
          card.classList.add('pos-left-1');
          card.setAttribute('aria-hidden', 'false');
        } else if (diff === 1) {
          card.classList.add('pos-right-1');
          card.setAttribute('aria-hidden', 'false');
        } else if (diff === -2) {
          card.classList.add('pos-left-2');
          card.setAttribute('aria-hidden', 'false');
        } else if (diff === 2) {
          card.classList.add('pos-right-2');
          card.setAttribute('aria-hidden', 'false');
        } else {
          card.classList.add('pos-hidden');
          card.setAttribute('aria-hidden', 'true');
        }
      });

      // Update Pagination Dots
      dots.forEach((dot, idx) => {
        const isActive = idx === currentIndex;
        dot.classList.toggle('active', isActive);
        dot.setAttribute('aria-selected', String(isActive));
      });

      // Update Active Caption & Counter
      if (counter) {
        counter.textContent = `${String(currentIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      }
      if (title && photos[currentIndex]) {
        const cleanTitle = photos[currentIndex].caption.replace(/^Anusha & Rakshith · /i, '');
        title.textContent = cleanTitle || photos[currentIndex].caption;
      }

      if (restartAutoplay && isAutoplaying) {
        resetAutoplay();
      }
    }

    // Autoplay Timer
    function resetAutoplay() {
      if (autoplayTimer) clearInterval(autoplayTimer);
      if (!isAutoplaying) return;
      autoplayTimer = setInterval(() => {
        updateCoverflow(currentIndex + 1, false);
      }, AUTO_INTERVAL);
    }

    function pauseAutoplay() {
      if (autoplayTimer) {
        clearInterval(autoplayTimer);
        autoplayTimer = null;
      }
    }

    // Navigation Buttons
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        updateCoverflow(currentIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        updateCoverflow(currentIndex + 1);
      });
    }

    // Card Clicks (Center opens modal; Left/Right rotates to center)
    cards.forEach((card, idx) => {
      card.addEventListener('click', () => {
        if (card.classList.contains('pos-center')) {
          openLightbox(idx);
        } else {
          updateCoverflow(idx);
        }
      });
    });

    // Pagination Dots Clicks
    dots.forEach((dot, idx) => {
      dot.addEventListener('click', () => {
        updateCoverflow(idx);
      });
    });

    // Pause Autoplay on Hover
    if (stage) {
      stage.addEventListener('mouseenter', () => {
        pauseAutoplay();
      });
      stage.addEventListener('mouseleave', () => {
        if (isAutoplaying) resetAutoplay();
      });

      // Keyboard navigation when stage is focused
      stage.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          updateCoverflow(currentIndex - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          updateCoverflow(currentIndex + 1);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(currentIndex);
        }
      });

      // Touch swipe gestures
      let touchStartX = null;
      stage.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
          touchStartX = e.touches[0].clientX;
        }
      }, { passive: true });

      stage.addEventListener('touchend', (e) => {
        if (touchStartX === null || !e.changedTouches.length) return;
        const diffX = e.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(diffX) > 40) {
          updateCoverflow(currentIndex + (diffX < 0 ? 1 : -1));
        }
      }, { passive: true });
    }

    // =========================================================================
    // Lightbox Dialog Integration
    // =========================================================================
    let lightboxCurrent = 0;

    function openLightbox(idx) {
      if (!dialog || !photos.length) return;
      lightboxCurrent = (idx + photos.length) % photos.length;
      updateLightboxPhoto();
      dialog.showModal();
    }

    function updateLightboxPhoto() {
      const p = photos[lightboxCurrent];
      if (!p) return;
      if (viewerImage) {
        viewerImage.src = p.src;
        viewerImage.alt = p.alt;
      }
      if (viewerCaption) viewerCaption.textContent = p.caption;
      if (viewerCount) viewerCount.textContent = `${lightboxCurrent + 1} / ${photos.length}`;
      if (viewerPrev) viewerPrev.disabled = photos.length <= 1;
      if (viewerNext) viewerNext.disabled = photos.length <= 1;
    }

    if (viewerPrev) {
      viewerPrev.addEventListener('click', () => {
        lightboxCurrent = (lightboxCurrent - 1 + photos.length) % photos.length;
        updateLightboxPhoto();
      });
    }

    if (viewerNext) {
      viewerNext.addEventListener('click', () => {
        lightboxCurrent = (lightboxCurrent + 1) % photos.length;
        updateLightboxPhoto();
      });
    }

    if (dialog) {
      dialog.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          lightboxCurrent = (lightboxCurrent - 1 + photos.length) % photos.length;
          updateLightboxPhoto();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          lightboxCurrent = (lightboxCurrent + 1) % photos.length;
          updateLightboxPhoto();
        }
      });

      const figure = dialog.querySelector('.viewer-figure');
      if (figure) {
        let touchStart = null;
        figure.addEventListener('touchstart', (e) => {
          touchStart = e.touches.length === 1 ? e.touches[0].clientX : null;
        }, { passive: true });
        figure.addEventListener('touchend', (e) => {
          if (touchStart === null || !e.changedTouches.length) return;
          const diff = e.changedTouches[0].clientX - touchStart;
          touchStart = null;
          if (Math.abs(diff) > 40) {
            lightboxCurrent = (lightboxCurrent + (diff < 0 ? 1 : -1) + photos.length) % photos.length;
            updateLightboxPhoto();
          }
        }, { passive: true });
      }
    }

    // Initialize Coverflow and start autoplay
    updateCoverflow(0);
    resetAutoplay();
  }

  function initRsvp() {
    const form = byId('rsvp-form');
    const reply = byId('rsvp-reply');
    const name = byId('rsvp-name');
    const count = byId('rsvp-count');
    const note = byId('rsvp-note-input');
    const status = byId('rsvp-status');
    const share = byId('share-rsvp');
    const fallback = byId('rsvp-copy-fallback');
    const fallbackLabel = byId('rsvp-copy-label');
    const canShare = typeof navigator.share === 'function';
    let prepared = readLocal(rsvpKey);

    if (canShare) share.textContent = 'Share reply';

    function updatePartyDetails() {
      const attending = form.elements.attendance.value === 'yes';
      byId('party-details').hidden = !attending;
      count.disabled = !attending;
    }

    function showReply() {
      const attending = prepared.attendance === 'yes';
      const attendance = attending ? `I’ll attend (${prepared.count} ${prepared.count === 1 ? 'guest' : 'guests'})` : 'I’m unable to attend';
      const summary = `${prepared.name}\n${attendance}${prepared.note ? `\n${prepared.note}` : ''}`;
      byId('rsvp-summary').textContent = summary;
      fallback.value = `RSVP for Anusha and Rakshith’s wedding · 10 January 2027\n\n${summary}`;
      fallback.hidden = fallbackLabel.hidden = true;
      form.hidden = true;
      reply.hidden = false;
    }

    if (prepared && typeof prepared.name === 'string' && ['yes', 'no'].includes(prepared.attendance)) {
      name.value = prepared.name;
      count.value = prepared.count || 1;
      note.value = prepared.note || '';
      form.elements.attendance.value = prepared.attendance;
      updatePartyDetails();
      showReply();
    }

    form.addEventListener('change', (event) => {
      if (event.target.name === 'attendance') updatePartyDetails();
    });
    name.addEventListener('input', () => name.setCustomValidity(''));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const guestName = name.value.trim();
      if (!guestName) {
        name.setCustomValidity('Please enter your name.');
        name.reportValidity();
        return;
      }
      prepared = {
        name: guestName, attendance: form.elements.attendance.value,
        count: count.disabled ? 0 : count.valueAsNumber, note: note.value.trim()
      };
      status.textContent = saveLocal(rsvpKey, prepared) ? 'Reply saved on this device.' : 'Your reply is ready to share. This browser could not save it.';
      showReply();
      share.focus({ preventScroll: true });
    });

    byId('edit-rsvp').addEventListener('click', () => {
      reply.hidden = true;
      form.hidden = false;
      status.textContent = '';
      name.focus({ preventScroll: true });
    });

    share.addEventListener('click', async () => {
      if (canShare) {
        try {
          await navigator.share({ text: fallback.value });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      if (await copyText(fallback.value)) {
        status.textContent = 'Reply copied. Paste it into a message to the family.';
      } else {
        fallback.hidden = fallbackLabel.hidden = false;
        fallback.focus();
        fallback.select();
        status.textContent = '';
      }
    });
  }

  function initGuestbook() {
    const form = byId('guestbook-form');
    const name = byId('guest-name');
    const message = byId('guest-message');
    const list = byId('wishes-container');
    const empty = byId('wishes-empty');
    const status = byId('wish-status');
    const stored = readLocal(wishesKey);
    const wishes = Array.isArray(stored) ? stored.filter((wish) => wish && typeof wish.name === 'string' && typeof wish.message === 'string') : [];
    const prompts = [
      'I hope your life together is always filled with…',
      'My favourite memory with you is…',
      'My wish for the two of you is…',
      'One piece of advice I’d share is…'
    ];
    let promptIndex = 0;

    function renderWish(wish) {
      const item = document.createElement('li');
      item.className = 'wish-card';
      const author = document.createElement('strong');
      author.className = 'wish-author';
      author.textContent = wish.name;
      const note = document.createElement('p');
      note.textContent = wish.message;
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'button button-text';
      copy.textContent = 'Copy wish';
      copy.addEventListener('click', async () => {
        if (await copyText(`${wish.message}\n— ${wish.name}`)) {
          status.textContent = 'Wish copied. Paste it into a message to the couple.';
          copy.textContent = 'Copied';
          window.setTimeout(() => { copy.textContent = 'Copy wish'; }, 2200);
        } else {
          const range = document.createRange();
          range.selectNodeContents(note);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          status.textContent = 'Your wish is selected and ready to copy.';
        }
      });
      item.append(author, note, copy);
      return item;
    }

    list.append(...wishes.map(renderWish));
    empty.hidden = wishes.length > 0;
    byId('wish-prompt').addEventListener('click', () => {
      const hint = byId('wish-prompt-text');
      hint.textContent = prompts[promptIndex];
      hint.hidden = false;
      promptIndex = (promptIndex + 1) % prompts.length;
    });

    [name, message].forEach((field) => {
      field.addEventListener('input', () => field.setCustomValidity(''));
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const blank = [name, message].find((field) => !field.value.trim());
      if (blank) {
        blank.setCustomValidity(blank === name ? 'Please enter your name.' : 'Please write a wish.');
        blank.reportValidity();
        return;
      }
      const wish = { name: name.value.trim(), message: message.value.trim() };
      wishes.unshift(wish);
      status.textContent = saveLocal(wishesKey, wishes) ? 'Your wish was saved in this browser.' : 'Your wish is shown below. This browser could not save it.';
      list.prepend(renderWish(wish));
      empty.hidden = true;
      form.reset();
    });
  }

  class WeddingAudioEngine {
    constructor() {
      this.ctx = null;
      this.isPlaying = false;
      this.masterGain = null;
      this.soundscapeGain = null;
      this.droneOscillators = [];
      this.ragaTimer = null;
      this.phraseIndex = 0;
      this.audioElement = document.getElementById("wedding-audio-track");

      // Raag Bhupali / Yaman Auspicious Wedding Pentatonic Notes (frequencies in Hz)
      // Sa, Re, Ga, Pa, Dha, Sa' (D, E, F#, A, B, D)
      this.scale = [
        293.66, // D4 (Sa)
        329.63, // E4 (Re)
        369.99, // F#4 (Ga)
        440.00, // A4 (Pa)
        493.88, // B4 (Dha)
        587.33, // D5 (Sa')
        659.25, // E5 (Re')
        739.99  // F#5 (Ga')
      ];

      // Melodic phrases
      this.phrases = [
        [0, 1, 2, 3, 2, 1, 0],
        [2, 3, 4, 5, 4, 3, 2],
        [3, 4, 5, 6, 5, 4, 3],
        [5, 4, 3, 2, 1, 2, 0],
        [0, 2, 3, 5, 4, 3, 2, 0]
      ];
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master output with gentle compressor and master gain
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, this.ctx.currentTime);
      compressor.knee.setValueAtTime(30, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(8, this.ctx.currentTime);

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    startDrone() {
      if (!this.ctx || !this.soundscapeGain || this.droneOscillators.length > 0) return;

      // Tanpura frequencies: Pa (A2 = 110Hz), Sa (D3 = 146.83Hz), Sa (146.83Hz), Sa low (D2 = 73.41Hz)
      const dronePitches = [73.41, 110.0, 146.83, 220.0];

      dronePitches.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

        // Low-pass warmth
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(380 + idx * 80, this.ctx.currentTime);

        // Subtle slow pulsating volume for Tanpura strum rhythm
        gain.gain.setValueAtTime(0.032, this.ctx.currentTime);
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.setValueAtTime(0.25 + idx * 0.08, this.ctx.currentTime);
        lfoGain.gain.setValueAtTime(0.015, this.ctx.currentTime);
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        lfo.start();

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.soundscapeGain);

        osc.start();
        this.droneOscillators.push({ osc, gain, lfo });
      });
    }

    playTempleBell(freq = 1174.66) {
      if (!this.ctx || !this.soundscapeGain || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;

      // Bell fundamental and harmonic
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, now);

      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2.76, now); // Bell inharmonicity

      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.soundscapeGain);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 3.3);
      osc2.stop(now + 3.3);
    }

    playFluteNote(freq, startTime, duration) {
      if (!this.ctx || !this.soundscapeGain || this.ctx.state !== "running") return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      // Flute tone (warm sine with subtle triangle & vibrato)
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      // Subtle vibrato (after 0.2s)
      const vibrato = this.ctx.createOscillator();
      const vibratoGain = this.ctx.createGain();
      vibrato.frequency.setValueAtTime(5.2, startTime);
      vibratoGain.gain.setValueAtTime(2.2, startTime);
      vibrato.connect(vibratoGain);
      vibratoGain.connect(osc.frequency);
      vibrato.start(startTime);
      vibrato.stop(startTime + duration);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1400, startTime);

      // Envelope: gentle breath attack and soft release
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(0.18, startTime + 0.12);
      gain.gain.linearRampToValueAtTime(0.165, startTime + duration - 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.soundscapeGain);

      osc.start(startTime);
      osc.stop(startTime + duration);
    }

    playNextPhrase() {
      if (!this.isPlaying || !this.ctx || this.ctx.state !== "running") return;

      const phrase = this.phrases[this.phraseIndex % this.phrases.length];
      this.phraseIndex++;

      // Temple bell ring at the start of every other phrase
      if (this.phraseIndex % 2 === 1) {
        this.playTempleBell(this.scale[5]);
      }

      let t = this.ctx.currentTime + 0.3;
      const noteDuration = 0.85;

      phrase.forEach((noteIdx) => {
        const freq = this.scale[noteIdx];
        this.playFluteNote(freq, t, noteDuration);
        t += noteDuration * 0.92;
      });

      // Schedule next phrase after current phrase finishes
      const phraseDuration = phrase.length * noteDuration * 0.92 + 1.8;
      this.ragaTimer = setTimeout(() => this.playNextPhrase(), phraseDuration * 1000);
    }

    async play() {
      if (this.isPlaying) return;
      if (this.audioElement.hasAttribute('src')) {
        try {
          await this.audioElement.play();
          this.isPlaying = true;
          return;
        } catch {
          // Fall back to the built-in soundscape.
        }
      }
      this.init();
      if (!this.ctx) throw new Error('Web Audio is unavailable');
      if (this.ctx.state !== 'running') await this.ctx.resume();
      if (this.ctx.state !== 'running') throw new Error('Audio playback is waiting for interaction');
      if (this.soundscapeGain) this.soundscapeGain.disconnect();
      this.soundscapeGain = this.ctx.createGain();
      this.soundscapeGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      this.soundscapeGain.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 0.45);
      this.soundscapeGain.connect(this.masterGain);
      this.isPlaying = true;
      this.startDrone();
      this.playNextPhrase();
    }

    pause() {
      this.isPlaying = false;
      clearTimeout(this.ragaTimer);
      this.audioElement.pause();
      this.droneOscillators.forEach(({ osc, lfo, gain }) => {
        osc.stop();
        lfo.stop();
        gain.disconnect();
      });
      this.droneOscillators = [];
      if (this.soundscapeGain) {
        this.soundscapeGain.disconnect();
        this.soundscapeGain = null;
      }
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => { });
    }

    stop() {
      this.pause();
      this.phraseIndex = 0;
      if (this.audioElement.hasAttribute('src')) {
        this.audioElement.currentTime = 0;
      }
    }
  }

  function initInvitation() {
    const audio = new WeddingAudioEngine();
    const dialog = byId('invitation-dialog');
    const viewport = byId('invitation-viewport');
    const reveal = byId('reveal-invitation');
    const revealLabel = byId('invitation-open-label');
    const revealStatus = byId('invitation-opening-status');
    const music = byId('music-floating-btn');
    const quickPause = byId('quick-pause');
    const quickStop = byId('quick-stop');
    const label = byId('music-tooltip');

    reveal.addEventListener('click', () => {
      if (dialog.classList.contains('is-unsealing')) return;
      dialog.classList.add('is-unsealing');
      const exit = dialog.getAnimations().find((animation) => animation.animationName === 'close-invitation');
      if (!exit) {
        dialog.classList.remove('is-unsealing'); dialog.classList.add('is-card-revealed'); dialog.querySelector('.kannada-reveal').hidden = false; viewport.scrollTop = 0; dialog.querySelector('.kannada-reveal a').focus({preventScroll:true});
        return;
      }

      reveal.setAttribute('aria-disabled', 'true');
      revealLabel.textContent = 'Opening invitation…';
      revealStatus.textContent = 'Opening the wedding invitation.';
      if (viewport.scrollTop > 0) viewport.scrollTo({ top: 0, behavior: 'smooth' });
      const showHome = () => {
        if (dialog.open) { dialog.classList.remove('is-unsealing'); dialog.classList.add('is-card-revealed'); dialog.querySelector('.kannada-reveal').hidden = false; viewport.scrollTop = 0; dialog.querySelector('.kannada-reveal a').focus({preventScroll:true}); }
      };
      exit.finished.then(showHome, showHome);
    });

    dialog.addEventListener('close', () => {
      dialog.classList.remove('is-unsealing', 'is-card-revealed');
      dialog.querySelector('.kannada-reveal').hidden = true;
      reveal.removeAttribute('aria-disabled');
      revealLabel.textContent = 'Open invitation';
      revealStatus.textContent = '';
    });

    let hasActiveSession = false;
    let isTogglingMusic = false;

    function syncCompactPair(toggleBtn, stopBtn, showContainer, containerEl) {
      if (containerEl) containerEl.hidden = !showContainer;
      if (toggleBtn) {
        const actionLabel = audio.isPlaying ? 'Pause music' : 'Play music';
        toggleBtn.setAttribute('aria-pressed', String(audio.isPlaying));
        toggleBtn.setAttribute('aria-label', actionLabel);
        toggleBtn.title = actionLabel;
        const use = toggleBtn.querySelector('use');
        if (use) use.setAttribute('href', audio.isPlaying ? '#icon-pause' : '#icon-play');
      }
      if (stopBtn) {
        stopBtn.hidden = !(audio.isPlaying || hasActiveSession);
      }
    }

    function syncMusic() {
      music.setAttribute('aria-pressed', String(audio.isPlaying));
      label.textContent = audio.isPlaying ? 'Pause music' : 'Play music';
      syncCompactPair(quickPause, quickStop, true, byId('quick-music-controls'));
      const entrance = byId('wedding-entrance');
      const entranceOpen = Boolean(entrance && entrance.dataset.state !== 'closed');
      syncCompactPair(
        byId('entrance-music-toggle'),
        byId('entrance-music-stop'),
        audio.isPlaying || (hasActiveSession && entranceOpen),
        byId('entrance-music-controls')
      );
    }

    async function startMusic() {
      if (audio.isPlaying || isTogglingMusic) {
        syncMusic();
        return;
      }
      isTogglingMusic = true;
      music.disabled = true;
      try {
        await audio.play();
        if (document.hidden) audio.pause();
        else hasActiveSession = true;
        byId('music-status').textContent = '';
      } catch {
        byId('music-status').textContent = 'Music could not start on this device.';
      } finally {
        isTogglingMusic = false;
        music.disabled = false;
        syncMusic();
      }
    }

    async function toggleMusic() {
      if (isTogglingMusic) return;
      if (audio.isPlaying) {
        audio.pause();
        syncMusic();
        return;
      }
      await startMusic();
    }

    function stopMusic() {
      if (isTogglingMusic) return;
      audio.stop();
      hasActiveSession = false;
      syncMusic();
    }

    music.addEventListener('click', toggleMusic);
    quickPause.addEventListener('click', toggleMusic);
    quickStop.addEventListener('click', stopMusic);
    document.addEventListener('click', (event) => {
      if (event.target.closest('#entrance-music-toggle')) toggleMusic();
      else if (event.target.closest('#entrance-music-stop')) stopMusic();
    });
    document.addEventListener('wedding:doors-open', startMusic);
    document.addEventListener('wedding:entrance-start', syncMusic);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && audio.isPlaying) {
        audio.pause();
        syncMusic();
      }
    });
    syncMusic();

  }

  initNavigation();
  initDialogs();
  initCountdown();
  initCalendar();
  initKeepsake();
  initGallery();
  initRsvp();
  initGuestbook();
  initInvitation();
})();
