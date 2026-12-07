const state = {
  catalog: null,
  activeFilter: "All",
  selectedPageAddons: new Set(),
  managerPasscode: sessionStorage.getItem("acv_mgr_pass") || "",
  utm: {},
};

const REEL_SCENES = [
  {
    img: "/static/images/real-wedding-mandap.jpg",
    title: "Royal Marigold & Lotus Mandap",
    sub: "Traditional Muhurtham stage setup at A Convention",
    badge: "1 / 7 • Wedding Mandap",
  },
  {
    img: "/static/images/real-reception-lotus.jpg",
    title: "Jasmine Curtain & Red Lotus Stage",
    sub: "Evening reception & engagement backdrop with brass lamps",
    badge: "2 / 7 • Reception Lotus",
  },
  {
    img: "/static/images/real-birthday-elephant.jpg",
    title: "1st Birthday Fairy-Light Canopy",
    sub: "Custom kids theme backdrop & balloon artistry",
    badge: "3 / 7 • 1st Birthday",
  },
  {
    img: "/static/images/real-naming-haldi.jpg",
    title: "Banana-Leaf & Marigold Ceremony",
    sub: "Sacred Namakaranam & Haldi morning celebration",
    badge: "4 / 7 • Naming & Haldi",
  },
  {
    img: "/static/images/real-engagement-peetam.jpg",
    title: "Lotus-Stem & Jasmine Peetam",
    sub: "Intimate engagement & family blessing stage",
    badge: "5 / 7 • Engagement",
  },
  {
    img: "/static/images/real-birthday-stage.jpg",
    title: "Grand Stage Marquee Celebration",
    sub: "Full convention stage with marquee lights & seating",
    badge: "6 / 7 • Grand Stage",
  },
  {
    img: "/static/images/real-puja-ganesha.jpg",
    title: "Floral Ganesha & Muhurtham Puja",
    sub: "Custom ceremonial decor tailored to your family traditions",
    badge: "7 / 7 • Puja & Custom",
  },
];

function formatINR(num) {
  return "₹" + Number(num || 0).toLocaleString("en-IN");
}

function todayISO(offsetDays = 1) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split("T")[0];
}

function currentMonthISO() {
  return new Date().toISOString().slice(0, 7);
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
}

/* UTM Tracking */
function captureUTM() {
  const params = new URLSearchParams(window.location.search);
  const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
  const found = {};
  keys.forEach((k) => {
    const val = params.get(k);
    if (val) found[k] = val;
  });
  if (Object.keys(found).length > 0) {
    sessionStorage.setItem("acv_utm", JSON.stringify(found));
  }
  try {
    state.utm = JSON.parse(sessionStorage.getItem("acv_utm") || "{}");
  } catch {
    state.utm = {};
  }
}

/* Dark Mode Toggle */
function initTheme() {
  const saved = localStorage.getItem("acv_theme") || "light";
  applyTheme(saved);
  document.getElementById("theme-toggle-btn").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("acv_theme", next);
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.getElementById("theme-icon").textContent = theme === "dark" ? "☀" : "☾";
}

/* Cookie Banner */
function initCookieBanner() {
  const banner = document.getElementById("cookie-banner");
  if (!localStorage.getItem("acv_cookie_ack")) {
    banner.classList.remove("hidden");
  }
  const ack = () => {
    localStorage.setItem("acv_cookie_ack", "1");
    banner.classList.add("hidden");
  };
  document.getElementById("cookie-accept-btn").addEventListener("click", ack);
  document.getElementById("cookie-dismiss-btn").addEventListener("click", ack);
}

/* Scroll Progress & Back to Top */
function initScrollHelpers() {
  const bar = document.getElementById("scroll-progress");
  const navbar = document.getElementById("navbar");
  const topBtn = document.getElementById("back-to-top");

  window.addEventListener("scroll", () => {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, (window.scrollY / docHeight) * 100) : 0;
    bar.style.width = `${pct}%`;
    navbar.classList.toggle("scrolled", window.scrollY > 30);
    topBtn.classList.toggle("hidden", window.scrollY < 320);
  });

  topBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

