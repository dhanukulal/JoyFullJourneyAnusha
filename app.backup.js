/* Aarav & Meera — invitation interactions. No guest information is sent to a server. */
(() => {
  "use strict";

  const ready = (callback) => {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", callback, { once: true });
    else callback();
  };

  ready(() => {
    const $ = (selector, scope = document) => scope.querySelector(selector);
    const $$ = (selector, scope = document) =>
      Array.from(scope.querySelectorAll(selector));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let toastTimer;

    function toast(message) {
      const element = $("#toast");
      if (!element) return;
      clearTimeout(toastTimer);
      element.textContent = message;
      element.hidden = false;
      element.classList.add("is-visible");
      toastTimer = setTimeout(() => {
        element.classList.remove("is-visible");
        element.hidden = true;
      }, 5000);
    }

    // Mobile navigation retains ordinary anchor navigation and keyboard access.
    const menuToggle = $("#menu-toggle");
    const mobileMenu = $("#mobile-menu");
    function closeMenu(returnFocus = false) {
      if (!menuToggle || !mobileMenu) return;
      const wasOpen = menuToggle.getAttribute("aria-expanded") === "true";
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation");
      mobileMenu.hidden = true;
      document.body.classList.remove("nav-open");
      if (returnFocus && wasOpen) menuToggle.focus();
    }
    if (menuToggle && mobileMenu) {
      menuToggle.addEventListener("click", () => {
        const open = menuToggle.getAttribute("aria-expanded") !== "true";
        menuToggle.setAttribute("aria-expanded", String(open));
        menuToggle.setAttribute(
          "aria-label",
          open ? "Close navigation" : "Open navigation",
        );
        mobileMenu.hidden = !open;
        document.body.classList.toggle("nav-open", open);
      });
      $$("a", mobileMenu).forEach((link) =>
        link.addEventListener("click", () => closeMenu()),
      );
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeMenu(true);
      });
      window
        .matchMedia("(min-width: 901px)")
        .addEventListener("change", (event) => {
          if (event.matches) closeMenu();
        });
    }

    // All guests see the same countdown, regardless of their device time zone.
    const weddingTime = Date.parse("2027-02-14T16:00:00+05:30");
    const countdownNodes = $$("[data-countdown]");
    function updateCountdown() {
      const seconds = Math.max(
        0,
        Math.floor((weddingTime - Date.now()) / 1000),
      );
      const parts = {
        days: Math.floor(seconds / 86400),
        hours: Math.floor(seconds / 3600) % 24,
        minutes: Math.floor(seconds / 60) % 60,
        seconds: seconds % 60,
      };
      countdownNodes.forEach((node) => {
        const value = parts[node.dataset.countdown];
        if (value !== undefined)
          node.textContent = String(value).padStart(2, "0");
      });
      if (seconds === 0 && $("#countdown-caption")) {
        $("#countdown-caption").textContent = "The next chapter has begun.";
      }
    }
    if (countdownNodes.length) {
      updateCountdown();
      setInterval(updateCountdown, 1000);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) updateCountdown();
      });
    }

    // A keyboard-accessible tab list keeps each day easy to explore.
    const dayTabs = $$("[data-day]");
    const dayPanels = $$("[data-day-panel]");
    function selectDay(tab, moveFocus = false) {
      if (!tab) return;
      dayTabs.forEach((item) => {
        const selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        item.tabIndex = selected ? 0 : -1;
        item.classList.toggle("is-active", selected);
        item.classList.toggle("active", selected);
      });
      dayPanels.forEach((panel) => {
        panel.hidden = panel.dataset.dayPanel !== tab.dataset.day;
      });
      if (moveFocus) tab.focus();
    }
    dayTabs.forEach((tab, index) => {
      tab.addEventListener("click", () => selectDay(tab));
      tab.addEventListener("keydown", (event) => {
        let next;
        if (event.key === "ArrowRight") next = (index + 1) % dayTabs.length;
        if (event.key === "ArrowLeft")
          next = (index - 1 + dayTabs.length) % dayTabs.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = dayTabs.length - 1;
        if (next !== undefined) {
          event.preventDefault();
          selectDay(dayTabs[next], true);
        }
      });
    });
    if (dayTabs.length)
      selectDay(
        dayTabs.find((tab) => tab.getAttribute("aria-selected") === "true") ||
          dayTabs[0],
      );

    // Calendar files use explicit UTC dates, valid escaping, and RFC 5545 folding.
    const events = {
      welcome: {
        title: "The welcome evening",
        start: "2027-02-12T18:00:00+05:30",
        end: "2027-02-12T21:00:00+05:30",
      },
      haldi: {
        title: "Haldi & happy hearts",
        start: "2027-02-13T11:00:00+05:30",
        end: "2027-02-13T13:00:00+05:30",
      },
      sangeet: {
        title: "Sangeet under the stars",
        start: "2027-02-13T19:00:00+05:30",
        end: "2027-02-13T23:00:00+05:30",
      },
      wedding: {
        title: "The wedding ceremony",
        start: "2027-02-14T16:00:00+05:30",
        end: "2027-02-14T18:00:00+05:30",
      },
      reception: {
        title: "Dinner, dancing & forever",
        start: "2027-02-14T19:30:00+05:30",
        end: "2027-02-14T23:00:00+05:30",
      },
    };
    const calendarDate = (value) =>
      new Date(value)
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}Z$/, "Z");
    const calendarEscape = (value) =>
      String(value)
        .replace(/\\/g, "\\\\")
        .replace(/\r?\n/g, "\\n")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,");
    function foldCalendarLine(line) {
      const encoder = new TextEncoder();
      const chunks = [];
      let chunk = "";
      let bytes = 0;
      for (const character of line) {
        const size = encoder.encode(character).length;
        if (bytes + size > 75) {
          chunks.push(chunk);
          chunk = " ";
          bytes = 1;
        }
        chunk += character;
        bytes += size;
      }
      chunks.push(chunk);
      return chunks.join("\r\n");
    }
    $$("[data-calendar]").forEach((button) =>
      button.addEventListener("click", (event) => {
        event.preventDefault();
        const key = button.dataset.calendar;
        const selected =
          key === "all"
            ? Object.entries(events)
            : events[key]
              ? [[key, events[key]]]
              : [];
        if (!selected.length) return;
        const lines = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Aarav and Meera//Wedding Invitation//EN",
          "CALSCALE:GREGORIAN",
          "METHOD:PUBLISH",
        ];
        selected.forEach(([eventKey, weddingEvent]) => {
          lines.push(
            "BEGIN:VEVENT",
            `UID:aarav-meera-demo-${eventKey}-202702@wedding-invitation.local`,
            `DTSTAMP:${calendarDate(Date.now())}`,
            `DTSTART:${calendarDate(weddingEvent.start)}`,
            `DTEND:${calendarDate(weddingEvent.end)}`,
            `SUMMARY:${calendarEscape(`Aarav & Meera — ${weddingEvent.title} (sample)`)}`,
            `LOCATION:${calendarEscape("The Marigold Palace, Jaipur (sample venue)")}`,
            `DESCRIPTION:${calendarEscape("Sample wedding invitation schedule. The names, dates and venue are illustrative and should be replaced before sharing with real guests. All event times are India Standard Time (UTC+05:30).")}`,
            "STATUS:TENTATIVE",
            "END:VEVENT",
          );
        });
        lines.push("END:VCALENDAR");
        const blob = new Blob(
          [lines.map(foldCalendarLine).join("\r\n") + "\r\n"],
          { type: "text/calendar;charset=utf-8" },
        );
        const url = URL.createObjectURL(blob);
        const download = document.createElement("a");
        download.href = url;
        download.download =
          key === "all"
            ? "aarav-meera-wedding-weekend.ics"
            : `aarav-meera-${key}.ics`;
        document.body.append(download);
        download.click();
        download.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        toast("Calendar file ready. Open it to add the sample celebration.");
      }),
    );

    function confetti() {
      if (reducedMotion.matches || !Element.prototype.animate) return;
      const colors = ["#b77b2c", "#7b283c", "#e5b95d", "#dca0a1", "#829577"];
      for (let index = 0; index < 28; index += 1) {
        const petal = document.createElement("span");
        petal.setAttribute("aria-hidden", "true");
        Object.assign(petal.style, {
          position: "fixed",
          left: "50%",
          top: "52%",
          width: "7px",
          height: "12px",
          borderRadius: index % 2 ? "60% 0 60% 0" : "2px",
          background: colors[index % colors.length],
          zIndex: "9999",
          pointerEvents: "none",
        });
        document.body.append(petal);
        const horizontal =
          (Math.random() - 0.5) * Math.min(window.innerWidth, 700);
        const animation = petal.animate(
          [
            { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
            {
              transform: `translate(${horizontal * 0.55}px, -${120 + Math.random() * 160}px) rotate(${Math.random() * 180}deg)`,
              opacity: 1,
              offset: 0.35,
            },
            {
              transform: `translate(${horizontal}px, ${window.innerHeight * 0.55}px) rotate(${180 + Math.random() * 540}deg)`,
              opacity: 0,
            },
          ],
          {
            duration: 1600 + Math.random() * 1100,
            easing: "cubic-bezier(.2,.7,.5,1)",
          },
        );
        animation.onfinish = () => petal.remove();
        animation.oncancel = () => petal.remove();
      }
    }

    // This is an intentionally local design preview, never a claimed delivery.
    const rsvpForm = $("#rsvp-form");
    const rsvpSuccess = $("#rsvp-success");
    const storageKey = "aarav-meera-invitation:rsvp:v1";
    let lastResponse = null;
    if (rsvpForm) {
      const nameInput = $('[name="name"]', rsvpForm);
      const attendance = $('[name="attendance"]', rsvpForm);
      const guestInput = $('[name="guests"]', rsvpForm);
      const attendingDetails = $("#attending-details");
      const eventInputs = $$('[name="events"]', rsvpForm);
      eventInputs.forEach((input) => {
        input.required = false;
        const labelText = input.labels?.[0]?.textContent
          .trim()
          .replace(/\s+/g, " ");
        // Explicit text excludes decorative CSS checkmarks from the accessible name.
        if (labelText && !input.hasAttribute("aria-label"))
          input.setAttribute("aria-label", labelText);
      });

      function validateEvents() {
        if (!eventInputs.length) return;
        const needsSelection =
          attendance?.value !== "no" &&
          !eventInputs.some((input) => input.checked);
        eventInputs[0].setCustomValidity(
          needsSelection ? "Please choose at least one celebration." : "",
        );
      }
      function updateAttendance() {
        const attending = attendance?.value !== "no";
        if (attendingDetails) {
          attendingDetails.hidden = !attending;
          $$("input, select, textarea", attendingDetails).forEach((input) => {
            input.disabled = !attending;
          });
        }
        if (guestInput) {
          guestInput.required = attending;
          guestInput.disabled = !attending;
          if (!guestInput.value || Number(guestInput.value) < 1)
            guestInput.value = "1";
          if (!attending) guestInput.setCustomValidity("");
        }
        if (!attending)
          eventInputs.forEach((input) => input.setCustomValidity(""));
        else validateEvents();
      }
      attendance?.addEventListener("change", updateAttendance);
      eventInputs.forEach((input) =>
        input.addEventListener("change", validateEvents),
      );
      nameInput?.addEventListener("input", () =>
        nameInput.setCustomValidity(""),
      );

      function eventLabel(value) {
        if (events[value]) return events[value].title;
        const input = eventInputs.find((item) => item.value === value);
        return (
          input?.labels?.[0]?.textContent.trim().replace(/\s+/g, " ") || value
        );
      }
      function showResponse(response, saved, moveFocus = false) {
        lastResponse = response;
        if (!rsvpSuccess) {
          toast(
            saved
              ? "Your preview RSVP is saved on this device. It has not been sent."
              : "Your preview RSVP is complete, but this browser could not save it. It has not been sent.",
          );
          return;
        }
        rsvpForm.hidden = true;
        rsvpSuccess.hidden = false;
        const heading = $("h3", rsvpSuccess);
        const notice = $(".demo-notice", rsvpSuccess);
        if (heading)
          heading.textContent = saved
            ? "Your reply is saved."
            : "Your preview is ready.";
        const storageNotice = saved
          ? "This is a design preview. Your reply is saved only on this device and hasn’t been sent to the couple."
          : "This is a design preview. Your browser could not save this reply for your next visit. It is available only while this page stays open and has not been sent to the couple.";
        if (notice) notice.textContent = storageNotice;
        const summary = $("#rsvp-summary");
        const firstName = response.name.split(/\s+/)[0];
        const guestText =
          response.guests === 1 ? "1 guest" : `${response.guests} guests`;
        const celebrations = response.events.map(eventLabel).join(", ");
        const details =
          response.attendance === "yes"
            ? `${firstName}, your preview RSVP is for ${guestText}${celebrations ? `: ${celebrations}` : ""}.`
            : `${firstName}, your preview RSVP says you are unable to attend.`;
        if (summary)
          summary.textContent = notice
            ? details
            : `${details} ${storageNotice}`;
        if (moveFocus) {
          rsvpSuccess.tabIndex = -1;
          rsvpSuccess.focus({ preventScroll: true });
          rsvpSuccess.scrollIntoView({
            behavior: reducedMotion.matches ? "instant" : "smooth",
            block: "nearest",
          });
        }
      }
      function restoreFields(response) {
        for (const key of [
          "name",
          "attendance",
          "guests",
          "dietary",
          "song",
          "note",
        ]) {
          const input = $(`[name="${key}"]`, rsvpForm);
          if (input && response[key] !== undefined)
            input.value = String(response[key]);
        }
        eventInputs.forEach((input) => {
          input.checked = response.events.includes(input.value);
        });
        updateAttendance();
      }

      rsvpForm.addEventListener("submit", (event) => {
        event.preventDefault();
        if (nameInput)
          nameInput.setCustomValidity(
            nameInput.value.trim() ? "" : "Please enter your name.",
          );
        validateEvents();
        if (!rsvpForm.reportValidity()) return;
        const data = new FormData(rsvpForm);
        const isAttending = data.get("attendance") !== "no";
        const count = Number(data.get("guests") || 1);
        if (
          isAttending &&
          (!Number.isInteger(count) || count < 1 || count > 5)
        ) {
          guestInput?.setCustomValidity(
            "Please choose between 1 and 5 guests.",
          );
          guestInput?.reportValidity();
          return;
        }
        const response = {
          version: 1,
          name: String(data.get("name") || "")
            .trim()
            .slice(0, 120),
          attendance: isAttending ? "yes" : "no",
          guests: isAttending ? count : 0,
          events: isAttending ? data.getAll("events").map(String) : [],
          dietary: String(data.get("dietary") || "")
            .trim()
            .slice(0, 500),
          song: String(data.get("song") || "")
            .trim()
            .slice(0, 250),
          note: String(data.get("note") || "")
            .trim()
            .slice(0, 1000),
          savedAt: new Date().toISOString(),
        };
        let saved = false;
        try {
          localStorage.setItem(storageKey, JSON.stringify(response));
          saved = true;
        } catch {
          /* Private browsing or storage restrictions should not break the preview. */
        }
        showResponse(response, saved, true);
        if (isAttending) confetti();
      });
      guestInput?.addEventListener("input", () =>
        guestInput.setCustomValidity(""),
      );
      guestInput?.addEventListener("change", () =>
        guestInput.setCustomValidity(""),
      );
      $("#edit-rsvp")?.addEventListener("click", () => {
        if (lastResponse) restoreFields(lastResponse);
        if (rsvpSuccess) rsvpSuccess.hidden = true;
        rsvpForm.hidden = false;
        nameInput?.focus({ preventScroll: true });
      });
      updateAttendance();
      try {
        const stored = JSON.parse(localStorage.getItem(storageKey) || "null");
        if (
          stored?.version === 1 &&
          typeof stored.name === "string" &&
          stored.name.trim() &&
          stored.name.length <= 120 &&
          ["yes", "no"].includes(stored.attendance) &&
          Number.isInteger(stored.guests) &&
          stored.guests >= 0 &&
          stored.guests <= 5 &&
          Array.isArray(stored.events) &&
          stored.events.every(
            (value) => typeof value === "string" && value.length <= 100,
          )
        ) {
          restoreFields(stored);
          showResponse(stored, true);
        }
      } catch {
        /* Ignore unavailable or malformed local preview data. */
      }
    }

    // Native dialog provides focus trapping and Escape dismissal for the gallery.
    const gallery = $$(".gallery-item[data-image]");
    const photoDialog = $("#photo-dialog");
    const dialogImage = $("#dialog-image");
    const dialogCaption = $("#dialog-caption");
    let photoIndex = 0;
    let photoOpener;
    function renderPhoto(index) {
      if (!gallery.length || !dialogImage) return;
      photoIndex = (index + gallery.length) % gallery.length;
      const item = gallery[photoIndex];
      dialogImage.src = item.dataset.image;
      dialogImage.alt =
        item.dataset.caption || $("img", item)?.alt || "Wedding inspiration";
      if (dialogCaption)
        dialogCaption.textContent =
          item.dataset.caption || "A little glimpse of the celebration";
      const photoCount = $("#photo-count");
      if (photoCount)
        photoCount.textContent = `${photoIndex + 1} / ${gallery.length}`;
    }
    if (
      photoDialog &&
      dialogImage &&
      typeof photoDialog.showModal === "function"
    ) {
      gallery.forEach((item, index) =>
        item.addEventListener("click", () => {
          photoOpener = item;
          renderPhoto(index);
          photoDialog.showModal();
          document.body.classList.add("photo-open");
        }),
      );
      $("#close-photo")?.addEventListener("click", () => photoDialog.close());
      $("#prev-photo")?.addEventListener("click", () =>
        renderPhoto(photoIndex - 1),
      );
      $("#next-photo")?.addEventListener("click", () =>
        renderPhoto(photoIndex + 1),
      );
      photoDialog.addEventListener("click", (event) => {
        if (event.target !== photoDialog) return;
        const bounds = photoDialog.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          photoDialog.close();
      });
      photoDialog.addEventListener("keydown", (event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          renderPhoto(photoIndex + (event.key === "ArrowRight" ? 1 : -1));
        }
      });
      photoDialog.addEventListener("close", () => {
        document.body.classList.remove("photo-open");
        photoOpener?.focus({ preventScroll: true });
      });
    }

    $("#share-invitation")?.addEventListener("click", async () => {
      const invitationUrl = new URL(window.location.href);
      invitationUrl.hash = "";
      const share = {
        title: "Aarav & Meera — You are invited",
        text: "A little love, a little magic, and a celebration to remember. Explore this sample wedding invitation.",
        url: invitationUrl.href,
      };
      try {
        if (navigator.share) {
          await navigator.share(share);
          toast("Invitation shared.");
        } else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(invitationUrl.href);
          toast(
            "Invitation link copied. The current site access settings still apply.",
          );
        } else {
          toast("Copy the address from your browser to share this invitation.");
        }
      } catch (error) {
        if (error?.name !== "AbortError")
          toast(
            "Sharing was unavailable. You can copy the address from your browser.",
          );
      }
    });

    // Optional ambient chimes start only on an explicit tap, and stop off-screen.
    const musicToggle = $("#music-toggle");
    const musicLabel = $("#music-label");
    let audioContext;
    let musicInterval;
    let musicPlaying = false;
    let musicStarting = false;
    let noteIndex = 0;
    const activeNotes = new Set();
    function setMusicState(playing) {
      musicPlaying = playing;
      if (!musicToggle) return;
      musicToggle.setAttribute("aria-pressed", String(playing));
      musicToggle.setAttribute(
        "aria-label",
        playing ? "Turn ambient sound off" : "Turn ambient sound on",
      );
      musicToggle.classList.toggle("is-playing", playing);
      if (musicLabel)
        musicLabel.textContent = playing ? "Sound on" : "Sound off";
    }
    function stopMusic() {
      clearInterval(musicInterval);
      musicInterval = undefined;
      activeNotes.forEach((oscillator) => {
        try {
          oscillator.stop();
        } catch {
          /* A note may have already stopped. */
        }
      });
      activeNotes.clear();
      if (audioContext?.state === "running")
        audioContext.suspend().catch(() => {});
      setMusicState(false);
    }
    function playNote() {
      if (!musicPlaying || !audioContext || audioContext.state !== "running")
        return;
      const notes = [261.63, 329.63, 392, 523.25, 440, 392, 329.63, 293.66];
      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = notes[noteIndex++ % notes.length];
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.7);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      activeNotes.add(oscillator);
      oscillator.onended = () => {
        activeNotes.delete(oscillator);
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + 2.8);
    }
    if (musicToggle) {
      setMusicState(false);
      musicToggle.addEventListener("click", async () => {
        if (musicPlaying) {
          stopMusic();
          return;
        }
        if (musicStarting) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) {
          toast("Ambient sound is unavailable in this browser.");
          return;
        }
        musicStarting = true;
        try {
          if (!audioContext) audioContext = new AudioContext();
          await audioContext.resume();
          if (document.hidden) {
            stopMusic();
            return;
          }
          setMusicState(true);
          playNote();
          musicInterval = setInterval(playNote, 1650);
        } catch {
          stopMusic();
          toast("Sound could not start. Tap again to try.");
        } finally {
          musicStarting = false;
        }
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopMusic();
      });
      window.addEventListener("pagehide", stopMusic);
    }

    // Content remains visible if JavaScript or IntersectionObserver is unavailable.
    const revealElements = $$("[data-reveal]");
    if ("IntersectionObserver" in window && !reducedMotion.matches) {
      document.documentElement.classList.add("reveal-ready");
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.06, rootMargin: "0px 0px -24px 0px" },
      );
      revealElements.forEach((element) => observer.observe(element));
      reducedMotion.addEventListener("change", (event) => {
        if (event.matches) {
          observer.disconnect();
          revealElements.forEach((element) =>
            element.classList.add("is-visible"),
          );
        }
      });
    } else
      revealElements.forEach((element) => element.classList.add("is-visible"));
  });
})();
