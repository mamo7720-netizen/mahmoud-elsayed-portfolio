/* ==========================================================================
   INTERACTIVE INCOMING CALL — widget first, pop-up on click
   The floating widget arrives ten seconds after load; clicking it opens the
   call pop-up (it never opens on its own). GSAP (already loaded by the page)
   handles the entrance and the decline shake; everything degrades gracefully
   when it is unavailable. No audio is used anywhere.
   ========================================================================== */

(function () {
  "use strict";

  const modal = document.getElementById("icModal");
  if (!modal) return;

  const root = document.getElementById("incomingCall");
  const floatEl = document.getElementById("icFloat");
  const trigger = document.getElementById("icTrigger");
  const card = modal.querySelector(".ic-card");
  const closeBtn = document.getElementById("icClose");
  const overlay = document.getElementById("icOverlay");
  const answerBtn = document.getElementById("icAnswer");
  const answerLabel = document.getElementById("icAnswerLabel");
  const declineBtn = document.getElementById("icDecline");
  const actionsEl = document.getElementById("icActions");
  const noteEl = document.getElementById("icNote");

  if (!root || !floatEl || !trigger || !card || !closeBtn || !answerBtn || !declineBtn || !actionsEl || !noteEl) {
    return;
  }

  const gsap = window.gsap;
  const hasGsap = !!(gsap && typeof gsap.to === "function" && typeof gsap.set === "function");
  const reduceMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  /* Localhost-only switch so the touch flow can be verified on desktop. */
  const isLocalhost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const forceTouch = isLocalhost && /[?&]ic_touch=1/.test(location.search);
  function isCoarse() {
    if (forceTouch) return true;
    return !!(window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches);
  }

  const WHATSAPP_NUMBER = (modal.getAttribute("data-whatsapp-number") || "").replace(/\D/g, "");
  const WHATSAPP_MESSAGE =
    "Hi Mahmoud, I found your portfolio and I'd like to talk about a design and branding project for my brand.";
  const WHATSAPP_URL = WHATSAPP_NUMBER
    ? "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(WHATSAPP_MESSAGE)
    : "";

  /* The widget rings in ten seconds after the page is opened. */
  const WIDGET_DELAY = 10000;

  const MOBILE_PUSHES = [
    { x: 54, y: -34, note: "Not so fast." },
    { x: -52, y: -30, note: "Not so fast." },
    { x: 48, y: 26, note: "Calm now — try again." },
    { x: -46, y: 24, note: "Calm now — try again." }
  ];

  const AVOID_RADIUS = 135;
  const AVOID_EXIT_RADIUS = 205;
  const AVOID_IDLE_MS = 3100;

  const DRAG_RESISTANCE = 0.48;
  const DRAG_MAX = 200;
  const DRAG_SNAP = 420;

  const state = {
    open: false,
    stage: 0,
    answering: false,
    declineDisabled: false,
    mobilePush: 0,
    avoidCount: 0,
    inZone: false,
    restCenter: null,
    restTimer: 0,
    avoidIdleTimer: 0,
    disableTimer: 0,
    answerTimer: 0,
    revealTimer: 0,
    entranceTl: null,
    cardShake: null,
    lastFocus: null,
    dragging: false,
    dragMoved: false,
    dragPointer: null,
    dragStartX: 0,
    dragStartY: 0,
    dragRaw: 0
  };

  let quickX = null;
  let quickY = null;
  let savedBodyPadding = "";

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */

  function setNote(text) {
    if (noteEl.textContent !== text) noteEl.textContent = text;
  }

  function killTweens(target) {
    if (hasGsap) gsap.killTweensOf(target);
  }

  function clearTransform(el) {
    if (hasGsap) gsap.set(el, { clearProps: "transform" });
    else el.style.transform = "";
  }

  function currentOffset(el) {
    if (!hasGsap) return { x: 0, y: 0 };
    return {
      x: Number(gsap.getProperty(el, "x")) || 0,
      y: Number(gsap.getProperty(el, "y")) || 0
    };
  }

  function moveTo(el, x, y, duration, ease, onComplete) {
    if (!hasGsap || reduceMotion) {
      if (hasGsap) gsap.set(el, { x: x, y: y });
      else el.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      if (onComplete) onComplete();
      return;
    }
    gsap.to(el, {
      x: x,
      y: y,
      duration: duration,
      ease: ease,
      overwrite: "auto",
      onComplete: onComplete
    });
  }

  function moveY(el, y, duration, ease) {
    if (!hasGsap || reduceMotion) {
      if (hasGsap) gsap.set(el, { y: y });
      else el.style.transform = "translate3d(0," + y + "px,0)";
      return;
    }
    gsap.to(el, { y: y, duration: duration, ease: ease, overwrite: "auto" });
  }

  function downDistance(ratio, cap) {
    return Math.round(Math.min(cap, window.innerHeight * ratio));
  }

  function centerOf(el) {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function captureRestCenter() {
    const offset = currentOffset(declineBtn);
    const center = centerOf(declineBtn);
    state.restCenter = { x: center.x - offset.x, y: center.y - offset.y };
  }

  function focusableIn(container) {
    return Array.from(
      container.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(function (el) {
      return el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement;
    });
  }

  function vibrate(pattern) {
    if (typeof navigator.vibrate !== "function") return;
    try {
      navigator.vibrate(pattern);
    } catch (error) {
      /* Some browsers expose it but block it without a user gesture. */
    }
  }

  /* ------------------------------------------------------------------ */
  /* Scroll lock                                                         */
  /* ------------------------------------------------------------------ */

  function lockScroll() {
    const gap = window.innerWidth - document.documentElement.clientWidth;
    savedBodyPadding = document.body.style.paddingRight || "";
    if (gap > 0) document.body.style.paddingRight = gap + "px";
    document.body.classList.add("ic-modal-open");
  }

  function unlockScroll() {
    document.body.classList.remove("ic-modal-open");
    document.body.style.paddingRight = savedBodyPadding;
  }

  /* ------------------------------------------------------------------ */
  /* Entrance                                                            */
  /* ------------------------------------------------------------------ */

  function playEntrance() {
    const pieces = card.querySelectorAll("[data-ic-in]");

    if (!hasGsap || reduceMotion) {
      if (hasGsap) gsap.set([card].concat(Array.from(pieces)), { clearProps: "opacity,transform" });
      return;
    }

    if (state.entranceTl) state.entranceTl.kill();
    if (state.cardShake) state.cardShake.kill();

    gsap.set(card, { opacity: 0, y: 30, scale: 0.93 });
    gsap.set(pieces, { opacity: 0, y: 16 });

    const tl = gsap.timeline();
    state.entranceTl = tl;
    tl.to(card, {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.64,
      ease: "power3.out"
    }).to(
      pieces,
      {
        opacity: 1,
        y: 0,
        duration: 0.5,
        stagger: 0.07,
        ease: "power2.out"
      },
      0.12
    );
  }

  /* A quick physical shake of the whole card whenever decline is pressed. */
  function shakeCard() {
    if (!hasGsap || reduceMotion) return;

    if (state.cardShake) state.cardShake.kill();

    state.cardShake = gsap
      .timeline({
        onComplete: function () {
          state.cardShake = null;
          gsap.set(card, { x: 0 });
        }
      })
      .to(card, { x: -10, duration: 0.07, ease: "power2.out" })
      .to(card, { x: 8, duration: 0.07, ease: "power2.inOut" })
      .to(card, { x: -6, duration: 0.07, ease: "power2.inOut" })
      .to(card, { x: 4, duration: 0.07, ease: "power2.inOut" })
      .to(card, { x: 0, duration: 0.1, ease: "power2.out" });
  }

  /* ------------------------------------------------------------------ */
  /* Mouse avoidance (Stage 1)                                           */
  /* ------------------------------------------------------------------ */

  function startAvoidance() {
    if (isCoarse() || reduceMotion || !hasGsap || !state.open) return;
    quickX = gsap.quickTo(declineBtn, "x", { duration: 0.18, ease: "power2.out" });
    quickY = gsap.quickTo(declineBtn, "y", { duration: 0.18, ease: "power2.out" });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("resize", onResize);
  }

  function stopAvoidance() {
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("resize", onResize);
    if (state.avoidIdleTimer) {
      clearTimeout(state.avoidIdleTimer);
      state.avoidIdleTimer = 0;
    }
    quickX = null;
    quickY = null;
    state.inZone = false;
  }

  function onResize() {
    if (!state.open) return;
    captureRestCenter();
  }

  function onMouseMove(event) {
    if (!state.open || state.stage !== 0 || state.declineDisabled) return;
    if (!state.restCenter || !quickX || !quickY) return;

    const dx = event.clientX - state.restCenter.x;
    const dy = event.clientY - state.restCenter.y;
    const distance = Math.hypot(dx, dy);

    if (distance < AVOID_RADIUS) {
      if (!state.inZone) {
        state.inZone = true;
        state.avoidCount += 1;
        setNote(state.avoidCount === 1 ? "Not so fast." : "Calm now — try again.");
        // Rebuild quickTo after any direct return tween so it never goes stale.
        quickX = gsap.quickTo(declineBtn, "x", { duration: 0.18, ease: "power2.out" });
        quickY = gsap.quickTo(declineBtn, "y", { duration: 0.18, ease: "power2.out" });
      }

      const ratio = (AVOID_RADIUS - distance) / AVOID_RADIUS;
      const magnitudeX = 82 + ratio * 56;
      const magnitudeY = 48 + ratio * 38;
      const directionX = dx < 0 ? 1 : -1; // flee away horizontally
      const directionY = dy < 0 ? -1 : 1; // follow the pointer vertically

      quickX(directionX * magnitudeX);
      quickY(directionY * magnitudeY);

      if (state.avoidIdleTimer) clearTimeout(state.avoidIdleTimer);
      state.avoidIdleTimer = window.setTimeout(function () {
        if (!state.open || state.stage !== 0 || state.declineDisabled || !hasGsap) return;
        // Kill the persistent quickTo tween first, otherwise it keeps the last
        // offset alive and the 0.28s return never moves.
        gsap.killTweensOf(declineBtn);
        gsap.to(declineBtn, {
          x: 0,
          y: 0,
          duration: 0.28,
          ease: "power2.inOut"
        });
        state.inZone = false;
      }, AVOID_IDLE_MS);
      return;
    }

    state.inZone = false;

    if (distance > AVOID_EXIT_RADIUS) {
      if (hasGsap) {
        gsap.to(declineBtn, {
          x: 0,
          y: 0,
          duration: 0.3,
          ease: "power2.out",
          overwrite: "auto"
        });
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Decline state machine                                               */
  /* ------------------------------------------------------------------ */

  function onDeclineClick() {
    if (!state.open || state.declineDisabled) return;

    shakeCard();
    vibrate(28);

    if (isCoarse() && state.stage === 0 && state.mobilePush < MOBILE_PUSHES.length) {
      mobilePush();
      return;
    }

    advanceStage();
  }

  function mobilePush() {
    const index = state.mobilePush;
    const step = MOBILE_PUSHES[index];
    state.mobilePush += 1;
    setNote(step.note);

    if (index < MOBILE_PUSHES.length - 1) {
      moveTo(declineBtn, step.x, step.y, 0.16, "power2.out");
      return;
    }

    // Fourth touch: land on the last diagonal, then return to place.
    // The next tap is the first "drop down" stage, exactly like desktop.
    moveTo(declineBtn, step.x, step.y, 0.16, "power2.out", function () {
      moveTo(declineBtn, 0, 0, 0.24, "power2.inOut");
    });
  }

  function advanceStage() {
    if (state.declineDisabled) return;

    if (state.stage === 0) {
      // Stage 2 — first click drops straight down, no horizontal offset.
      stopAvoidance();
      killTweens(declineBtn);
      if (hasGsap) gsap.set(declineBtn, { x: 0 });
      moveY(declineBtn, downDistance(0.13, 96), 0.15, "power3.out");
      setNote("Down here.");
      state.stage = 1;
      return;
    }

    if (state.stage === 1) {
      // Stage 3 — further down.
      moveY(declineBtn, downDistance(0.23, 168), 0.15, "power3.out");
      setNote("A little lower.");
      state.stage = 2;
      return;
    }

    if (state.stage === 2) {
      // Stage 4 — back to its exact original position.
      moveTo(declineBtn, 0, 0, 0.14, "power3.out");
      setNote("Back in place.");
      state.stage = 3;
      return;
    }

    if (state.stage === 3) {
      // Stage 5 — first real DOM swap.
      swapButtons();
      setNote("Wrong side");
      state.stage = 4;
      return;
    }

    if (state.stage === 4) {
      // 5th click — second real DOM swap, then Stage 6.
      state.declineDisabled = true;
      swapButtons();
      setNote("Not that side either");
      state.stage = 5;
      state.disableTimer = window.setTimeout(finalizeDisable, 620);
    }
  }

  function swapButtons() {
    const beforeAnswer = answerBtn.getBoundingClientRect();
    const beforeDecline = declineBtn.getBoundingClientRect();

    // Reorder the real DOM nodes, not just their visual transforms.
    if (answerBtn.nextElementSibling === declineBtn) {
      actionsEl.insertBefore(declineBtn, answerBtn);
    } else {
      actionsEl.insertBefore(answerBtn, declineBtn);
    }

    if (!hasGsap || reduceMotion) return;

    const afterAnswer = answerBtn.getBoundingClientRect();
    const afterDecline = declineBtn.getBoundingClientRect();

    gsap.set(answerBtn, { x: beforeAnswer.left - afterAnswer.left, y: 0 });
    gsap.set(declineBtn, { x: beforeDecline.left - afterDecline.left, y: 0 });

    gsap.to([answerBtn, declineBtn], {
      x: 0,
      duration: 0.13,
      ease: "power3.out",
      overwrite: "auto",
      onComplete: function () {
        gsap.set([answerBtn, declineBtn], { clearProps: "transform" });
      }
    });
  }

  function finalizeDisable() {
    state.disableTimer = 0;
    if (!state.open) return;

    state.declineDisabled = true;
    declineBtn.disabled = true;
    declineBtn.setAttribute("aria-disabled", "true");
    declineBtn.classList.add("is-disabled");
    vibrate([40, 50, 90]);

    killTweens(declineBtn);
    if (hasGsap && !reduceMotion) {
      gsap.fromTo(
        declineBtn,
        { x: -5 },
        {
          x: 0,
          duration: 0.22,
          ease: "power2.out",
          onComplete: function () {
            gsap.set(declineBtn, { clearProps: "transform" });
          }
        }
      );
    } else {
      clearTransform(declineBtn);
    }

    answerBtn.classList.add("is-glow");
    setNote("Decline limit reached — answer.");
  }

  /* ------------------------------------------------------------------ */
  /* Answer action                                                       */
  /* ------------------------------------------------------------------ */

  function onAnswer() {
    if (!state.open || state.answering) return;
    state.answering = true;

    answerBtn.classList.add("is-connecting");
    if (answerLabel) answerLabel.textContent = "Connecting…";

    if (!WHATSAPP_URL) {
      state.answering = false;
      answerBtn.classList.remove("is-connecting");
      if (answerLabel) answerLabel.textContent = "Answer";
      setNote("WhatsApp number is not configured yet.");
      return;
    }

    setNote("Opening WhatsApp.");
    window.open(WHATSAPP_URL, "_blank", "noopener,noreferrer");

    state.answerTimer = window.setTimeout(function () {
      state.answerTimer = 0;
      state.answering = false;
      if (!state.open) return;
      answerBtn.classList.remove("is-connecting");
      if (answerLabel) answerLabel.textContent = "Answer";
      if (!state.declineDisabled) setNote("");
      else setNote("Decline limit reached — answer.");
    }, 1600);
  }

  /* ------------------------------------------------------------------ */
  /* Game reset                                                          */
  /* ------------------------------------------------------------------ */

  function clearTimers() {
    if (state.disableTimer) { clearTimeout(state.disableTimer); state.disableTimer = 0; }
    if (state.answerTimer) { clearTimeout(state.answerTimer); state.answerTimer = 0; }
    if (state.restTimer) { clearTimeout(state.restTimer); state.restTimer = 0; }
    if (state.avoidIdleTimer) { clearTimeout(state.avoidIdleTimer); state.avoidIdleTimer = 0; }
  }

  function resetGame() {
    stopAvoidance();
    clearTimers();

    state.stage = 0;
    state.answering = false;
    state.declineDisabled = false;
    state.mobilePush = 0;
    state.avoidCount = 0;
    state.inZone = false;
    state.restCenter = null;

    setNote("");
    if (answerLabel) answerLabel.textContent = "Answer";
    answerBtn.disabled = false;
    answerBtn.classList.remove("is-connecting", "is-glow");
    declineBtn.disabled = false;
    declineBtn.removeAttribute("aria-disabled");
    declineBtn.classList.remove("is-disabled");

    // Restore the original order: Answer before Decline.
    if (answerBtn.nextElementSibling !== declineBtn) {
      actionsEl.insertBefore(answerBtn, declineBtn);
    }

    killTweens(answerBtn);
    killTweens(declineBtn);
    clearTransform(answerBtn);
    clearTransform(declineBtn);
  }

  /* ------------------------------------------------------------------ */
  /* Open / close                                                        */
  /* ------------------------------------------------------------------ */

  function openModal() {
    if (state.open) return;
    state.open = true;
    state.lastFocus = document.activeElement;

    resetGame();
    lockScroll();
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    trigger.setAttribute("aria-expanded", "true");

    playEntrance();
    vibrate([90, 70, 90]);

    closeBtn.focus({ preventScroll: true });

    // Wait for the entrance to settle before measuring the resting centre.
    state.restTimer = window.setTimeout(function () {
      state.restTimer = 0;
      if (!state.open) return;
      captureRestCenter();
      startAvoidance();
    }, 720);
  }

  function closeModal() {
    if (!state.open) return;
    state.open = false;

    stopAvoidance();
    clearTimers();
    if (state.entranceTl) { state.entranceTl.kill(); state.entranceTl = null; }
    if (state.cardShake) { state.cardShake.kill(); state.cardShake = null; }

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    trigger.setAttribute("aria-expanded", "false");
    unlockScroll();

    resetGame();

    // Return focus to the widget that opened the call.
    const focusTarget = trigger && trigger.isConnected ? trigger : state.lastFocus;
    if (focusTarget && focusTarget.isConnected && typeof focusTarget.focus === "function") {
      focusTarget.focus({ preventScroll: true });
    } else if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Widget arrival + drag                                               */
  /* ------------------------------------------------------------------ */

  function revealWidget() {
    root.classList.add("is-visible");
    trigger.setAttribute("aria-expanded", "false");
  }

  function scheduleReveal() {
    if (state.revealTimer || root.classList.contains("is-visible")) return;
    state.revealTimer = window.setTimeout(function () {
      state.revealTimer = 0;
      revealWidget();
    }, WIDGET_DELAY);
  }

  function initDrag() {
    function onDragMove(event) {
      if (!state.dragging || event.pointerId !== state.dragPointer) return;

      const dx = event.clientX - state.dragStartX;
      const dy = event.clientY - state.dragStartY;
      state.dragRaw = Math.hypot(dx, dy);
      if (state.dragRaw > 6) state.dragMoved = true;

      let x = dx * DRAG_RESISTANCE;
      let y = dy * DRAG_RESISTANCE;
      const magnitude = Math.hypot(x, y);
      if (magnitude > DRAG_MAX) {
        const k = DRAG_MAX / magnitude;
        x *= k;
        y *= k;
      }

      if (hasGsap) gsap.set(floatEl, { x: x, y: y });
      else floatEl.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    }

    function endDrag(event) {
      if (!state.dragging || event.pointerId !== state.dragPointer) return;
      state.dragging = false;

      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);

      if (trigger.releasePointerCapture) {
        try { trigger.releasePointerCapture(event.pointerId); } catch (e) { /* ignore */ }
      }

      if (state.dragRaw > DRAG_SNAP) {
        if (hasGsap) {
          gsap.to(floatEl, {
            x: 0,
            y: 0,
            duration: reduceMotion ? 0.01 : 1.25,
            ease: "elastic.out(0.85, 0.55)",
            overwrite: "auto"
          });
        } else {
          floatEl.style.transform = "";
        }
      }
    }

    trigger.addEventListener("pointerdown", function (event) {
      if (event.button !== undefined && event.button !== 0) return;
      if (state.open || state.dragging) return;

      state.dragging = true;
      state.dragMoved = false;
      state.dragPointer = event.pointerId;
      state.dragStartX = event.clientX;
      state.dragStartY = event.clientY;
      state.dragRaw = 0;

      if (trigger.setPointerCapture) {
        try { trigger.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
      }

      // Track on window so the drag survives leaving the 66px circle.
      window.addEventListener("pointermove", onDragMove);
      window.addEventListener("pointerup", endDrag);
      window.addEventListener("pointercancel", endDrag);
    });

    // Never let the portrait start a native image drag.
    trigger.addEventListener("dragstart", function (event) {
      event.preventDefault();
    });

    trigger.addEventListener(
      "click",
      function (event) {
        if (state.dragMoved) {
          event.preventDefault();
          event.stopPropagation();
          state.dragMoved = false;
          return;
        }
        if (!root.classList.contains("is-visible")) return;
        openModal();
      },
      true
    );
  }

  /* ------------------------------------------------------------------ */
  /* Keyboard + focus management                                         */
  /* ------------------------------------------------------------------ */

  function initKeyboard() {
    modal.addEventListener("keydown", function (event) {
      if (!state.open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusableIn(modal);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && state.open) closeModal();
    });

    closeBtn.addEventListener("click", closeModal);
    if (overlay) overlay.addEventListener("click", closeModal);
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  function init() {
    if (!WHATSAPP_NUMBER) {
      // Keep the experience usable without inventing a real phone number.
      console.warn("[incoming-call] No WhatsApp number configured on #icModal.");
    }

    resetGame();
    initKeyboard();
    initDrag();
    scheduleReveal();

    answerBtn.addEventListener("click", onAnswer);
    declineBtn.addEventListener("click", onDeclineClick);

    // Localhost-only inspection hook for automated verification.
    if (isLocalhost) window.__incomingCallState = state;

    window.addEventListener("pagehide", function () {
      stopAvoidance();
      clearTimers();
      if (state.revealTimer) { clearTimeout(state.revealTimer); state.revealTimer = 0; }
      if (state.entranceTl) { state.entranceTl.kill(); state.entranceTl = null; }
      if (state.cardShake) { state.cardShake.kill(); state.cardShake = null; }
      if (hasGsap) {
        gsap.killTweensOf(answerBtn);
        gsap.killTweensOf(declineBtn);
        gsap.killTweensOf(card);
        gsap.killTweensOf(floatEl);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