/* Animated Canvas Video Showreel (Real Photos + Sketchbook Motion) */
function initHeroVideoReel() {
  const canvas = document.getElementById("hero-reel-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const loadedImgs = REEL_SCENES.map((scene) => {
    const img = new Image();
    img.src = scene.img;
    return img;
  });

  let sceneIndex = 0;
  let elapsed = 0;
  let playing = true;
  const sceneDuration = 4200;
  let lastTime = performance.now();

  const sparks = Array.from({ length: 16 }, (_, i) => ({
    x: (i * 53) % canvas.width,
    y: (i * 79) % canvas.height,
    r: 1.5 + (i % 3),
    speed: 0.25 + (i % 4) * 0.12,
  }));

  function updateCaption() {
    const sc = REEL_SCENES[sceneIndex];
    document.getElementById("reel-chapter-pill").textContent = sc.badge;
    document.getElementById("reel-caption-title").textContent = sc.title;
    document.getElementById("reel-caption-sub").textContent = sc.sub;
  }

  function drawCover(img, scale, panX, panY, alpha) {
    if (!img.complete || !img.naturalWidth) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const cw = canvas.width;
    const ch = canvas.height;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = cw / ch;

    let drawW, drawH;
    if (imgRatio > canvasRatio) {
      drawH = ch * scale;
      drawW = drawH * imgRatio;
    } else {
      drawW = cw * scale;
      drawH = drawW / imgRatio;
    }
    const x = (cw - drawW) / 2 + panX;
    const y = (ch - drawH) / 2 + panY;
    ctx.drawImage(img, x, y, drawW, drawH);
    ctx.restore();
  }

  function renderFrame(now) {
    const dt = Math.min(60, now - lastTime);
    lastTime = now;

    if (playing) {
      elapsed += dt;
      if (elapsed >= sceneDuration) {
        elapsed = 0;
        sceneIndex = (sceneIndex + 1) % REEL_SCENES.length;
        updateCaption();
      }
    }

    const t = elapsed / sceneDuration;
    const nextIndex = (sceneIndex + 1) % REEL_SCENES.length;
    const currImg = loadedImgs[sceneIndex];
    const nextImg = loadedImgs[nextIndex];

    ctx.fillStyle = "#1f1b18";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const scale = 1.03 + t * 0.08;
    const panX = Math.sin(t * Math.PI) * 14 * (sceneIndex % 2 === 0 ? 1 : -1);
    const panY = (t - 0.5) * -10;
    drawCover(currImg, scale, panX, panY, 1);

    // Crossfade last 20%
    if (t > 0.8) {
      const fade = (t - 0.8) / 0.2;
      drawCover(nextImg, 1.03, 0, 0, fade);
    }

    // Subtle bottom gradient for captions
    const grad = ctx.createLinearGradient(0, canvas.height * 0.55, 0, canvas.height);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(18,15,12,0.72)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Floating warm marigold bokeh
    ctx.save();
    sparks.forEach((s) => {
      s.y -= s.speed;
      if (s.y < -10) s.y = canvas.height + 10;
      ctx.fillStyle = "rgba(253, 230, 138, 0.42)";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Hand-drawn sketchbook border frame inside canvas
    ctx.save();
    ctx.strokeStyle = "rgba(252, 248, 240, 0.58)";
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 6]);
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
    ctx.restore();

    document.getElementById("reel-progress-fill").style.width = `${((sceneIndex + t) / REEL_SCENES.length) * 100}%`;
    requestAnimationFrame(renderFrame);
  }

  document.getElementById("reel-play-btn").addEventListener("click", (e) => {
    playing = !playing;
    e.currentTarget.textContent = playing ? "❚❚" : "▶";
  });
  document.getElementById("reel-prev-btn").addEventListener("click", () => {
    elapsed = 0;
    sceneIndex = (sceneIndex - 1 + REEL_SCENES.length) % REEL_SCENES.length;
    updateCaption();
  });
  document.getElementById("reel-next-btn").addEventListener("click", () => {
    elapsed = 0;
    sceneIndex = (sceneIndex + 1) % REEL_SCENES.length;
    updateCaption();
  });

  updateCaption();
  requestAnimationFrame(renderFrame);
}

/* Mobile Menu Drawer */
function initMobileMenu() {
  const drawer = document.getElementById("mobile-drawer");
  const openBtn = document.getElementById("mobile-menu-btn");
  const closeDrawer = () => {
    drawer.classList.add("hidden");
    openBtn.setAttribute("aria-expanded", "false");
  };
  openBtn.addEventListener("click", () => {
    drawer.classList.remove("hidden");
    openBtn.setAttribute("aria-expanded", "true");
  });
  document.getElementById("mobile-menu-close").addEventListener("click", closeDrawer);
  document.getElementById("mobile-drawer-backdrop").addEventListener("click", closeDrawer);
  drawer.querySelectorAll(".mobile-nav-link").forEach((a) => a.addEventListener("click", closeDrawer));
  document.getElementById("mobile-book-btn").addEventListener("click", () => {
    closeDrawer();
    openBookingWizard();
  });
  document.getElementById("mobile-lookup-btn").addEventListener("click", () => {
    closeDrawer();
    openLookupModal("track");
  });
  document.getElementById("mobile-manager-btn").addEventListener("click", () => {
    closeDrawer();
    document.getElementById("open-manager-btn").click();
  });
}

/* Modal & Confirmation Modal Helpers */
function openModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add("hidden");
    document.body.style.overflow = "";
  }
}

let confirmCallback = null;
function openConfirmModal(title, message, okLabel, onConfirm) {
  document.getElementById("confirm-modal-title").textContent = title;
  document.getElementById("confirm-modal-body").textContent = message;
  document.getElementById("confirm-ok-btn").textContent = okLabel || "Yes, Proceed";
  confirmCallback = onConfirm;
  openModal("confirm-modal");
}

document.addEventListener("click", (e) => {
  const closeTarget = e.target.closest("[data-close-modal]");
  if (closeTarget) {
    closeModal(closeTarget.getAttribute("data-close-modal"));
  }
  const copyBtn = e.target.closest("[data-copy]");
  if (copyBtn) {
    const txt = copyBtn.getAttribute("data-copy");
    navigator.clipboard?.writeText(txt).then(() => showToast("Copied to clipboard!"));
  }
});

/* Site Search */
function initSiteSearch() {
  const input = document.getElementById("site-search-input");
  const clearBtn = document.getElementById("site-search-clear");
  const resultsBox = document.getElementById("site-search-results");

  const runSearch = () => {
    const q = input.value.trim().toLowerCase();
    clearBtn.classList.toggle("hidden", !q);
    if (!q || !state.catalog) {
      resultsBox.classList.add("hidden");
      return;
    }

    const matches = [];
    state.catalog.packages.forEach((p) => {
      if (`${p.name} ${p.event_type} ${p.subtitle}`.toLowerCase().includes(q)) {
        matches.push({
          label: `${p.name} (${p.event_type})`,
          meta: `From ${formatINR(p.base_price)}`,
          action: () => openBookingWizard({ eventType: p.event_type, packageId: p.id, hallId: p.default_hall_id }),
        });
      }
    });
    state.catalog.halls.forEach((h) => {
      if (`${h.name} ${h.tagline} ${h.amenities.join(" ")}`.toLowerCase().includes(q)) {
        matches.push({
          label: h.name,
          meta: `Up to ${h.max_guests} guests`,
          action: () => openBookingWizard({ hallId: h.id }),
        });
      }
    });
    state.catalog.addons.forEach((a) => {
      if (`${a.name} ${a.description} ${a.category}`.toLowerCase().includes(q)) {
        matches.push({
          label: `Service: ${a.name}`,
          meta: `+${formatINR(a.unit_price)}`,
          action: () => openBookingWizard({ addons: [a.id] }),
        });
      }
    });

    if (!matches.length) {
      resultsBox.innerHTML = `<div style="padding:8px 12px;font-size:13px;color:var(--text-muted);">No exact match for "${q}". Try "wedding", "birthday", "naming", or "lotus".</div>`;
    } else {
      resultsBox.innerHTML = matches
        .slice(0, 5)
        .map(
          (m, i) => `<button type="button" class="search-result-item" data-sr-idx="${i}">
          <strong>${m.label}</strong>
          <span>${m.meta} &rarr;</span>
        </button>`
        )
        .join("");
      resultsBox.querySelectorAll(".search-result-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          resultsBox.classList.add("hidden");
          matches[Number(btn.dataset.srIdx)].action();
        });
      });
    }
    resultsBox.classList.remove("hidden");
  };

  input.addEventListener("input", runSearch);
  clearBtn.addEventListener("click", () => {
    input.value = "";
    runSearch();
  });
}

