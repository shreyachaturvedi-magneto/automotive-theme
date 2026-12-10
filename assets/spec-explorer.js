const pad = (n) => String(n).padStart(2, "0");
const abs = Math.abs;

class SpecExplorer {
  constructor(root) {
    this.root = root;
    this.slides = [...root.querySelectorAll(".spec-explorer__slide")];
    this.fulls = [...root.querySelectorAll(".spec-explorer__full-slide")];
    this.n = this.slides.length;
    this.i = -1;
    this.count = root.querySelector("[data-se-count]");
    if (!this.n) return;

    const dotLabel = root.dataset.seDotLabel || "";
    const dots = Array.from(
      { length: this.n },
      (_, s) =>
        `<button type="button" class="spec-explorer__dot" data-se-dot="${s}" aria-label="${dotLabel.replace("{i}", s + 1)}"></button>`
    ).join("");
    root
      .querySelectorAll("[data-se-rail],[data-se-pagination]")
      .forEach((el) => (el.innerHTML = dots));

    this.onKey = this.onKey.bind(this);
    root.onclick = (e) => this.click(e);
    addEventListener("keydown", this.onKey);

    root.querySelectorAll(".spec-explorer__frame").forEach((frame) => {
      let startX, startY, tracking;
      frame.onpointerdown = (e) => {
        if (e.target.closest("button")) return;
        startX = e.clientX;
        startY = e.clientY;
        tracking = true;
      };
      frame.onpointerup = (e) => {
        if (!tracking) return;
        tracking = false;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (abs(dx) > 48 && abs(dx) > 1.5 * abs(dy))
          this.go(this.i + (dx < 0 ? 1 : -1));
      };
      frame.onpointercancel = () => {
        tracking = false;
      };
    });

    this.go(0);
  }

  go(i) {
    this.i = ((i % this.n) + this.n) % this.n;
    this.slides.forEach((el, idx) =>
      el.classList.toggle("is-active", idx === this.i)
    );
    this.fulls.forEach((el, idx) =>
      el.classList.toggle("is-active", idx === this.i)
    );
    if (this.count)
      this.count.textContent = `${pad(this.i + 1)} / ${pad(this.n)}`;
    this.root.querySelectorAll("[data-se-dot]").forEach((dot) => {
      if (+dot.dataset.seDot === this.i) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  click(e) {
    const dot = e.target.closest("[data-se-dot]");
    if (dot) return this.go(+dot.dataset.seDot);
    if (e.target.closest("[data-se-prev]")) return this.go(this.i - 1);
    if (e.target.closest("[data-se-next]")) return this.go(this.i + 1);

    const btn = e.target.closest(".spec-explorer__card-btn");
    if (!btn) return;
    const card = btn.closest(".spec-explorer__card");
    const open = !card.classList.contains("is-open");
    [...card.parentElement.children].forEach((el) => {
      const isOpen = el === card && open;
      el.classList.toggle("is-open", isOpen);
      el.querySelector(".spec-explorer__card-btn").setAttribute(
        "aria-expanded",
        isOpen
      );
    });
  }

  onKey(e) {
    if (
      e.target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
    )
      return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      this.go(this.i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      this.go(this.i + 1);
    }
  }

  destroy() {
    removeEventListener("keydown", this.onKey);
    this.root.onclick = null;
  }
}

function init(root = document) {
  root
    .querySelectorAll("[data-spec-explorer]")
    .forEach((el) => {
      if (!el.specExplorer) el.specExplorer = new SpecExplorer(el);
    });
}

init();
document.addEventListener("shopify:section:load", (e) => {
  if (e.target) init(e.target);
});
document.addEventListener("shopify:section:unload", (e) => {
  e.target
    ?.querySelectorAll("[data-spec-explorer]")
    .forEach((el) => el.specExplorer?.destroy());
});
