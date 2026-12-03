/* ==========================================================================
   INTERACTIVE 2D PHYSICS ENGINE FOR THE SERVICE PILLS ARENA
   Slow, organic floating + soft collisions & drag/throw
   ========================================================================== */

(function () {
  class PillsPhysics {
    constructor(arenaId) {
      this.arena = document.getElementById(arenaId);
      if (!this.arena) return;

      this.pills = Array.from(this.arena.querySelectorAll(".physics-pill"));
      this.bodies = [];
      this.rafId = null;
      this.hasDropped = false;
      this.isFalling = false;
      this.dragged = null;
      this.hovered = null;
      this.dragOffset = { x: 0, y: 0 };
      this.lastPointer = { x: 0, y: 0, time: 0 };
      this.pointerVel = { x: 0, y: 0 };
      this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.startTime = performance.now();

      this.initObserver();
      this.bindEvents();
    }

    initObserver() {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && !this.hasDropped) {
              this.hasDropped = true;
              this.setupBodies();
              this.render();
              this.isFalling = true;
              this.start();
            }
          });
        },
        { threshold: 0.2 }
      );
      observer.observe(this.arena);

      window.addEventListener("scroll", () => {
        if (!this.hasDropped || this.isFalling) return;
        const rect = this.arena.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
          this.isFalling = true;
          this.start();
        }
      }, { passive: true });
    }

    setupBodies() {
      const rect = this.arena.getBoundingClientRect();
      const width = rect.width || 900;
      const height = rect.height || 340;
      const cols = Math.max(2, Math.floor(width / 220));

      this.bodies = this.pills.map((el, idx) => {
        const w = el.offsetWidth || 160;
        const h = el.offsetHeight || 52;
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const startX =
          ((col + 0.5) / cols) * (width - w * 0.35) +
          (Math.random() - 0.5) * 32;
        const clampedX = Math.max(w / 2 + 12, Math.min(width - w / 2 - 12, startX));

        const targetY = this.reducedMotion
          ? height - 42 - row * 68
          : -30 - row * 62 - Math.random() * 28;

        return {
          el,
          w,
          h,
          x: clampedX,
          y: targetY,
          vx: (Math.random() - 0.5) * 0.8,
          vy: this.reducedMotion ? 0 : Math.random() * 0.8,
          angle: (Math.random() - 0.5) * 0.28,
          va: 0,
          phase: idx * 0.85 + Math.random() * 1.4,
          restX: clampedX,
          spin: (Math.random() - 0.5) * 0.012
        };
      });
    }

    recomputeSizes() {
      if (!this.bodies.length) return;
      this.bodies.forEach((b) => {
        b.w = b.el.offsetWidth || b.w;
        b.h = b.el.offsetHeight || b.h;
      });
    }

    bindEvents() {
      this.pills.forEach((el, idx) => {
        el.addEventListener("mouseenter", () => {
          this.hovered = this.bodies[idx] || null;
        });
        el.addEventListener("mouseleave", () => {
          if (this.hovered && this.hovered.el === el) this.hovered = null;
        });

        el.addEventListener("pointerdown", (e) => {
          if (!this.bodies[idx]) return;
          e.preventDefault();
          el.setPointerCapture(e.pointerId);
          el.classList.add("is-dragging");

          const arenaRect = this.arena.getBoundingClientRect();
          const px = e.clientX - arenaRect.left;
          const py = e.clientY - arenaRect.top;

          this.dragged = this.bodies[idx];
          this.dragOffset.x = this.dragged.x - px;
          this.dragOffset.y = this.dragged.y - py;
          this.lastPointer = { x: px, y: py, time: performance.now() };
          this.pointerVel = { x: 0, y: 0 };
        });

        el.addEventListener("pointermove", (e) => {
          if (!this.dragged || this.dragged.el !== el) return;
          const arenaRect = this.arena.getBoundingClientRect();
          const px = e.clientX - arenaRect.left;
          const py = e.clientY - arenaRect.top;
          const now = performance.now();
          const dt = Math.max(10, now - this.lastPointer.time);

          this.pointerVel.x = ((px - this.lastPointer.x) / dt) * 14;
          this.pointerVel.y = ((py - this.lastPointer.y) / dt) * 14;

          this.dragged.x = px + this.dragOffset.x;
          this.dragged.y = py + this.dragOffset.y;
          this.dragged.vx = 0;
          this.dragged.vy = 0;
          this.lastPointer = { x: px, y: py, time: now };
        });

        const release = () => {
          if (!this.dragged || this.dragged.el !== el) return;
          el.classList.remove("is-dragging");
          this.dragged.vx = Math.max(-10, Math.min(10, this.pointerVel.x * 0.7));
          this.dragged.vy = Math.max(-10, Math.min(10, this.pointerVel.y * 0.7));
          this.dragged.va = this.dragged.vx * 0.004;
          this.dragged = null;

          if (Math.abs(this.pointerVel.x) < 1.2 && Math.abs(this.pointerVel.y) < 1.2) {
            const service = el.getAttribute("data-service");
            if (window.showPortfolioToast) {
              window.showPortfolioToast(`${service} — Scroll down or click Book a Call!`);
            }
          }
        };

        el.addEventListener("pointerup", release);
        el.addEventListener("pointercancel", release);
      });

      window.addEventListener("resize", () => {
        this.recomputeSizes();
      });
    }

    start() {
      const step = () => {
        this.update();
        this.render();
        if (!this.isFalling) {
          this.rafId = null;
          return;
        }
        this.rafId = requestAnimationFrame(step);
      };
      this.rafId = requestAnimationFrame(step);
    }

    update() {
      const width = this.arena.clientWidth;
      const height = this.arena.clientHeight;
      const t = (performance.now() - this.startTime) * 0.001;
      const gravity = 0.16; // Slow, weightless editorial settle
      const friction = 0.975;
      const bounce = 0.28;

      if (!this.isFalling) return;

      for (let i = 0; i < this.bodies.length; i++) {
        const b = this.bodies[i];
        if (b === this.dragged || b.landed) continue;

        // Continuous gravity keeps the pills physically alive instead of
        // letting them freeze into a sticker-like row on the floor.
        b.vx += Math.sin(t * 0.65 + b.phase) * 0.014;
        b.vy += gravity + Math.cos(t * 0.55 + b.phase) * 0.01;
        b.va += b.spin;
        b.vx *= friction;
        b.vy *= friction;
        b.va *= 0.92;

        b.x += b.vx;
        b.y += b.vy;
        b.angle += b.va + Math.sin(t * 0.45 + b.phase) * 0.0005;
        b.angle = Math.max(-0.34, Math.min(0.34, b.angle));

        const halfW = b.w / 2;
        const halfH = b.h / 2;

        // Floor
        if (b.y + halfH > height - 8) {
          b.y = height - 8 - halfH;
          if (Math.abs(b.vy) < 1.4) {
            b.vy = 0;
            b.vx = 0;
            b.va = 0;
            b.spin = 0;
            b.landed = true;
          } else {
            b.vy *= 0.18;
          }
        }

        // Ceiling (only once entered)
        if (b.y - halfH < 18 && b.vy < 0) {
          b.y = 18 + halfH;
          b.vy = -b.vy * bounce;
        }

        // Side walls
        if (b.x - halfW < 8) {
          b.x = 8 + halfW;
          b.vx = Math.abs(b.vx) * bounce;
        } else if (b.x + halfW > width - 8) {
          b.x = width - 8 - halfW;
          b.vx = -Math.abs(b.vx) * bounce;
        }
      }

      // Soft pill-to-pill separation
      for (let i = 0; i < this.bodies.length; i++) {
        for (let j = i + 1; j < this.bodies.length; j++) {
          const a = this.bodies[i];
          const b = this.bodies[j];

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minX = (a.w + b.w) * 0.46;
          const minY = (a.h + b.h) * 0.54;

          const nx = dx / minX;
          const ny = dy / minY;
          const distSq = nx * nx + ny * ny;

          if (distSq < 1 && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const overlap = 1 - dist;
            const pushX = (nx / dist) * overlap * minX * 0.24;
            const pushY = (ny / dist) * overlap * minY * 0.3;

            if (a !== this.dragged) {
              a.x -= pushX;
              a.y -= pushY;
              a.vx -= pushX * 0.08;
              a.vy -= pushY * 0.08;
            }
            if (b !== this.dragged) {
              b.x += pushX;
              b.y += pushY;
              b.vx += pushX * 0.08;
              b.vy += pushY * 0.08;
            }
          }
        }
      }

      if (this.bodies.every((body) => body.landed || body === this.dragged)) {
        this.isFalling = false;
        this.rafId = null;
      }
    }

    render() {
      for (let i = 0; i < this.bodies.length; i++) {
        const b = this.bodies[i];
        const tx = b.x - b.w / 2;
        const ty = b.y - b.h / 2;
        b.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${b.angle.toFixed(3)}rad)`;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    new PillsPhysics("pillsArena");
  });
})();