/* Catalog Loading & Rendering */
async function loadCatalog() {
  const res = await fetch("/api/catalog");
  state.catalog = await res.json();
  renderPackages();
  renderHalls();
  renderPageAddons();
  populateFormOptions();
}

function renderPackages() {
  const grid = document.getElementById("packages-grid");
  const label = document.getElementById("package-filter-label");
  const pkgs = state.catalog.packages.filter(
    (p) => state.activeFilter === "All" || p.event_type === state.activeFilter
  );

  label.textContent =
    state.activeFilter === "All"
      ? "Showing All Celebrations"
      : `Showing ${state.activeFilter} Packages`;

  grid.innerHTML = pkgs
    .map(
      (p) => `
    <article class="package-card" data-pkg-id="${p.id}">
      <img src="${p.image}" alt="${p.name} at A Convention" loading="lazy" />
      <div class="package-card-scrim"></div>
      <span class="package-badge">${p.badge}</span>
      <div class="package-card-body">
        <small>${p.event_type} &bull; ${p.recommended_guests}</small>
        <h3>${p.name}</h3>
        <div class="package-card-footer">
          <span>Starts at <strong>${formatINR(p.base_price)}</strong></span>
          <span>Book &rarr;</span>
        </div>
      </div>
    </article>
  `
    )
    .join("");

  grid.querySelectorAll(".package-card").forEach((card) => {
    card.addEventListener("click", () => {
      const pkg = state.catalog.packages.find((x) => x.id === card.dataset.pkgId);
      if (pkg) {
        openBookingWizard({
          eventType: pkg.event_type,
          packageId: pkg.id,
          hallId: pkg.default_hall_id,
        });
      }
    });
  });
}

function setFilter(category, scrollToPackages = false) {
  state.activeFilter = category;
  document.querySelectorAll(".dock-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === category);
  });
  renderPackages();
  if (scrollToPackages) {
    document.getElementById("packages").scrollIntoView({ behavior: "smooth" });
  }
}

function renderHalls() {
  const grid = document.getElementById("halls-grid");
  grid.innerHTML = state.catalog.halls
    .map(
      (h) => `
    <article class="hall-card sketch-box">
      <div class="hall-media">
        <img src="${h.image}" alt="${h.name}" loading="lazy" />
        <span class="hall-rating">★ ${h.rating} (${h.reviews_count})</span>
      </div>
      <div class="hall-body">
        <h3>${h.name}</h3>
        <p class="hall-tagline">${h.tagline}</p>
        <div class="hall-specs-row">
          <span>${h.min_guests}–${h.max_guests} Guests</span>
          <span>${h.area_sqft.toLocaleString("en-IN")} sq.ft</span>
        </div>
        <ul class="hall-amenities">
          ${h.amenities
            .slice(0, 4)
            .map((a) => `<li>✓ ${a}</li>`)
            .join("")}
        </ul>
        <div class="hall-footer">
          <div class="hall-price">
            <strong>${formatINR(h.half_day_price)}</strong>
            <small>Half-Day &bull; ${formatINR(h.full_day_price)} Full-Day</small>
          </div>
          <button type="button" class="btn-pill-dark book-hall-btn" data-hall-id="${h.id}">
            Book Space
          </button>
        </div>
      </div>
    </article>
  `
    )
    .join("");

  grid.querySelectorAll(".book-hall-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      openBookingWizard({ hallId: btn.dataset.hallId });
    });
  });
}

function renderPageAddons() {
  const list = document.getElementById("addons-list");
  list.innerHTML = state.catalog.addons
    .map(
      (a) => `
    <label class="addon-row ${state.selectedPageAddons.has(a.id) ? "selected" : ""}">
      <div class="addon-left">
        <input type="checkbox" value="${a.id}" ${state.selectedPageAddons.has(a.id) ? "checked" : ""} />
        <div>
          <strong>${a.name}</strong>
          <small>${a.category} &bull; ${a.description}</small>
        </div>
      </div>
      <span class="addon-price">+ ${formatINR(a.unit_price)}</span>
    </label>
  `
    )
    .join("");

  list.querySelectorAll("input[type='checkbox']").forEach((cb) => {
    cb.addEventListener("change", () => {
      if (cb.checked) state.selectedPageAddons.add(cb.value);
      else state.selectedPageAddons.delete(cb.value);
      cb.closest(".addon-row").classList.toggle("selected", cb.checked);
      updateDreamSummary();
    });
  });
  updateDreamSummary();
}

function updateDreamSummary() {
  const count = state.selectedPageAddons.size;
  let total = 0;
  state.selectedPageAddons.forEach((id) => {
    const found = state.catalog.addons.find((a) => a.id === id);
    if (found) total += found.unit_price;
  });
  document.getElementById("selected-addons-count").textContent = `${count} service${count === 1 ? "" : "s"} selected`;
  document.getElementById("selected-addons-total").textContent = formatINR(total);
}

function populateFormOptions() {
  const { packages, halls, addons, catering_tiers } = state.catalog;

  document.getElementById("bk-package").innerHTML =
    `<option value="">Custom / Space Only</option>` +
    packages.map((p) => `<option value="${p.id}">${p.name} (${p.event_type})</option>`).join("");

  const hallOptions = halls
    .map((h) => `<option value="${h.id}">${h.name} (Up to ${h.max_guests} guests)</option>`)
    .join("");
  document.getElementById("bk-hall").innerHTML = hallOptions;
  document.getElementById("calc-hall").innerHTML = hallOptions;
  document.getElementById("mgr-block-hall").innerHTML = hallOptions;
  document.getElementById("cal-hall-filter").innerHTML =
    `<option value="all">All Halls &amp; Lawns</option>` + hallOptions;

  const cateringOptions = Object.entries(catering_tiers)
    .map(
      ([k, v]) =>
        `<option value="${k}">${v.label}${v.per_plate ? ` (${formatINR(v.per_plate)}/plate)` : ""}</option>`
    )
    .join("");
  document.getElementById("bk-catering").innerHTML = cateringOptions;
  document.getElementById("calc-catering").innerHTML = cateringOptions;
  document.getElementById("bk-catering").value = "classic-veg";
  document.getElementById("calc-catering").value = "classic-veg";

  document.getElementById("bk-addons-grid").innerHTML = addons
    .map(
      (a) => `
    <label class="addon-mini-check">
      <input type="checkbox" name="bk-addon" value="${a.id}" />
      <span>${a.name} (+${formatINR(a.unit_price)})</span>
    </label>
  `
    )
    .join("");

  document.getElementById("calc-addons-grid").innerHTML = addons
    .map(
      (a) => `
    <label class="addon-mini-check">
      <input type="checkbox" name="calc-addon" value="${a.id}" />
      <span>${a.name} (+${formatINR(a.unit_price)})</span>
    </label>
  `
    )
    .join("");
}

/* Hero Availability Search */
async function handleHeroSearch(e) {
  e.preventDefault();
  const btn = document.getElementById("hero-check-btn");
  btn.classList.add("btn-loading");
  const eventType = document.getElementById("hero-event-type").value;
  const eventDate = document.getElementById("hero-date").value;
  const guests = parseInt(document.getElementById("hero-guests").value || "200", 10);

  try {
    const res = await fetch(`/api/availability?date=${encodeURIComponent(eventDate)}`);
    const data = await res.json();

    const banner = document.getElementById("availability-banner");
    const title = document.getElementById("avail-banner-title");
    const grid = document.getElementById("avail-banner-grid");

    title.textContent = `${eventType} Availability on ${eventDate} (${guests} Guests)`;
    const matching = data.availability.filter((h) => h.max_guests >= guests || h.id === "full-buyout");
    const listToRender = matching.length ? matching : data.availability;

    grid.innerHTML = listToRender
      .map((h) => {
        const slotChips = Object.entries(h.slots)
          .map(([slotName, info]) => {
            if (info.available) {
              return `<button type="button" class="slot-chip open" data-hall="${h.hall_id}" data-slot="${slotName}">
                <span>${slotName}</span>
                <span>Available • Book &rarr;</span>
              </button>`;
            }
            return `<div class="slot-chip booked">
              <span>${slotName}</span>
              <span>${info.conflict_status === "blocked" ? "Reserved" : "Booked"}</span>
            </div>`;
          })
          .join("");

        return `
        <div class="avail-hall-card">
          <h4>${h.hall_name}</h4>
          <div class="avail-hall-meta">Capacity up to ${h.max_guests} guests &bull; From ${formatINR(h.half_day_price)}</div>
          <div class="avail-slots-row">${slotChips}</div>
        </div>`;
      })
      .join("");

    banner.classList.remove("hidden");
    banner.scrollIntoView({ behavior: "smooth", block: "nearest" });

    grid.querySelectorAll(".slot-chip.open").forEach((chip) => {
      chip.addEventListener("click", () => {
        openBookingWizard({
          eventType,
          hallId: chip.dataset.hall,
          eventDate,
          timeSlot: chip.dataset.slot,
          guestCount: guests,
        });
      });
    });
  } finally {
    btn.classList.remove("btn-loading");
  }
}

/* Booking & Quotation Wizard */
function openBookingWizard(opts = {}) {
  document.getElementById("booking-form").classList.remove("hidden");
  document.getElementById("booking-receipt").classList.add("hidden");
  document.getElementById("bk-error-msg").classList.add("hidden");

  if (opts.eventType) document.getElementById("bk-event-type").value = opts.eventType;
  if (opts.packageId !== undefined) document.getElementById("bk-package").value = opts.packageId;
  if (opts.hallId) document.getElementById("bk-hall").value = opts.hallId;
  if (opts.guestCount) document.getElementById("bk-guests").value = opts.guestCount;
  if (opts.timeSlot) document.getElementById("bk-slot").value = opts.timeSlot;
  if (opts.cateringTier) document.getElementById("bk-catering").value = opts.cateringTier;

  const dateEl = document.getElementById("bk-date");
  dateEl.min = todayISO(0);
  dateEl.value = opts.eventDate || document.getElementById("hero-date").value || todayISO(4);

  const selectedAddons = opts.addons || Array.from(state.selectedPageAddons);
  document.querySelectorAll("input[name='bk-addon']").forEach((cb) => {
    cb.checked = selectedAddons.includes(cb.value);
  });

  openModal("booking-modal");
  refreshWizardEstimateAndSlot();
}

async function refreshWizardEstimateAndSlot() {
  const hallId = document.getElementById("bk-hall").value;
  const eventDate = document.getElementById("bk-date").value;
  const timeSlot = document.getElementById("bk-slot").value;
  const guestCount = parseInt(document.getElementById("bk-guests").value || "200", 10);
  const cateringTier = document.getElementById("bk-catering").value;
  const addons = Array.from(document.querySelectorAll("input[name='bk-addon']:checked")).map((c) => c.value);

  const slotBanner = document.getElementById("bk-slot-status");
  if (eventDate && hallId) {
    const avRes = await fetch(`/api/availability?date=${encodeURIComponent(eventDate)}&hall_id=${encodeURIComponent(hallId)}`);
    const avData = await avRes.json();
    const hallAvail = avData.availability[0];
    const slotInfo = hallAvail?.slots[timeSlot];
    if (slotInfo && slotInfo.available) {
      slotBanner.className = "slot-status-pill ok";
      slotBanner.textContent = `✓ ${hallAvail.hall_name} is AVAILABLE for ${timeSlot} on ${eventDate}`;
    } else {
      slotBanner.className = "slot-status-pill conflict";
      slotBanner.textContent = `✕ Conflict: ${timeSlot} on ${eventDate} is already reserved. Pick another slot or date.`;
    }
  }

  const estRes = await fetch("/api/estimate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hall_id: hallId,
      time_slot: timeSlot,
      guest_count: guestCount,
      catering_tier: cateringTier,
      addons,
    }),
  });
  if (!estRes.ok) return;
  const { breakdown } = await estRes.json();

  const rows = [
    `<div class="summary-row"><span>${breakdown.hall_name} (${timeSlot.split(" ")[0]})</span><strong>${formatINR(breakdown.hall_cost)}</strong></div>`,
  ];
  if (breakdown.catering_cost > 0) {
    rows.push(
      `<div class="summary-row"><span>Catering (${breakdown.guest_count} × ${formatINR(breakdown.per_plate)})</span><strong>${formatINR(breakdown.catering_cost)}</strong></div>`
    );
  } else {
    rows.push(`<div class="summary-row"><span>Catering</span><strong>Venue Only</strong></div>`);
  }
  if (breakdown.addons_cost > 0) {
    rows.push(
      `<div class="summary-row"><span>${breakdown.addons.length} Custom Add-On(s)</span><strong>${formatINR(breakdown.addons_cost)}</strong></div>`
    );
  }
  if (breakdown.taxes_and_service > 0) {
    rows.push(
      `<div class="summary-row"><span>Hospitality &amp; GST (5%)</span><strong>${formatINR(breakdown.taxes_and_service)}</strong></div>`
    );
  }

  document.getElementById("bk-estimate-rows").innerHTML = rows.join("");
  document.getElementById("bk-total-amt").textContent = formatINR(breakdown.estimated_total);
  document.getElementById("bk-advance-amt").textContent = formatINR(breakdown.advance_amount);
}

async function submitBookingForm(e) {
  e.preventDefault();
  const errEl = document.getElementById("bk-error-msg");
  const submitBtn = document.getElementById("bk-submit-btn");
  errEl.classList.add("hidden");
  submitBtn.classList.add("btn-loading");
  submitBtn.textContent = "Reserving Slot...";

  const payload = {
    event_type: document.getElementById("bk-event-type").value,
    package_id: document.getElementById("bk-package").value,
    hall_id: document.getElementById("bk-hall").value,
    guest_count: parseInt(document.getElementById("bk-guests").value, 10),
    event_date: document.getElementById("bk-date").value,
    time_slot: document.getElementById("bk-slot").value,
    catering_tier: document.getElementById("bk-catering").value,
    addons: Array.from(document.querySelectorAll("input[name='bk-addon']:checked")).map((c) => c.value),
    custom_requirements: document.getElementById("bk-notes").value,
    customer_name: document.getElementById("bk-name").value,
    customer_phone: document.getElementById("bk-phone").value,
    customer_email: document.getElementById("bk-email").value,
    utm: state.utm,
  };

  try {
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      errEl.textContent = data.error || "Unable to complete booking.";
      errEl.classList.remove("hidden");
      return;
    }

    const b = data.booking;
    document.getElementById("booking-form").classList.add("hidden");
    document.getElementById("booking-receipt").classList.remove("hidden");
    document.getElementById("rcpt-ref").textContent = b.booking_ref;
    document.getElementById("copy-rcpt-ref-btn").setAttribute("data-copy", b.booking_ref);
    document.getElementById("rcpt-details").innerHTML = `
      <div><strong>Host:</strong> ${b.customer_name} (${b.customer_phone})</div>
      <div><strong>Event:</strong> ${b.event_type} &bull; ${b.guest_count} Guests</div>
      <div><strong>Space:</strong> ${b.hall_name}</div>
      <div><strong>Date &amp; Slot:</strong> ${b.event_date} &bull; ${b.time_slot}</div>
      <div><strong>Estimated Total:</strong> ${formatINR(b.estimated_total)} (25% Advance: ${formatINR(b.advance_amount)})</div>
      <div><strong>Venue:</strong> S/no 182/1, A CONVENTIONS, Phool Bagh Rd, near Ayyappa Swamy Temple, Vizianagaram, Andhra Pradesh 535002</div>
      ${b.custom_requirements ? `<div><strong>Notes:</strong> ${b.custom_requirements}</div>` : ""}
    `;
    showToast(`Booking ${b.booking_ref} reserved!`);
  } finally {
    submitBtn.classList.remove("btn-loading");
    submitBtn.textContent = "Submit Booking Request";
  }
}

/* Tools Modal (Calculator & Calendar) */
function openToolsModal(defaultTab = "calc") {
  openModal("tools-modal");
  switchToolTab(defaultTab);
}

function switchToolTab(tab) {
  document.querySelectorAll(".tool-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.getElementById("tab-calc").classList.toggle("hidden", tab !== "calc");
  document.getElementById("tab-cal").classList.toggle("hidden", tab !== "cal");
  document.getElementById("tools-modal-title").textContent =
    tab === "calc" ? "60-Sec Event Budget Calculator" : "Live Muhurtham & Slot Calendar";
  if (tab === "calc") runCalculator();
  if (tab === "cal") loadMonthCalendar();
}

async function runCalculator() {
  const hallId = document.getElementById("calc-hall").value;
  const slot = document.getElementById("calc-slot").value;
  const guests = parseInt(document.getElementById("calc-guests").value, 10);
  const catering = document.getElementById("calc-catering").value;
  const addons = Array.from(document.querySelectorAll("input[name='calc-addon']:checked")).map((c) => c.value);

  document.getElementById("calc-guests-val").textContent = guests;

  const res = await fetch("/api/estimate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hall_id: hallId, time_slot: slot, guest_count: guests, catering_tier: catering, addons }),
  });
  const { breakdown } = await res.json();
  document.getElementById("calc-total-display").textContent = formatINR(breakdown.estimated_total);
  document.getElementById("calc-breakdown-line").textContent =
    `Hall ${formatINR(breakdown.hall_cost)} + Catering ${formatINR(breakdown.catering_cost)} + Add-ons ${formatINR(breakdown.addons_cost)}`;
}

async function loadMonthCalendar() {
  const monthInput = document.getElementById("cal-month-input");
  if (!monthInput.value) monthInput.value = currentMonthISO();
  const month = monthInput.value;
  const hallFilter = document.getElementById("cal-hall-filter").value;

  const res = await fetch(`/api/availability?month=${encodeURIComponent(month)}`);
  const { slots } = await res.json();

  const [yr, mo] = month.split("-").map(Number);
  const firstDay = new Date(yr, mo - 1, 1).getDay();
  const daysInMonth = new Date(yr, mo, 0).getDate();

  const grid = document.getElementById("cal-grid");
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    .map((w) => `<div class="cal-weekday">${w}</div>`)
    .join("");

  let cells = "";
  for (let i = 0; i < firstDay; i++) cells += `<div class="cal-day empty"></div>`;

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${month}-${String(d).padStart(2, "0")}`;
    const dayBookings = slots.filter(
      (s) => s.event_date === iso && (hallFilter === "all" || s.hall_id === hallFilter || s.hall_id === "full-buyout")
    );
    let cls = "free";
    if (dayBookings.some((b) => b.time_slot.includes("Full Day") && (hallFilter !== "all" || b.hall_id === "full-buyout"))) {
      cls = "busy";
    } else if (dayBookings.length > 0) {
      cls = "partial";
    }
    cells += `<button type="button" class="cal-day ${cls}" data-cal-date="${iso}">${d}</button>`;
  }

  grid.innerHTML = weekdays + cells;
  grid.querySelectorAll(".cal-day[data-cal-date]").forEach((btn) => {
    btn.addEventListener("click", () => showCalendarDayDetail(btn.dataset.calDate));
  });
}

async function showCalendarDayDetail(isoDate) {
  const detail = document.getElementById("cal-day-detail");
  detail.textContent = `Checking live slots for ${isoDate}...`;
  const res = await fetch(`/api/availability?date=${encodeURIComponent(isoDate)}`);
  const data = await res.json();

  detail.innerHTML =
    `<strong>Slots on ${isoDate}:</strong><br/>` +
    data.availability
      .map((h) => {
        const openSlots = Object.entries(h.slots)
          .filter(([, v]) => v.available)
          .map(([k]) => k.split(" ")[0]);
        const badge = openSlots.length ? `Open: ${openSlots.join(", ")}` : "Fully Booked";
        return `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--border);">
          <span>${h.hall_name}</span>
          <strong>${badge}</strong>
        </div>`;
      })
      .join("") +
    `<div style="margin-top:10px;"><button type="button" class="btn-pill-dark" id="cal-book-date-btn">Book ${isoDate} &rarr;</button></div>`;

  document.getElementById("cal-book-date-btn").addEventListener("click", () => {
    closeModal("tools-modal");
    openBookingWizard({ eventDate: isoDate });
  });
}

/* Lookup & Inquiries */
function openLookupModal(tab = "track") {
  openModal("lookup-modal");
  switchLookupTab(tab);
}

function switchLookupTab(tab) {
  document.querySelectorAll(".lookup-tab").forEach((b) => b.classList.toggle("active", b.dataset.ltab === tab));
  document.getElementById("ltab-track").classList.toggle("hidden", tab !== "track");
  document.getElementById("ltab-inquiry").classList.toggle("hidden", tab !== "inquiry");
  document.getElementById("lookup-modal-title").textContent =
    tab === "track" ? "Track My Booking" : "Request Venue Visit or Callback";
}

async function submitLookup(e) {
  e.preventDefault();
  const ref = document.getElementById("lk-ref").value.trim();
  const phone = document.getElementById("lk-phone").value.trim();
  const box = document.getElementById("lk-result");
  box.classList.remove("hidden");

  const res = await fetch(`/api/bookings/lookup?ref=${encodeURIComponent(ref)}&phone=${encodeURIComponent(phone)}`);
  const data = await res.json();
  if (!res.ok) {
    box.innerHTML = `<div class="form-error">${data.error}</div>`;
    return;
  }

  const b = data.booking;
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <strong>${b.booking_ref}</strong>
      <span class="status-badge ${b.status}">${b.status}</span>
    </div>
    <div><strong>Event:</strong> ${b.event_type} (${b.guest_count} guests)</div>
    <div><strong>Space:</strong> ${b.hall_name || b.hall_id}</div>
    <div><strong>Date &amp; Slot:</strong> ${b.event_date} &bull; ${b.time_slot}</div>
    <div><strong>Estimated Total:</strong> ${formatINR(b.estimated_total)}</div>
    <div style="display:flex;gap:8px;margin-top:10px;">
      <button type="button" class="copy-inline-btn" data-copy="${b.booking_ref}">Copy Ref</button>
      ${
        b.status !== "cancelled"
          ? `<button type="button" class="btn-outline-sm" id="cancel-found-booking">Cancel Request</button>`
          : ""
      }
    </div>
  `;

  const cancelBtn = document.getElementById("cancel-found-booking");
  if (cancelBtn) {
    cancelBtn.addEventListener("click", () => {
      openConfirmModal(
        "Cancel Booking Request?",
        `Are you sure you want to cancel booking ${b.booking_ref} for ${b.event_date}?`,
        "Yes, Cancel Booking",
        async () => {
          await fetch("/api/bookings/cancel", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ booking_ref: b.booking_ref, customer_phone: b.customer_phone }),
          });
          showToast(`Booking ${b.booking_ref} cancelled.`);
          submitLookup(e);
        }
      );
    });
  }
}

async function submitInquiry(e) {
  e.preventDefault();
  const fb = document.getElementById("inq-feedback");
  const err = document.getElementById("inq-error");
  fb.classList.add("hidden");
  err.classList.add("hidden");

  const payload = {
    name: document.getElementById("inq-name").value,
    phone: document.getElementById("inq-phone").value,
    event_type: document.getElementById("inq-event").value,
    guest_count: parseInt(document.getElementById("inq-guests").value || "0", 10),
    preferred_date: document.getElementById("inq-date").value,
    message: document.getElementById("inq-message").value,
    utm: state.utm,
  };
  const res = await fetch("/api/inquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    err.textContent = data.error || "Unable to submit request.";
    err.classList.remove("hidden");
    return;
  }
  fb.textContent = data.message;
  fb.classList.remove("hidden");
  showToast("Callback request received!");
  e.target.reset();
}

/* Manager Portal */
async function loadManagerDashboard() {
  const errEl = document.getElementById("mgr-login-error");
  errEl.classList.add("hidden");

  const res = await fetch("/api/admin/overview", {
    headers: { "X-Manager-Passcode": state.managerPasscode },
  });
  if (!res.ok) {
    sessionStorage.removeItem("acv_mgr_pass");
    state.managerPasscode = "";
    document.getElementById("manager-login-view").classList.remove("hidden");
    document.getElementById("manager-dashboard-view").classList.add("hidden");
    errEl.textContent = "Invalid passcode. Try AConvention@2026 (or click Use Demo Passcode).";
    errEl.classList.remove("hidden");
    return;
  }

  const data = await res.json();
  sessionStorage.setItem("acv_mgr_pass", state.managerPasscode);
  document.getElementById("manager-login-view").classList.add("hidden");
  document.getElementById("manager-dashboard-view").classList.remove("hidden");

  document.getElementById("mgr-kpis").innerHTML = `
    <div class="mgr-kpi"><span>Total Bookings</span><strong>${data.stats.total_bookings}</strong></div>
    <div class="mgr-kpi"><span>Confirmed Events</span><strong>${data.stats.confirmed_count}</strong></div>
    <div class="mgr-kpi"><span>Pending Approvals</span><strong>${data.stats.pending_count}</strong></div>
    <div class="mgr-kpi"><span>Confirmed Value</span><strong>${formatINR(data.stats.confirmed_revenue)}</strong></div>
  `;

  document.getElementById("mgr-bookings-tbody").innerHTML = data.bookings
    .map(
      (b) => `
    <tr>
      <td><strong>${b.booking_ref}</strong></td>
      <td>${b.event_type}<br/><small>${b.customer_name} &bull; ${b.customer_phone}</small></td>
      <td>${b.hall_name || b.hall_id}<br/><small>${b.event_date} (${b.time_slot.split(" ")[0]})</small></td>
      <td>${b.guest_count}</td>
      <td>${formatINR(b.estimated_total)}</td>
      <td><span class="status-badge ${b.status}">${b.status}</span></td>
      <td>
        ${b.status !== "confirmed" && b.status !== "blocked" ? `<button class="mgr-action-btn confirm" data-mgr-act="confirmed" data-ref="${b.booking_ref}">Confirm</button>` : ""}
        ${b.status !== "cancelled" ? `<button class="mgr-action-btn cancel" data-mgr-act="cancelled" data-ref="${b.booking_ref}">Cancel</button>` : ""}
      </td>
    </tr>
  `
    )
    .join("");

  document.querySelectorAll("[data-mgr-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ref = btn.dataset.ref;
      const act = btn.dataset.mgrAct;
      openConfirmModal(
        `Mark ${ref} as ${act}?`,
        `This updates booking ${ref} to ${act}.`,
        `Yes, Mark ${act}`,
        async () => {
          await fetch("/api/admin/booking-status", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Manager-Passcode": state.managerPasscode,
            },
            body: JSON.stringify({ booking_ref: ref, status: act }),
          });
          showToast(`${ref} updated to ${act}.`);
          loadManagerDashboard();
        }
      );
    });
  });

  document.getElementById("mgr-inquiries-list").innerHTML = data.inquiries.length
    ? data.inquiries
        .map(
          (i) => `<div class="mgr-inquiry-item">
          <strong>${i.name}</strong> (${i.phone}) &bull; ${i.event_type} ${i.preferred_date ? `on ${i.preferred_date}` : ""}
          ${i.message ? `<div>${i.message}</div>` : ""}
        </div>`
        )
        .join("")
    : `<div class="mgr-inquiry-item">No callback inquiries yet.</div>`;
}

/* Wire Up */
document.addEventListener("DOMContentLoaded", async () => {
  captureUTM();
  initTheme();
  initCookieBanner();
  initScrollHelpers();
  initMobileMenu();
  initHeroVideoReel();
  initSiteSearch();

  document.getElementById("copyright-year").textContent = String(new Date().getFullYear());
  const heroDate = document.getElementById("hero-date");
  heroDate.min = todayISO(0);
  heroDate.value = todayISO(4);

  await loadCatalog();

  // Confirmation modal OK handler
  document.getElementById("confirm-ok-btn").addEventListener("click", async () => {
    closeModal("confirm-modal");
    if (typeof confirmCallback === "function") {
      const fn = confirmCallback;
      confirmCallback = null;
      await fn();
    }
  });

  // Floating contact button
  const floatBtn = document.getElementById("floating-contact-btn");
  const floatMenu = document.getElementById("floating-contact-menu");
  floatBtn.addEventListener("click", () => {
    const open = floatMenu.classList.toggle("hidden") === false;
    floatBtn.setAttribute("aria-expanded", String(open));
  });
  document.getElementById("float-callback-btn").addEventListener("click", () => {
    floatMenu.classList.add("hidden");
    openLookupModal("inquiry");
  });

  // Filters
  document.querySelectorAll(".dock-item").forEach((btn) => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter, true));
  });
  document.querySelectorAll("[data-footer-filter]").forEach((link) => {
    link.addEventListener("click", () => setFilter(link.dataset.footerFilter, true));
  });
  document.getElementById("reset-filter-btn").addEventListener("click", () => setFilter("All", false));

  document.querySelectorAll(".quote-card").forEach((card) => {
    card.addEventListener("click", () => {
      openBookingWizard({
        eventType: card.dataset.eventType,
        packageId: card.dataset.pkg,
      });
    });
  });

  document.getElementById("hero-search-form").addEventListener("submit", handleHeroSearch);
  document.getElementById("close-avail-banner").addEventListener("click", () => {
    document.getElementById("availability-banner").classList.add("hidden");
  });

  document.querySelectorAll(".quick-tag").forEach((tag) => {
    tag.addEventListener("click", () => {
      const act = tag.dataset.action;
      if (act === "calendar") openToolsModal("cal");
      if (act === "calculator") openToolsModal("calc");
      if (act === "custom-quote") openBookingWizard({ eventType: "Custom Event", packageId: "custom-celebration" });
    });
  });

  document.getElementById("open-booking-nav").addEventListener("click", () => openBookingWizard());
  document.getElementById("open-custom-wizard-btn").addEventListener("click", () =>
    openBookingWizard({ eventType: "Custom Event", packageId: "custom-celebration" })
  );
  document.getElementById("proceed-with-addons-btn").addEventListener("click", () =>
    openBookingWizard({ addons: Array.from(state.selectedPageAddons) })
  );
  document.getElementById("banner-get-quote-btn").addEventListener("click", () => openBookingWizard());

  document.getElementById("bento-open-calc").addEventListener("click", () => openToolsModal("calc"));
  document.getElementById("bento-open-cal").addEventListener("click", () => openToolsModal("cal"));
  document.getElementById("open-cal-from-halls").addEventListener("click", () => openToolsModal("cal"));
  document.getElementById("bento-open-seasonal").addEventListener("click", () =>
    openBookingWizard({ eventType: "Naming Ceremony", packageId: "naming-ceremony" })
  );
  document.getElementById("bento-open-inquiry").addEventListener("click", () => openLookupModal("inquiry"));
  document.getElementById("location-site-visit-btn").addEventListener("click", () => openLookupModal("inquiry"));
  document.getElementById("footer-calc-btn").addEventListener("click", () => openToolsModal("calc"));
  document.getElementById("footer-cal-btn").addEventListener("click", () => openToolsModal("cal"));
  document.getElementById("footer-lookup-btn").addEventListener("click", () => openLookupModal("track"));
  document.getElementById("footer-inquiry-btn").addEventListener("click", () => openLookupModal("inquiry"));

  ["bk-hall", "bk-date", "bk-slot", "bk-guests", "bk-catering"].forEach((id) => {
    document.getElementById(id).addEventListener("change", refreshWizardEstimateAndSlot);
  });
  document.getElementById("bk-package").addEventListener("change", (e) => {
    const pkg = state.catalog.packages.find((p) => p.id === e.target.value);
    if (pkg) {
      document.getElementById("bk-event-type").value = pkg.event_type;
      document.getElementById("bk-hall").value = pkg.default_hall_id;
    }
    refreshWizardEstimateAndSlot();
  });
  document.getElementById("bk-addons-grid").addEventListener("change", refreshWizardEstimateAndSlot);
  document.getElementById("booking-form").addEventListener("submit", submitBookingForm);

  document.querySelectorAll(".tool-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchToolTab(btn.dataset.tab));
  });
  ["calc-hall", "calc-slot", "calc-guests", "calc-catering", "calc-addons-grid"].forEach((id) => {
    document.getElementById(id).addEventListener("input", runCalculator);
    document.getElementById(id).addEventListener("change", runCalculator);
  });
  document.getElementById("calc-lock-quote-btn").addEventListener("click", () => {
    const addons = Array.from(document.querySelectorAll("input[name='calc-addon']:checked")).map((c) => c.value);
    const hallId = document.getElementById("calc-hall").value;
    const timeSlot = document.getElementById("calc-slot").value;
    const guestCount = parseInt(document.getElementById("calc-guests").value, 10);
    const cateringTier = document.getElementById("calc-catering").value;
    closeModal("tools-modal");
    openBookingWizard({ hallId, timeSlot, guestCount, cateringTier, addons });
  });

  document.getElementById("cal-month-input").addEventListener("change", loadMonthCalendar);
  document.getElementById("cal-hall-filter").addEventListener("change", loadMonthCalendar);

  document.getElementById("open-lookup-btn").addEventListener("click", () => openLookupModal("track"));
  document.querySelectorAll(".lookup-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchLookupTab(btn.dataset.ltab));
  });
  document.getElementById("lookup-form").addEventListener("submit", submitLookup);
  document.getElementById("inquiry-form").addEventListener("submit", submitInquiry);

  // Password visibility toggle
  document.getElementById("toggle-mgr-pass").addEventListener("click", (e) => {
    const inp = document.getElementById("mgr-passcode");
    const isPass = inp.type === "password";
    inp.type = isPass ? "text" : "password";
    e.currentTarget.textContent = isPass ? "Hide" : "Show";
  });

  const openManager = () => {
    openModal("manager-modal");
    document.getElementById("mgr-block-date").value = todayISO(6);
    if (state.managerPasscode) loadManagerDashboard();
  };
  document.getElementById("open-manager-btn").addEventListener("click", openManager);
  document.getElementById("footer-manager-btn").addEventListener("click", openManager);
  document.getElementById("mgr-demo-fill").addEventListener("click", () => {
    document.getElementById("mgr-passcode").value = "AConvention@2026";
  });
  document.getElementById("manager-login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    state.managerPasscode = document.getElementById("mgr-passcode").value;
    loadManagerDashboard();
  });
  document.getElementById("mgr-block-btn").addEventListener("click", async () => {
    const fb = document.getElementById("mgr-feedback");
    const err = document.getElementById("mgr-error");
    fb.classList.add("hidden");
    err.classList.add("hidden");
    const res = await fetch("/api/admin/block-date", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Manager-Passcode": state.managerPasscode,
      },
      body: JSON.stringify({
        hall_id: document.getElementById("mgr-block-hall").value,
        event_date: document.getElementById("mgr-block-date").value,
        time_slot: document.getElementById("mgr-block-slot").value,
        note: document.getElementById("mgr-block-note").value || "Offline Reservation",
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      err.textContent = d.error;
      err.classList.remove("hidden");
    } else {
      fb.textContent = d.message;
      fb.classList.remove("hidden");
      loadManagerDashboard();
    }
  });
});
