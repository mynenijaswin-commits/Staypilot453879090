/* =========================================================================
   StayPilot Enhancement Layer — Non-destructive Motion & Paid Tier Value UI
   Safely augments the existing compiled React bundle without rebuilding it.
   ========================================================================= */
(function () {
  'use strict';

  // ---------- Saved Display Mode (Auto / Mobile / Computer) ----------
  const VIEW_MODE_KEY = 'staypilot_view_mode_v1';
  const VALID_MODES = ['auto', 'mobile', 'computer'];

  function readViewMode() {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY);
      if (saved && VALID_MODES.includes(saved)) return saved;
    } catch {}
    return 'auto';
  }

  function applyViewModeAttr(mode) {
    const html = document.documentElement;
    if (mode === 'mobile' || mode === 'computer') {
      html.setAttribute('data-sp-layout', mode);
    } else {
      html.removeAttribute('data-sp-layout');
    }
  }

  applyViewModeAttr(readViewMode());

  // ---------- Handle Email Confirmation / Recovery Callback ----------
  let pendingToast = null;
  (function handleAuthCallback() {
    try {
      const rawHash = window.location.hash || '';
      if (rawHash.includes('access_token=') || rawHash.includes('error_description=')) {
        const queryPart = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
        const params = new URLSearchParams(queryPart);
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        const type = params.get('type') || '';
        const errDesc = params.get('error_description');

        if (accessToken) {
          localStorage.setItem('staypilot_token', accessToken);
          if (refreshToken) {
            localStorage.setItem('staypilot_refresh_token', refreshToken);
          }
          const nextHash = type === 'recovery' ? '#/reset-password' : '#/dashboard';
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search + nextHash
          );
          pendingToast =
            type === 'recovery'
              ? 'Verification complete. You can now set a new password.'
              : 'Email confirmed! Welcome to StayPilot.';
        } else if (errDesc) {
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search + '#/login'
          );
          pendingToast = errDesc;
        }
      }
    } catch {}
  })();

  function showPendingToast() {
    if (!pendingToast) return;
    const msg = pendingToast;
    pendingToast = null;
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    toast.style.cssText =
      'position:fixed;bottom:82px;right:20px;z-index:10001;padding:12px 18px;border-radius:10px;background:#0b192c;color:#ffffff;border:1px solid rgba(45,212,191,0.55);font-size:13px;font-weight:600;box-shadow:0 16px 36px -12px rgba(0,0,0,0.45);transition:opacity 300ms ease,transform 300ms ease;';
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 320);
    }, 5000);
  }

  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Global Progress Bars ----------
  let scrollBar = null;
  let routeBar = null;

  function ensureBars() {
    if (!scrollBar) {
      scrollBar = document.createElement('div');
      scrollBar.id = 'sp-scroll-bar';
      document.body.appendChild(scrollBar);
    }
    if (!routeBar) {
      routeBar = document.createElement('div');
      routeBar.id = 'sp-route-progress';
      document.body.appendChild(routeBar);
    }
  }

  function updateScrollBar() {
    if (!scrollBar) return;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / max));
    scrollBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  function pulseRouteBar() {
    if (!routeBar || prefersReducedMotion) return;
    routeBar.classList.remove('is-active');
    void routeBar.offsetWidth;
    routeBar.classList.add('is-active');
  }

  // ---------- Scroll Reveal Observer ----------
  const revealed = new WeakSet();
  let revealObserver = null;

  function getRevealObserver() {
    if (revealObserver) return revealObserver;
    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion) {
      return null;
    }
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );
    return revealObserver;
  }

  function markReveal(el, delayMs) {
    if (!el || revealed.has(el)) return;
    revealed.add(el);
    el.classList.add('sp-reveal');
    if (delayMs > 0) {
      el.style.setProperty('--sp-delay', `${Math.min(delayMs, 420)}ms`);
    }
    const obs = getRevealObserver();
    if (!obs) {
      el.classList.add('is-visible');
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      requestAnimationFrame(() => el.classList.add('is-visible'));
    } else {
      obs.observe(el);
    }
    // Safety fallback so nothing can ever remain hidden
    setTimeout(() => el.classList.add('is-visible'), 900);
  }

  // ---------- Card Hover Enhancement (cursor tracking removed) ----------
  const spotlightBound = new WeakSet();
  function bindSpotlight(el) {
    if (!el || spotlightBound.has(el)) return;
    spotlightBound.add(el);
    el.classList.add('sp-spotlight');
  }

  // ---------- Button Shine Sweep ----------
  function enhanceButtons(root) {
    const btns = root.querySelectorAll('a, button');
    for (const btn of btns) {
      if (btn.dataset.spShine) continue;
      const cls = btn.className || '';
      if (
        typeof cls === 'string' &&
        (cls.includes('bg-teal-600') ||
          cls.includes('bg-teal-500') ||
          cls.includes('bg-[#0b192c]'))
      ) {
        btn.classList.add('sp-btn-shine');
        btn.dataset.spShine = '1';
      }
    }
  }

  // ---------- Hero Ambient Overlay ----------
  let lastHeroNode = null;
  function enhanceHero() {
    const hero = document.querySelector('#root section.relative.overflow-hidden');
    if (!hero || hero.dataset.spHero) return;
    hero.dataset.spHero = '1';
    hero.classList.add('sp-hero-enhanced');
    lastHeroNode = hero;

    const grid = document.createElement('div');
    grid.className = 'sp-hero-grid-overlay';
    grid.dataset.spInjected = '1';

    const orb1 = document.createElement('div');
    orb1.className = 'sp-hero-orb sp-hero-orb--one';
    orb1.dataset.spInjected = '1';

    const orb2 = document.createElement('div');
    orb2.className = 'sp-hero-orb sp-hero-orb--two';
    orb2.dataset.spInjected = '1';

    hero.insertBefore(orb2, hero.firstChild);
    hero.insertBefore(orb1, hero.firstChild);
    hero.insertBefore(grid, hero.firstChild);
    if (!prefersReducedMotion && typeof mountHeroNeuralCanvas === 'function') {
      mountHeroNeuralCanvas(hero);
    }
  }

  function updateHeroParallax() {
    if (!lastHeroNode || !document.contains(lastHeroNode) || prefersReducedMotion) {
      return;
    }
    const y = window.scrollY;
    if (y > 900) return;
    const orb1 = lastHeroNode.querySelector('.sp-hero-orb--one');
    const orb2 = lastHeroNode.querySelector('.sp-hero-orb--two');
    if (orb1) orb1.style.transform = `translate3d(0, ${(y * 0.16).toFixed(1)}px, 0)`;
    if (orb2) orb2.style.transform = `translate3d(0, ${(-y * 0.1).toFixed(1)}px, 0)`;
  }

  // ---------- Paid Tier Highlight Copy ----------
  const HIGHLIGHT_RE =
    /(\b500 monthly AI|\b5,000 monthly AI|0%-?commission|2[×x] capacity|unlimited rooms|two-way ota|99\.95%|15-min|4-hr|4-hour|sso|white-label|rate-parity|night audit|smart-lock)/i;

  function addRibbon(card, type, text) {
    if (card.querySelector('.sp-tier-ribbon')) return;
    const ribbon = document.createElement('div');
    ribbon.className = `sp-tier-ribbon sp-tier-ribbon--${type}`;
    ribbon.dataset.spInjected = '1';
    ribbon.textContent = text;
    card.appendChild(ribbon);
  }

  function classifyPricingCard(card) {
    const text = (card.textContent || '').trim();
    if (!text) return null;
    if (/\bEnterprise\b/.test(text) && /\$101|₹8,499|₹6,799|\$81/.test(text)) {
      return 'enterprise';
    }
    if (/\bProfessional\b/.test(text) && /\$19|₹999|₹799|\$15/.test(text)) {
      return 'professional';
    }
    if (/\bStarter\b/.test(text) && /\bFree\b/.test(text)) {
      return 'starter';
    }
    return null;
  }

  // ---------- Interactive ROI & Comparison Drawer ----------
  const COMPARE_ROWS = [
    ['Properties & Staff', '1 prop / 4 staff', '10 props / 100 staff (2×)', 'Unlimited', 'Unlimited + group P&L', 'Unlimited + multi-entity'],
    ['Rooms & Beds', 'Up to 10 rooms', 'Unlimited (0 fees)', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['Monthly AI Credits', '—', '500 credits / mo', '5,000 credits / mo', '25,000 credits / mo', '100,000 credits / mo'],
    ['AI Copilot Engine', 'Locked', 'Fast (3 core tools)', 'Deep (6 tools + reports)', 'Deep Priority + Cohorts', 'Boardroom Governance'],
    ['Executive Statistics', 'Basic summary', 'Core ADR/RevPAR/Mix', '+ GOPPAR, Ops & Bench', '+ 30/60/90d Forecast', '+ Health Index & Anomalies'],
    ['OTA Channel Sync', 'Manual only', 'Two-way (5 major OTAs)', 'Two-way + rate parity', 'Auto parity auditor', 'Custom global channels'],
    ['Direct Booking Engine', 'Basic page', '0% commission + upsells', 'White-label & domain', 'Multi-brand engine', 'Native white-label app'],
    ['Reports & Exports', 'Basic view', 'Executive CSV/PDF', 'Night audit & CSV', 'Group P&L + cohorts', 'Boardroom .md + .csv packs'],
    ['API & Integrations', '—', 'Webhooks ready', 'Full REST API & PMS', 'ERP sync + cluster', 'Private isolated tenant'],
    ['Security & Compliance', 'Standard', 'Role controls', 'SSO/SAML 2.0 & SOC-2', 'Multi-region RBAC', 'SOC-2 packs + residency'],
    ['Support SLA', 'Community', '4-hr email & live chat', '24/7 (15-min SLA)', 'Dedicated mgr (10-min)', 'War-room (5-min 24/7)'],
  ];

  function buildRoiDrawer(isBilling) {
    const shell = document.createElement('div');
    shell.className = `sp-roi-shell${isBilling ? ' sp-roi-shell--billing' : ''}`;
    shell.dataset.spInjected = '1';
    shell.dataset.spRoi = isBilling ? 'billing' : 'landing';

    const rowsHtml = COMPARE_ROWS.map(
      ([label, free, pro, ent, scale, sov]) =>
        `<tr>
          <td><strong>${label}</strong></td>
          <td>${free}</td>
          <td class="is-pro-col">${pro}</td>
          <td class="is-ent-col">${ent}</td>
          <td class="is-pro-col">${scale}</td>
          <td class="is-ent-col">${sov}</td>
        </tr>`
    ).join('');

    shell.innerHTML = `
      <div class="sp-roi-bar">
        <div class="sp-roi-meta">
          <span class="sp-roi-dot" aria-hidden="true"></span>
          <div>
            <div class="sp-roi-title">5 plans from Free up to Global Sovereign ($1,999/mo) with scaling AI &amp; Executive Statistics</div>
            <div class="sp-roi-sub">Compare Professional, Enterprise, Chain Scale &amp; Global Sovereign capabilities side-by-side.</div>
          </div>
        </div>
        <button type="button" class="sp-roi-toggle" aria-expanded="false">
          <span>ROI Estimator &amp; Full Comparison</span>
          <span class="sp-roi-toggle-arrow" aria-hidden="true">▾</span>
        </button>
      </div>
      <div class="sp-roi-panel" aria-hidden="true">
        <div class="sp-roi-panel-inner">
          <div class="sp-roi-content">
            <div class="sp-roi-calc">
              <div>
                <div class="sp-roi-label">
                  <span>Your room / unit count</span>
                  <strong data-sp-rooms-val>16 rooms</strong>
                </div>
                <input class="sp-roi-slider" data-sp-rooms type="range" min="5" max="100" step="1" value="16" />
              </div>
              <div>
                <div class="sp-roi-label">
                  <span>Avg. nightly rate (USD)</span>
                  <strong data-sp-rate-val>$85 / night</strong>
                </div>
                <input class="sp-roi-slider" data-sp-rate type="range" min="35" max="350" step="5" value="85" />
              </div>
              <div class="sp-roi-result">
                <div class="sp-roi-result-kicker">Est. Monthly Uplift</div>
                <div class="sp-roi-result-num" data-sp-uplift>+$2,140/mo</div>
                <div class="sp-roi-result-note" data-sp-roi-note>~112× Professional plan ($19/mo)</div>
              </div>
            </div>
            <div class="sp-compare-wrap">
              <table class="sp-compare-table">
                <thead>
                  <tr>
                    <th>Capability</th>
                    <th>Starter (Free)</th>
                    <th class="is-pro-col">Professional ($19/mo)</th>
                    <th class="is-ent-col">Enterprise ($101/mo)</th>
                    <th class="is-pro-col">Chain Scale ($599/mo)</th>
                    <th class="is-ent-col">Global Sovereign ($1,999/mo)</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            <div class="sp-roi-disclaimer">
              Illustrative estimate assuming ~60% occupancy, +5% smart-pricing lift, and 15% of bookings shifted from 15%-commission OTAs to your 0%-commission direct booking engine. Actual results vary by property and market.
            </div>
          </div>
        </div>
      </div>
    `;

    const toggleBtn = shell.querySelector('.sp-roi-toggle');
    const panel = shell.querySelector('.sp-roi-panel');
    const roomsInput = shell.querySelector('[data-sp-rooms]');
    const rateInput = shell.querySelector('[data-sp-rate]');
    const roomsVal = shell.querySelector('[data-sp-rooms-val]');
    const rateVal = shell.querySelector('[data-sp-rate-val]');
    const upliftEl = shell.querySelector('[data-sp-uplift]');
    const noteEl = shell.querySelector('[data-sp-roi-note]');

    function recalc() {
      const rooms = Number(roomsInput.value);
      const rate = Number(rateInput.value);
      roomsVal.textContent = `${rooms} rooms`;
      rateVal.textContent = `$${rate} / night`;

      const monthlyGross = rooms * rate * 30 * 0.6;
      const pricingLift = monthlyGross * 0.05;
      const otaSavings = monthlyGross * 0.15 * 0.15;
      const total = Math.round(pricingLift + otaSavings);
      const fmt = total.toLocaleString('en-US');

      upliftEl.textContent = `+$${fmt}/mo`;
      if (rooms >= 35) {
        const mult = Math.max(1, Math.round(total / 101));
        noteEl.textContent = `~${mult}× Enterprise plan ($101/mo) · ideal for portfolios`;
      } else {
        const mult = Math.max(1, Math.round(total / 19));
        noteEl.textContent = `~${mult}× Professional plan ($19/mo)`;
      }
    }

    recalc();
    roomsInput.addEventListener('input', recalc);
    rateInput.addEventListener('input', recalc);

    toggleBtn.addEventListener('click', () => {
      const open = shell.classList.toggle('is-open');
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    });

    return shell;
  }

  function enhancePricingGrids() {
    const isBilling = (window.location.hash || '').includes('/billing');
    const grids = document.querySelectorAll('#root .grid.md\\:grid-cols-3');
    grids.forEach((grid) => {
      const cards = Array.from(grid.children).filter((c) => c.nodeType === 1);
      if (cards.length < 3) return;

      let matched = 0;
      let detectedActiveBasePlan = null;
      cards.forEach((card, idx) => {
        const tier = classifyPricingCard(card);
        if (!tier) return;
        matched++;
        card.classList.add('sp-tier-card');
        bindSpotlight(card);
        if (!isBilling) {
          markReveal(card, idx * 90);
        } else {
          card.classList.remove('sp-reveal');
          card.style.opacity = '';
        }

        if (tier === 'professional') {
          card.classList.add('sp-tier-pro');
          addRibbon(card, 'pro', '★ Most Popular · Best Value');
        } else if (tier === 'enterprise') {
          card.classList.add('sp-tier-ent');
          addRibbon(card, 'ent', '◆ All-Inclusive · Unlimited');
        } else {
          card.classList.add('sp-tier-free');
          addRibbon(card, 'free', 'Free Forever');
        }

        if (isBilling && /\bCurrent Plan\b|\bActive Plan\b/i.test(card.textContent || '')) {
          if (tier === 'professional' || tier === 'enterprise') {
            detectedActiveBasePlan = tier;
          }
        }

        const items = card.querySelectorAll('li span');
        items.forEach((span) => {
          if (HIGHLIGHT_RE.test(span.textContent || '')) {
            span.classList.add('sp-feat-highlight');
          }
        });
      });

      const gridText = grid.textContent || '';
      const isBillingPricingGrid =
        isBilling &&
        /\bStarter\b/i.test(gridText) &&
        /\bProfessional\b/i.test(gridText) &&
        /\bEnterprise\b/i.test(gridText);

      if (matched >= 2 || isBillingPricingGrid) {
        const key = isBilling ? 'billing' : 'landing';
        const parent = grid.parentElement;
        if (!parent) return;

        let prem = parent.querySelector(`[data-sp-premium="${key}"]`);
        if (!prem) {
          prem = buildPremiumPlansSection(isBilling);
          grid.insertAdjacentElement('afterend', prem);
          if (!isBilling) {
            markReveal(prem, 140);
          } else {
            prem.classList.add('is-visible');
          }
        }

        let drawer = parent.querySelector(`[data-sp-roi="${key}"]`);
        if (!drawer) {
          const anchor = parent.querySelector(`[data-sp-premium="${key}"]`) || grid;
          drawer = buildRoiDrawer(isBilling);
          anchor.insertAdjacentElement('afterend', drawer);
          if (!isBilling) {
            markReveal(drawer, 190);
          } else {
            drawer.classList.add('is-visible');
          }
        }

        if (detectedActiveBasePlan) {
          if (aiState.lastBadgePlan !== detectedActiveBasePlan) {
            updateAiTriggerBadge(detectedActiveBasePlan);
          }
          syncPremiumPlanCards(detectedActiveBasePlan);
        } else if (aiState.lastBadgePlan) {
          syncPremiumPlanCards(aiState.lastBadgePlan);
        }
      }
    });
  }

  // ---------- Reveal Sections & Cards Across the App ----------
  function enhanceGeneralCards() {
    const sections = document.querySelectorAll('#root section');
    sections.forEach((sec, idx) => {
      if (idx === 0) return;
      const headings = sec.querySelectorAll('h2, h3');
      headings.forEach((h, hi) => markReveal(h, hi * 50));
    });

    const cardGrids = document.querySelectorAll('#root .grid');
    cardGrids.forEach((grid) => {
      const children = Array.from(grid.children).filter((c) => c.nodeType === 1);
      if (children.length < 2 || children.length > 12) return;
      children.forEach((card, i) => {
        const cls = typeof card.className === 'string' ? card.className : '';
        if (cls.includes('rounded-') && (cls.includes('border') || cls.includes('shadow'))) {
          bindSpotlight(card);
          markReveal(card, i * 65);
        }
      });
    });
  }

  // ---------- Cleanup Injected Nodes on Route Change ----------
  function cleanupInjected() {
    document.querySelectorAll('[data-sp-injected="1"]').forEach((node) => {
      node.remove();
    });
    document.querySelectorAll('[data-sp-hero]').forEach((node) => {
      delete node.dataset.spHero;
    });
  }

  let routeEnterTimer = null;
  function applyRouteEntrance() {
    pulseRouteBar();
    const target =
      document.querySelector('#root main') ||
      document.querySelector('#root > div');
    if (target && !prefersReducedMotion) {
      if (routeEnterTimer) clearTimeout(routeEnterTimer);
      target.classList.remove('sp-route-enter');
      void target.offsetWidth;
      target.classList.add('sp-route-enter');
      const cleanup = () => {
        target.classList.remove('sp-route-enter');
        target.removeEventListener('animationend', cleanup);
        if (routeEnterTimer) {
          clearTimeout(routeEnterTimer);
          routeEnterTimer = null;
        }
      };
      target.addEventListener('animationend', cleanup, { once: true });
      routeEnterTimer = setTimeout(cleanup, 520);
    }
  }

  function closeTopModal() {
    const modals = document.querySelectorAll('#root .fixed.inset-0.z-50.items-center.justify-center');
    if (!modals.length) return false;
    const top = modals[modals.length - 1];
    const closeBtn = top.querySelector(':scope > div > div:first-child button');
    if (closeBtn) {
      closeBtn.click();
      return true;
    }
    return false;
  }

  function bindModalDismiss() {
    document.addEventListener('click', (ev) => {
      const target = ev.target;
      if (
        target &&
        target.nodeType === 1 &&
        target.matches('#root .fixed.inset-0.z-50.items-center.justify-center')
      ) {
        const closeBtn = target.querySelector(':scope > div > div:first-child button');
        if (closeBtn) closeBtn.click();
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      const aiDrawer = document.querySelector('.sp-ai-backdrop');
      if (aiDrawer) {
        aiDrawer.remove();
        return;
      }
      const overlay = document.querySelector('.sp-cam-backdrop, .sp-lightbox-backdrop');
      if (overlay) {
        const btn = overlay.querySelector('[data-sp-cam-close], [data-sp-lb-close]');
        if (btn) btn.click();
        return;
      }
      closeTopModal();
    });
  }

  // ---------- Guest ID Document Store (Upload + Live Camera Capture) ----------
  const DOCS_KEY = 'staypilot_guest_docs_v1';
  const MAX_PDF_BYTES = 1.5 * 1024 * 1024;
  let pendingGuestDoc = null;

  function loadAllGuestDocs() {
    try {
      const raw = localStorage.getItem(DOCS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveAllGuestDocs(map) {
    try {
      localStorage.setItem(DOCS_KEY, JSON.stringify(map));
      return true;
    } catch {
      return false;
    }
  }

  window.__spGuestDocs = {
    getPending() {
      return pendingGuestDoc;
    },
    clearPending() {
      pendingGuestDoc = null;
    },
    commitPending(guestId) {
      if (!guestId || !pendingGuestDoc) return false;
      const hasContent =
        pendingGuestDoc.dataUrl || pendingGuestDoc.idType || pendingGuestDoc.idNumber;
      if (!hasContent) {
        pendingGuestDoc = null;
        return false;
      }
      const all = loadAllGuestDocs();
      all[guestId] = { ...pendingGuestDoc, updatedAt: new Date().toISOString() };
      const ok = saveAllGuestDocs(all);
      pendingGuestDoc = null;
      return ok;
    },
    get(guestId) {
      if (!guestId) return null;
      const all = loadAllGuestDocs();
      return all[guestId] || null;
    },
    set(guestId, doc) {
      if (!guestId) return false;
      const all = loadAllGuestDocs();
      if (!doc || (!doc.dataUrl && !doc.idType && !doc.idNumber)) {
        delete all[guestId];
      } else {
        all[guestId] = { ...doc, updatedAt: new Date().toISOString() };
      }
      return saveAllGuestDocs(all);
    },
  };

  function compressImageToDataUrl(fileOrCanvas, fileName) {
    return new Promise((resolve, reject) => {
      const finishFromCanvas = (canvas) => {
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          resolve({
            dataUrl,
            mimeType: 'image/jpeg',
            fileName: fileName || 'id-photo.jpg',
          });
        } catch (err) {
          reject(err);
        }
      };

      if (fileOrCanvas instanceof HTMLCanvasElement) {
        finishFromCanvas(fileOrCanvas);
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode image file.'));
        img.onload = () => {
          const maxDim = 1280;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          finishFromCanvas(canvas);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(fileOrCanvas);
    });
  }

  function processUploadedFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('No file selected.'));
        return;
      }
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        if (file.size > MAX_PDF_BYTES) {
          reject(new Error('PDF must be 1.5 MB or smaller.'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read PDF file.'));
        reader.onload = () =>
          resolve({
            dataUrl: String(reader.result),
            mimeType: 'application/pdf',
            fileName: file.name || 'id-document.pdf',
          });
        reader.readAsDataURL(file);
        return;
      }
      if (file.type.startsWith('image/')) {
        compressImageToDataUrl(file, file.name || 'id-document.jpg')
          .then(resolve)
          .catch(reject);
        return;
      }
      reject(new Error('Please choose an image (JPG, PNG, WebP) or a PDF file.'));
    });
  }

  function isSafePreviewUrl(url) {
    if (typeof url !== 'string') return false;
    return /^(data:(image\/(png|jpe?g|webp|gif)|application\/pdf);base64,|blob:)/i.test(url.trim());
  }

  function openLightbox(doc) {
    if (!doc || !isSafePreviewUrl(doc.dataUrl)) return;
    const safeName = typeof doc.fileName === 'string' && doc.fileName.trim()
      ? doc.fileName.trim()
      : 'Identification document';
    const downloadName = safeName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'id-document.jpg';

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-lightbox-backdrop';

    const inner = document.createElement('div');
    inner.className = 'sp-lightbox-inner';
    inner.setAttribute('role', 'dialog');
    inner.setAttribute('aria-modal', 'true');
    inner.setAttribute('aria-label', 'Identification document preview');

    const img = document.createElement('img');
    img.src = doc.dataUrl;
    img.alt = safeName;

    const bar = document.createElement('div');
    bar.className = 'sp-lightbox-bar';

    const nameSpan = document.createElement('span');
    nameSpan.textContent = safeName;

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '0.5rem';

    const dl = document.createElement('a');
    dl.className = 'sp-id-btn sp-id-btn--primary';
    dl.href = doc.dataUrl;
    dl.setAttribute('download', downloadName);
    dl.textContent = 'Download';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-id-btn';
    closeBtn.textContent = 'Close';

    const close = () => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') close();
    };

    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) close();
    });
    document.addEventListener('keydown', onKey);

    actions.appendChild(dl);
    actions.appendChild(closeBtn);
    bar.appendChild(nameSpan);
    bar.appendChild(actions);
    inner.appendChild(img);
    inner.appendChild(bar);
    backdrop.appendChild(inner);
    document.body.appendChild(backdrop);
    closeBtn.focus();
  }

  function openCameraCapture(onCapture, onFallbackFile) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onFallbackFile();
      return;
    }

    let stream = null;
    let facingMode = 'environment';
    let capturedData = null;

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-cam-backdrop';
    backdrop.innerHTML = `
      <div class="sp-cam-card" role="dialog" aria-modal="true" aria-label="Take ID photo">
        <div class="sp-cam-head">
          <span>Capture Identification Photo</span>
          <button type="button" class="sp-id-btn" data-sp-cam-close>Close</button>
        </div>
        <div class="sp-cam-stage">
          <video autoplay playsinline muted></video>
          <img hidden alt="Captured ID preview" />
          <div class="sp-cam-frame" data-sp-cam-frame></div>
        </div>
        <div class="sp-cam-controls">
          <button type="button" class="sp-id-btn" data-sp-cam-flip>Flip Camera</button>
          <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-cam-snap>Capture Photo</button>
          <button type="button" class="sp-id-btn" data-sp-cam-retake hidden>Retake</button>
          <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-cam-use hidden>Use Photo</button>
        </div>
        <div class="sp-cam-hint">Align the ID card or passport inside the dashed frame.</div>
      </div>
    `;

    const video = backdrop.querySelector('video');
    const previewImg = backdrop.querySelector('img');
    const frame = backdrop.querySelector('[data-sp-cam-frame]');
    const flipBtn = backdrop.querySelector('[data-sp-cam-flip]');
    const snapBtn = backdrop.querySelector('[data-sp-cam-snap]');
    const retakeBtn = backdrop.querySelector('[data-sp-cam-retake]');
    const useBtn = backdrop.querySelector('[data-sp-cam-use]');
    const closeBtn = backdrop.querySelector('[data-sp-cam-close]');
    const hint = backdrop.querySelector('.sp-cam-hint');

    function stopStream() {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
    }

    function onCamKey(ev) {
      if (ev.key === 'Escape') closeAll();
    }

    function closeAll() {
      document.removeEventListener('keydown', onCamKey);
      stopStream();
      backdrop.remove();
    }
    document.addEventListener('keydown', onCamKey);

    async function startStream() {
      stopStream();
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        video.srcObject = stream;
        hint.textContent = 'Align the ID card or passport inside the dashed frame.';
      } catch {
        closeAll();
        onFallbackFile('Camera access unavailable or denied — please choose a photo from your device.');
      }
    }

    flipBtn.addEventListener('click', () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      startStream();
    });

    snapBtn.addEventListener('click', () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const maxDim = 1280;
      let w = video.videoWidth;
      let h = video.videoHeight;
      if (w > maxDim || h > maxDim) {
        if (w >= h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(video, 0, 0, w, h);
      capturedData = {
        dataUrl: canvas.toDataURL('image/jpeg', 0.84),
        mimeType: 'image/jpeg',
        fileName: `id-photo-${new Date().toISOString().slice(0, 10)}.jpg`,
      };
      previewImg.src = capturedData.dataUrl;
      previewImg.hidden = false;
      video.hidden = true;
      frame.hidden = true;
      snapBtn.hidden = true;
      flipBtn.hidden = true;
      retakeBtn.hidden = false;
      useBtn.hidden = false;
      hint.textContent = 'Looks clear and readable? Click Use Photo to attach.';
    });

    retakeBtn.addEventListener('click', () => {
      capturedData = null;
      previewImg.hidden = true;
      video.hidden = false;
      frame.hidden = false;
      snapBtn.hidden = false;
      flipBtn.hidden = false;
      retakeBtn.hidden = true;
      useBtn.hidden = true;
      hint.textContent = 'Align the ID card or passport inside the dashed frame.';
    });

    useBtn.addEventListener('click', () => {
      if (capturedData) onCapture(capturedData);
      closeAll();
    });

    closeBtn.addEventListener('click', closeAll);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeAll();
    });

    document.body.appendChild(backdrop);
    startStream();
  }

  function createIdDocWidget({ initialDoc, onChange, mode }) {
    let current = initialDoc ? { ...initialDoc } : { idType: '', idNumber: '', dataUrl: '', mimeType: '', fileName: '' };

    const box = document.createElement('div');
    box.className = 'sp-id-box';
    box.dataset.spIdWidget = mode;

    box.innerHTML = `
      <div class="sp-id-head">
        <span class="sp-id-title">Identification Document</span>
        <span class="sp-id-opt">Optional</span>
      </div>
      <div class="sp-id-fields">
        <select class="sp-id-input" data-sp-id-type aria-label="ID document type">
          <option value="">ID Type (optional)</option>
          <option value="Passport">Passport</option>
          <option value="Driver's License">Driver's License</option>
          <option value="National ID">National ID</option>
          <option value="Visa">Visa</option>
          <option value="Other">Other</option>
        </select>
        <input type="text" class="sp-id-input" data-sp-id-num placeholder="Document # (optional)" aria-label="Document number" />
      </div>
      <div class="sp-id-actions">
        <input type="file" accept="image/*,.pdf" hidden data-sp-file-upload />
        <input type="file" accept="image/*" capture="environment" hidden data-sp-file-cam />
        <button type="button" class="sp-id-btn" data-sp-btn-upload>Upload Document</button>
        <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-btn-cam>Take Photo</button>
      </div>
      <div data-sp-preview-slot></div>
      <div class="sp-id-err" hidden data-sp-id-err></div>
      <div class="sp-id-note">Stored securely on this browser/device for quick desk check-in. Supports JPG, PNG, WebP, or PDF (max 1.5 MB).</div>
    `;

    const typeEl = box.querySelector('[data-sp-id-type]');
    const numEl = box.querySelector('[data-sp-id-num]');
    const fileInput = box.querySelector('[data-sp-file-upload]');
    const camInput = box.querySelector('[data-sp-file-cam]');
    const uploadBtn = box.querySelector('[data-sp-btn-upload]');
    const camBtn = box.querySelector('[data-sp-btn-cam]');
    const previewSlot = box.querySelector('[data-sp-preview-slot]');
    const errEl = box.querySelector('[data-sp-id-err]');

    typeEl.value = current.idType || '';
    numEl.value = current.idNumber || '';

    function showErr(text) {
      if (!text) {
        errEl.hidden = true;
        errEl.textContent = '';
      } else {
        errEl.hidden = false;
        errEl.textContent = text;
      }
    }

    function emit() {
      current.idType = typeEl.value;
      current.idNumber = numEl.value.trim();
      const ok = onChange(
        current.dataUrl || current.idType || current.idNumber ? { ...current } : null
      );
      if (ok === false) {
        showErr('Browser storage is full. Try removing an old document or using a smaller photo.');
      }
    }

    function renderPreview() {
      previewSlot.innerHTML = '';
      if (!current.dataUrl) return;
      const wrap = document.createElement('div');
      wrap.className = 'sp-id-preview';
      const isPdf =
        current.mimeType === 'application/pdf' || /\.pdf$/i.test(current.fileName || '');

      if (isPdf) {
        const badge = document.createElement('div');
        badge.className = 'sp-id-pdf-badge';
        badge.textContent = 'PDF';
        wrap.appendChild(badge);
      } else if (isSafePreviewUrl(current.dataUrl)) {
        const thumb = document.createElement('img');
        thumb.className = 'sp-id-thumb';
        thumb.src = current.dataUrl;
        thumb.alt = current.fileName || 'ID preview';
        thumb.title = 'Click to enlarge';
        thumb.addEventListener('click', () => openLightbox(current));
        wrap.appendChild(thumb);
      } else {
        const badge = document.createElement('div');
        badge.className = 'sp-id-pdf-badge';
        badge.textContent = 'FILE';
        wrap.appendChild(badge);
      }

      const meta = document.createElement('div');
      meta.className = 'sp-id-preview-meta';
      const nameDiv = document.createElement('div');
      nameDiv.className = 'sp-id-preview-name';
      nameDiv.textContent = current.fileName || (isPdf ? 'id-document.pdf' : 'id-photo.jpg');
      meta.appendChild(nameDiv);
      const subDiv = document.createElement('div');
      subDiv.textContent = isPdf ? 'PDF document attached' : 'Photo attached (click to zoom)';
      meta.appendChild(subDiv);
      wrap.appendChild(meta);

      const actionWrap = document.createElement('div');
      actionWrap.style.cssText = 'display:flex;gap:0.35rem;flex-shrink:0;';

      const dl = document.createElement('a');
      dl.className = 'sp-id-btn';
      dl.href = current.dataUrl;
      dl.download = current.fileName || (isPdf ? 'id-document.pdf' : 'id-photo.jpg');
      dl.textContent = isPdf ? 'Save' : 'View';
      if (!isPdf) {
        dl.addEventListener('click', (ev) => {
          ev.preventDefault();
          openLightbox(current);
        });
      }
      actionWrap.appendChild(dl);

      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'sp-id-btn sp-id-btn--danger';
      rm.textContent = 'Remove';
      rm.addEventListener('click', () => {
        current.dataUrl = '';
        current.mimeType = '';
        current.fileName = '';
        showErr('');
        renderPreview();
        emit();
      });
      actionWrap.appendChild(rm);

      wrap.appendChild(actionWrap);
      previewSlot.appendChild(wrap);
    }

    async function handleFileSelection(file) {
      if (!file) return;
      showErr('');
      try {
        const processed = await processUploadedFile(file);
        current.dataUrl = processed.dataUrl;
        current.mimeType = processed.mimeType;
        current.fileName = processed.fileName;
        renderPreview();
        emit();
      } catch (err) {
        showErr(err instanceof Error ? err.message : 'Could not attach document.');
      }
    }

    typeEl.addEventListener('change', emit);
    numEl.addEventListener('input', emit);
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      handleFileSelection(f);
    });
    camInput.addEventListener('change', () => {
      const f = camInput.files && camInput.files[0];
      camInput.value = '';
      handleFileSelection(f);
    });
    camBtn.addEventListener('click', () => {
      showErr('');
      openCameraCapture(
        (captured) => {
          current.dataUrl = captured.dataUrl;
          current.mimeType = captured.mimeType;
          current.fileName = captured.fileName;
          renderPreview();
          emit();
        },
        (fallbackMsg) => {
          if (fallbackMsg) showErr(fallbackMsg);
          camInput.click();
        }
      );
    });

    renderPreview();
    return box;
  }

  function enhanceGuestModals() {
    if (!(window.location.hash || '').includes('/guests')) return;

    // 1. Add Guest Profile modal -> insert optional ID Upload / Camera box
    const headings = document.querySelectorAll('h2, h3');
    for (const h of headings) {
      const titleText = (h.textContent || '').trim();
      if (titleText === 'Add Guest Profile') {
        const modal =
          h.closest('.rounded-2xl') ||
          h.closest('[role="dialog"]') ||
          h.parentElement?.parentElement?.parentElement;
        if (!modal) continue;
        const form = modal.querySelector('form');
        if (!form || form.querySelector('[data-sp-id-widget="add"]')) continue;
        pendingGuestDoc = null;
        const widget = createIdDocWidget({
          mode: 'add',
          initialDoc: null,
          onChange(doc) {
            pendingGuestDoc = doc;
            return true;
          },
        });
        const submitRow = form.querySelector('.flex.justify-end');
        if (submitRow) {
          form.insertBefore(widget, submitRow);
        } else {
          form.appendChild(widget);
        }
      }
    }

    // 2. Existing Guest Profile modal -> show & edit attached ID document
    const paras = document.querySelectorAll('p');
    for (const p of paras) {
      if ((p.textContent || '').trim() !== 'Reservation & payment history') continue;
      const modal =
        p.closest('.rounded-2xl') ||
        p.closest('[role="dialog"]') ||
        p.parentElement?.parentElement?.parentElement;
      if (!modal) continue;
      const guestId = window.__spLastViewedGuestId;
      if (!guestId) continue;
      const existing = modal.querySelector('[data-sp-id-widget="view"]');
      if (existing && existing.dataset.spGuestId === guestId) continue;
      if (existing) existing.remove();

      const body = modal.querySelector('.space-y-4');
      if (!body) continue;
      const savedDoc = window.__spGuestDocs.get(guestId);
      const sbMeta =
        window.__spLastViewedGuest && window.__spLastViewedGuest.id === guestId
          ? window.__spLastViewedGuest
          : null;
      const mergedDoc = savedDoc
        ? {
            ...savedDoc,
            idType: savedDoc.idType || (sbMeta ? sbMeta.idType : ''),
            idNumber: savedDoc.idNumber || (sbMeta ? sbMeta.idNumber : ''),
          }
        : sbMeta && (sbMeta.idType || sbMeta.idNumber)
          ? { idType: sbMeta.idType, idNumber: sbMeta.idNumber, dataUrl: '', mimeType: '', fileName: '' }
          : null;
      const widget = createIdDocWidget({
        mode: 'view',
        initialDoc: mergedDoc,
        onChange(doc) {
          return window.__spGuestDocs.set(guestId, doc);
        },
      });
      widget.dataset.spGuestId = guestId;
      const firstBlock = body.firstElementChild;
      if (firstBlock) {
        firstBlock.insertAdjacentElement('afterend', widget);
      } else {
        body.appendChild(widget);
      }

      if (!modal.querySelector('[data-sp-guest-actions="1"]')) {
        const row = document.createElement('div');
        row.className = 'sp-guest-enh-actions';
        row.dataset.spGuestActions = '1';

        const qrBtn = document.createElement('button');
        qrBtn.type = 'button';
        qrBtn.className = 'sp-qr-inline-btn';
        qrBtn.dataset.spGuestQr = '1';
        qrBtn.textContent = '▦ QR Check-In Pass';
        qrBtn.addEventListener('click', () => {
          openGuestQrPass({
            id: guestId,
            firstName: (sbMeta && sbMeta.firstName) || '',
            lastName: (sbMeta && sbMeta.lastName) || '',
            email: (sbMeta && sbMeta.email) || '',
            phone: (sbMeta && sbMeta.phone) || '',
            nationality: (sbMeta && sbMeta.nationality) || '',
            idType: (mergedDoc && mergedDoc.idType) || '',
            idNumber: (mergedDoc && mergedDoc.idNumber) || '',
          });
        });
        row.appendChild(qrBtn);

        const aiBtn = document.createElement('button');
        aiBtn.type = 'button';
        aiBtn.className = 'sp-ai-inline-btn';
        aiBtn.dataset.spGuestAi = '1';
        aiBtn.textContent = '✦ AI Draft Guest Message';
        aiBtn.addEventListener('click', () => {
          const prefsMatch = (body.textContent || '').match(/Preferences:\s*([^\n]+)/i);
          const prefNote = prefsMatch && prefsMatch[1] ? prefsMatch[1].trim().slice(0, 120) : 'Standard stay';
          const bookingsMatch = (body.textContent || '').match(/BOOKINGS\s*\((\d+)\)/i);
          const stayCount = bookingsMatch ? bookingsMatch[1] : '0';
          aiState.activeTab = 'tools';
          aiState.selectedTool = 'guest_message';
          aiState.prompt = `Draft a warm, personalized guest message for a guest with ${stayCount} recorded stay(s). Guest preferences note: ${prefNote}. Include a friendly check-in reminder and a subtle direct-rebooking perk.`;
          openAiCopilot();
        });
        row.appendChild(aiBtn);

        widget.insertAdjacentElement('afterend', row);
      }
    }
  }

  // ---------- Display Mode Switcher (Auto / Mobile / Computer) ----------
  let modeToastEl = null;
  let modeToastTimer = null;

  function showModeToast(mode) {
    if (!modeToastEl) {
      modeToastEl = document.createElement('div');
      modeToastEl.id = 'sp-mode-toast';
      modeToastEl.setAttribute('role', 'status');
      modeToastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(modeToastEl);
    }
    const labels = {
      auto: 'Display set to Auto (responsive)',
      mobile: 'Optimized for Mobile view',
      computer: 'Optimized for Computer view',
    };
    modeToastEl.textContent = labels[mode] || labels.auto;
    modeToastEl.classList.add('is-show');
    if (modeToastTimer) clearTimeout(modeToastTimer);
    modeToastTimer = setTimeout(() => {
      modeToastEl.classList.remove('is-show');
    }, 2200);
  }

  function setViewMode(mode, notify) {
    const next = VALID_MODES.includes(mode) ? mode : 'auto';
    try {
      localStorage.setItem(VIEW_MODE_KEY, next);
    } catch {}
    applyViewModeAttr(next);
    document.querySelectorAll('.sp-view-switcher .sp-view-btn').forEach((btn) => {
      const active = btn.dataset.spMode === next;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    updateScrollBar();
    if (notify) showModeToast(next);
  }

  function buildViewSwitcher(isFloating) {
    const wrap = document.createElement('div');
    wrap.className = `sp-view-switcher${isFloating ? ' sp-view-switcher--floating' : ''}`;
    wrap.dataset.spViewSwitcher = isFloating ? 'floating' : 'header';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Display optimization');

    const options = [
      {
        mode: 'auto',
        label: 'Auto',
        title: 'Auto (adapt to screen size)',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 3v9l6-3"/></svg>',
      },
      {
        mode: 'mobile',
        label: 'Mobile',
        title: 'Optimize for Mobile',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>',
      },
      {
        mode: 'computer',
        label: 'Computer',
        title: 'Optimize for Computer',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
      },
    ];

    const current = readViewMode();
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sp-view-btn${opt.mode === current ? ' is-active' : ''}`;
      btn.dataset.spMode = opt.mode;
      btn.title = opt.title;
      btn.setAttribute('aria-label', opt.title);
      btn.setAttribute('aria-pressed', opt.mode === current ? 'true' : 'false');
      btn.innerHTML = `${opt.icon}<span class="sp-view-label">${opt.label}</span>`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setViewMode(opt.mode, true);
      });
      wrap.appendChild(btn);
    }

    return wrap;
  }

  function ensureViewSwitcher() {
    const dashTourBtn = document.querySelector('#root header.h-16 button[title="Start interactive tutorial"]');
    const dashActions = dashTourBtn ? dashTourBtn.parentElement : null;
    const landingActions = !dashActions
      ? document.querySelector('#root header.sticky.top-0.z-40 .max-w-7xl > div:last-child')
      : null;
    const target = dashActions || landingActions;

    const existingFloating = document.querySelector('.sp-view-switcher--floating');
    if (target) {
      if (existingFloating) existingFloating.remove();
      if (!target.querySelector('[data-sp-view-switcher="header"]')) {
        const switcher = buildViewSwitcher(false);
        target.insertBefore(switcher, target.firstChild);
      } else {
        const current = readViewMode();
        target.querySelectorAll('.sp-view-btn').forEach((btn) => {
          const active = btn.dataset.spMode === current;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      }
    } else if (!existingFloating) {
      document.body.appendChild(buildViewSwitcher(true));
    }
  }

  // ---------- StayPilot AI Copilot (Paid Plans, Deeper on Higher Tiers) ----------
  const DEFAULT_AI_TOOLS = [
    { id: 'guest_message', name: 'Guest Message Writer', category: 'guest', minPlan: 'professional', creditCost: 1, description: 'Draft check-in instructions, upsells, and guest recovery messages.', placeholder: 'e.g. Draft warm check-in instructions with early check-in upsell ($25) and Wi-Fi details placeholder.' },
    { id: 'review_response', name: 'Review & Recovery Responder', category: 'guest', minPlan: 'professional', creditCost: 1, description: 'Craft empathetic, reputation-safe replies to 1★–5★ reviews with win-back hooks.', placeholder: 'e.g. Reply to a 3-star review noting friendly staff but street noise on floor 2.' },
    { id: 'marketing_copy', name: 'Listing & Promo Copywriter', category: 'revenue', minPlan: 'professional', creditCost: 1, description: 'Write OTA descriptions, seasonal campaigns, direct-booking emails & social posts.', placeholder: 'e.g. Write a high-converting Instagram caption + email subject for 15% off direct stays.' },
    { id: 'pricing_tip', name: 'Smart Rate Quick-Tip', category: 'revenue', minPlan: 'professional', creditCost: 1, description: 'Get fast nightly rate recommendations based on occupancy, season, and demand.', placeholder: 'e.g. Weekend coming up at 72% occupancy with a local concert nearby, current ADR $95.' },
    { id: 'ops_digest', name: 'Daily Ops Digest', category: 'ops', minPlan: 'professional', creditCost: 1, description: 'Generate a prioritized shift checklist for front desk, housekeeping, and maintenance.', placeholder: 'e.g. 6 check-ins after 3pm, 2 early checkouts, Room 204 AC inspection pending.' },
    { id: 'revenue_forecast', name: 'Portfolio Revenue Forecast', category: 'revenue', minPlan: 'enterprise', creditCost: 2, description: 'Multi-property ADR, RevPAR, occupancy & scenario forecasting with strategic levers.', placeholder: 'e.g. Project next 90 days across our properties assuming +8% direct booking shift.' },
    { id: 'night_audit', name: 'Executive Night-Audit Brief', category: 'strategy', minPlan: 'enterprise', creditCost: 2, description: 'Deep operational & financial briefing with risk flags and investor-ready summary.', placeholder: 'e.g. Summarize portfolio readiness, cancellation risks, and draft an owner briefing.' },
    { id: 'sop_builder', name: 'Policy & SOP Builder', category: 'ops', minPlan: 'enterprise', creditCost: 2, description: 'Build complete staff SOPs, SLA escalation matrices, and crisis-response playbooks.', placeholder: 'e.g. Create an SOP for overbooking recovery, VIP arrivals, and after-hours lockouts.' },
    { id: 'staff_training', name: 'Staff Training & Quiz Builder', category: 'ops', minPlan: 'enterprise', creditCost: 2, description: 'Create onboarding drills, front-desk upsell scripts, and scenario-based quizzes.', placeholder: 'e.g. Build a 15-min front-desk upsell guide + 5 quiz questions with answers.' },
    { id: 'boardroom_memo', name: 'Boardroom & Anomaly Memo', category: 'strategy', minPlan: 'scale', creditCost: 3, description: 'Institutional owner memo synthesizing KPIs, anomalies, commission savings & next-quarter plan.', placeholder: 'e.g. Draft a Q1 investor update covering margins, OTA shift levers & top 3 risks.' },
  ];

  const AI_QUICK_ACTIONS = [
    { title: 'Morning Shift Briefing', desc: 'Prioritize today’s check-ins, turnovers & open maintenance.', mode: 'chat', prompt: 'Give me a concise morning shift briefing based on our live rooms, bookings, open tasks, and maintenance issues.' },
    { title: 'Weekend Rate Audit', desc: 'Spot ADR & occupancy levers for higher RevPAR.', mode: 'chat', prompt: 'Analyze our live occupancy, ADR, and RevPAR and suggest concrete weekend pricing and minimum-stay rules.' },
    { title: 'Cut OTA Commissions', desc: 'Build a direct-booking shift plan from live channel mix.', mode: 'chat', prompt: 'Look at our live booking channel mix and create a 30-day plan to shift bookings from OTAs to direct with zero commission.' },
    { title: 'Win-Back Cancelled Stays', desc: 'Draft a warm recovery offer for cancellations.', mode: 'tool', tool: 'review_response', prompt: 'Write a warm, empathetic follow-up email inviting a guest who recently cancelled to rebook directly with a flexible perk.' },
    { title: 'Overbooking Recovery SOP', desc: 'Enterprise playbook for relocating & delighting guests.', mode: 'tool', tool: 'sop_builder', prompt: 'Create a step-by-step SOP for overbooking recovery, room upgrades, partner hotel relocation, and manager escalation SLAs.' },
    { title: 'Boardroom Owner Update', desc: 'Executive memo summarizing revenue, profit & risks.', mode: 'tool', tool: 'boardroom_memo', prompt: 'Draft an executive owner & investor briefing summarizing our current revenue, expenses, net margin, receivables, and top 3 priorities.' },
  ];

  const AI_PAGE_META = {
    dashboard: { label: 'AI Operations Strategist', sub: 'Live KPIs, receivables, tasks & revenue priorities', prompts: ['What should I focus on today?', 'How can I boost net profit this month?', 'Summarize our open risks'] },
    bookings: { label: 'AI Booking & Conversion Advisor', sub: 'Channel mix, cancellations & length-of-stay ideas', prompts: ['How can I reduce cancellations?', 'Suggest direct-booking upsells', 'Analyze our channel mix'] },
    rooms: { label: 'AI Inventory & Rate Optimizer', sub: 'Room readiness, turnover speed & dynamic pricing', prompts: ['Which room pricing tweaks should I test?', 'Speed up housekeeping turnovers', 'Design a weekend upgrade bundle'] },
    guests: { label: 'AI Guest Experience Copilot', sub: 'Loyalty ideas, check-in scripts & review growth', prompts: ['Write a 5-star review request email', 'Create a repeat-guest loyalty perk', 'Draft a VIP welcome message'] },
    tasks: { label: 'AI Shift & Maintenance Planner', sub: 'SLA triage, staffing balance & preventive checks', prompts: ['Prioritize our open tasks and repairs', 'Write a shift handover checklist', 'Spot preventive maintenance risks'] },
    finances: { label: 'AI Financial Controller', sub: 'Margin analysis, AR collection & expense controls', prompts: ['Where can we cut operating expenses?', 'Draft a polite unpaid-balance reminder', 'Analyze our revenue vs expenses'] },
    analytics: { label: 'AI Revenue Analyst', sub: 'ADR/RevPAR levers & forward-looking targets', prompts: ['Explain our ADR and RevPAR opportunities', 'Build a 30/60/90-day growth plan', 'Compare direct vs OTA profitability'] },
    marketing: { label: 'AI Campaign Studio', sub: 'Direct promos, OTA copy & social content ideas', prompts: ['Write 3 Instagram posts for direct stays', 'Draft a seasonal promo email campaign', 'Create a mid-week corporate offer'] },
    properties: { label: 'AI Portfolio Advisor', sub: 'Cross-property benchmarking & scaling playbook', prompts: ['Compare performance across our properties', 'Identify our best expansion bottleneck', 'Standardize SOPs across locations'] },
  };

  let aiState = {
    status: null,
    activeTab: 'chat',
    toolCategory: 'all',
    selectedTool: 'guest_message',
    tone: 'professional',
    prompt: '',
    customInstructions: '',
    lastOutput: null,
    chatMessages: [],
    chatDraft: '',
    chatLoading: false,
    error: '',
    loading: false,
    loadingStatus: false,
    lastBadgePlan: null,
  };

  function getCurrentAppPageKey() {
    const h = (window.location.hash || '').toLowerCase();
    for (const k of Object.keys(AI_PAGE_META)) {
      if (h.includes(`/${k}`)) return k;
    }
    return 'dashboard';
  }

  function getAuthToken() {
    try {
      return localStorage.getItem('staypilot_token') || '';
    } catch {
      return '';
    }
  }

  function getActivePropertyLabel() {
    const switcher = document.querySelector('#root header.h-16 button');
    if (!switcher) return '';
    const line = switcher.querySelector('.font-semibold, div');
    const txt = (line ? line.textContent : switcher.textContent || '').trim();
    return txt.length <= 80 ? txt : '';
  }

  function renderSafeFormattedText(container, rawText) {
    container.textContent = '';
    const lines = String(rawText || '').split(/\r?\n/);
    let currentList = null;

    const appendInline = (parent, lineText) => {
      const parts = lineText.split(/(\*\*[^*]+\*\*)/g);
      for (const part of parts) {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          const strong = document.createElement('strong');
          strong.textContent = part.slice(2, -2);
          parent.appendChild(strong);
        } else if (part) {
          parent.appendChild(document.createTextNode(part));
        }
      }
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        currentList = null;
        continue;
      }
      if (/^#{1,4}\s+/.test(line)) {
        currentList = null;
        const h = document.createElement('h4');
        h.textContent = line.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '');
        container.appendChild(h);
        continue;
      }
      if (/^[-*•]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
        if (!currentList) {
          currentList = document.createElement('ul');
          container.appendChild(currentList);
        }
        const li = document.createElement('li');
        appendInline(li, line.replace(/^([-*•]|\d+[.)])\s+/, ''));
        currentList.appendChild(li);
        continue;
      }
      currentList = null;
      const p = document.createElement('p');
      p.style.margin = '0';
      appendInline(p, line);
      container.appendChild(p);
    }
  }

  function updateAiTriggerBadge(planKey) {
    aiState.lastBadgePlan = planKey || null;
    if (typeof updateHelpAiFab === 'function') updateHelpAiFab(planKey);
    const badge = document.querySelector('.sp-ai-trigger-badge');
    if (!badge) return;
    badge.className = 'sp-ai-trigger-badge';
    if (planKey === 'sovereign') {
      badge.classList.add('sp-ai-trigger-badge--sovereign');
      badge.textContent = 'SOV';
    } else if (planKey === 'scale') {
      badge.classList.add('sp-ai-trigger-badge--scale');
      badge.textContent = 'SCALE';
    } else if (planKey === 'enterprise') {
      badge.classList.add('sp-ai-trigger-badge--ent');
      badge.textContent = 'ENT';
    } else if (planKey === 'professional') {
      badge.textContent = 'PRO';
    } else {
      badge.classList.add('sp-ai-trigger-badge--lock');
      badge.textContent = 'PAID';
    }
  }

  async function fetchAiStatus() {
    const token = getAuthToken();
    if (!token) {
      aiState.status = { authenticated: false, planKey: 'starter', planName: 'Starter', creditsLimit: 0, creditsUsed: 0, creditsRemaining: 0, tools: DEFAULT_AI_TOOLS };
      updateAiTriggerBadge(null);
      return aiState.status;
    }
    aiState.loadingStatus = true;
    try {
      const res = await fetch('/api/ai/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.authenticated) {
        aiState.status = data;
        updateAiTriggerBadge(data.planKey);
        if (['enterprise', 'scale', 'sovereign'].includes(data.planKey) && aiState.tone === 'professional') {
          aiState.tone = 'executive';
        }
        syncPremiumPlanCards(data.planKey);
      } else {
        aiState.status = {
          authenticated: false,
          planKey: 'starter',
          planName: 'Starter',
          creditsLimit: 0,
          creditsUsed: 0,
          creditsRemaining: 0,
          error: data.error || 'Please sign in to access AI Copilot.',
          tools: data.tools || DEFAULT_AI_TOOLS,
        };
        updateAiTriggerBadge('starter');
      }
    } catch {
      aiState.status = {
        authenticated: false,
        planKey: 'starter',
        planName: 'Starter',
        creditsLimit: 0,
        creditsUsed: 0,
        creditsRemaining: 0,
        error: 'Could not reach the AI service right now.',
        tools: DEFAULT_AI_TOOLS,
      };
    } finally {
      aiState.loadingStatus = false;
    }
    return aiState.status;
  }

  function downloadAiReport(toolName, text) {
    const slug = String(toolName || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([`# StayPilot AI Copilot — ${toolName}\nGenerated: ${stamp}\n\n${text}\n`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staypilot-${slug}-${stamp}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function sendAiChatMessage(text, bodyEl, closeDrawer) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return;
    const token = getAuthToken();
    if (!token) {
      aiState.error = 'Please sign in to chat with StayPilot AI.';
      renderAiDrawerBody(bodyEl, closeDrawer);
      return;
    }
    const priorHistory = aiState.chatMessages.slice(-10).map((m) => ({ role: m.role, text: m.text }));
    aiState.chatMessages.push({ role: 'user', text: trimmed });
    aiState.chatDraft = '';
    aiState.chatLoading = true;
    aiState.error = '';
    renderAiDrawerBody(bodyEl, closeDrawer);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: trimmed,
          history: priorHistory,
          pageContext: getCurrentAppPageKey(),
          propertyName: getActivePropertyLabel(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        aiState.error = data.error || `Chat failed (${res.status}).`;
      } else {
        aiState.chatMessages.push({ role: 'assistant', text: data.reply, meta: `${data.planName} · ${data.reasoningDepth}`, isNew: true });
        if (aiState.status) {
          aiState.status.creditsUsed = data.creditsUsed;
          aiState.status.creditsRemaining = data.creditsRemaining;
          aiState.status.creditsLimit = data.creditsLimit;
        }
      }
    } catch {
      aiState.error = 'Network error while contacting StayPilot AI.';
    } finally {
      aiState.chatLoading = false;
      renderAiDrawerBody(bodyEl, closeDrawer);
      const list = bodyEl.querySelector('.sp-ai-chat-messages');
      if (list) list.scrollTop = list.scrollHeight;
    }
  }

  function renderAiDrawerBody(bodyEl, closeDrawer) {
    bodyEl.textContent = '';
    const status = aiState.status;
    const planKey = status?.planKey || 'starter';
    const isScalePlus = planKey === 'scale' || planKey === 'sovereign';
    const isEnt = planKey === 'enterprise' || isScalePlus;
    const isPro = planKey === 'professional';
    const isPaid = isEnt || isPro;
    const tools = status?.tools || DEFAULT_AI_TOOLS;
    const activeTool = tools.find((t) => t.id === aiState.selectedTool) || tools[0];
    aiState.selectedTool = activeTool.id;
    const isToolLocked = (t) => !isPaid || (t.minPlan === 'scale' && !isScalePlus) || (t.minPlan === 'enterprise' && !isEnt);
    const toolLockedForTier = isToolLocked(activeTool);

    // 1. Plan & Credit Status Bar
    const statusBar = document.createElement('div');
    statusBar.className = 'sp-ai-status-bar';
    const row1 = document.createElement('div');
    row1.className = 'sp-ai-status-row';

    const pill = document.createElement('span');
    pill.className = `sp-ai-tier-pill sp-ai-tier-pill--${planKey}`;
    pill.textContent = planKey === 'sovereign'
      ? '♛ Global Sovereign · xHigh Reasoning'
      : planKey === 'scale'
        ? '▲ Chain Scale · Deep Priority'
        : isEnt
          ? '◆ Enterprise · Enhanced Reasoning'
          : isPro
            ? '★ Professional · Fast AI'
            : 'Starter · AI Locked';
    row1.appendChild(pill);

    const creditText = document.createElement('span');
    creditText.style.fontWeight = '700';
    creditText.textContent = aiState.loadingStatus
      ? 'Checking plan…'
      : isPaid
        ? `${Number(status.creditsRemaining || 0).toLocaleString()} / ${Number(status.creditsLimit || 0).toLocaleString()} credits`
        : 'Paid plans only';
    row1.appendChild(creditText);
    statusBar.appendChild(row1);

    if (isPaid && status?.creditsLimit > 0) {
      const meter = document.createElement('div');
      meter.className = 'sp-ai-meter';
      const fill = document.createElement('div');
      fill.className = `sp-ai-meter-fill${isEnt ? ' sp-ai-meter-fill--ent' : ''}`;
      const pct = Math.min(100, Math.round(((status.creditsUsed || 0) / status.creditsLimit) * 100));
      fill.style.width = `${Math.max(2, pct)}%`;
      meter.appendChild(fill);
      statusBar.appendChild(meter);

      const meta = document.createElement('div');
      meta.style.cssText = 'font-size:11px;color:#64748b;';
      meta.textContent = isEnt
        ? `Live portfolio metrics connected (${status.propertyCount || 0} properties) · KPIs, revenue, expenses, tasks & channels synced.`
        : 'Live single-property metrics connected · Upgrade for multi-property portfolio reasoning & extra tools.';
      statusBar.appendChild(meta);
    }
    bodyEl.appendChild(statusBar);

    if (status && status.aiConfigured === false && isPaid) {
      const warn = document.createElement('div');
      warn.className = 'sp-ai-error';
      warn.textContent = 'AI service is waiting for GEMINI_API_KEY in Settings > Secrets.';
      bodyEl.appendChild(warn);
    }

    // 2. Mode Tabs: Chat | Tools (10) | Quick Actions
    const tabs = document.createElement('div');
    tabs.className = 'sp-ai-tabs';
    for (const [key, label] of [
      ['chat', '💬 AI Chat'],
      ['tools', `✦ Tools (${tools.length})`],
      ['quick', '⚡ Quick Actions'],
    ]) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = `sp-ai-tab${aiState.activeTab === key ? ' is-active' : ''}`;
      tb.textContent = label;
      tb.addEventListener('click', () => {
        aiState.activeTab = key;
        aiState.error = '';
        renderAiDrawerBody(bodyEl, closeDrawer);
      });
      tabs.appendChild(tb);
    }
    bodyEl.appendChild(tabs);

    if (!isPaid) {
      const box = document.createElement('div');
      box.className = 'sp-ai-upgrade-box';
      const ut = document.createElement('div');
      ut.className = 'sp-ai-upgrade-title';
      ut.textContent = 'Unlock StayPilot AI Suite on Paid Plans';
      box.appendChild(ut);
      const ux = document.createElement('div');
      ux.className = 'sp-ai-upgrade-text';
      ux.textContent = 'Upgrade to Professional ($19/mo) for AI Chat, Page Insights, and 5 core tools — or Enterprise ($101/mo), Chain Scale ($599/mo), and Global Sovereign ($1,999/mo) for deeper reasoning, up to 100,000 monthly credits, portfolio forecasts, staff training builders, and boardroom memos.';
      box.appendChild(ux);
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'sp-ai-submit sp-ai-submit--upgrade';
      upBtn.textContent = 'View Paid Plans in Billing →';
      upBtn.addEventListener('click', () => {
        closeDrawer();
        window.location.hash = '#/billing';
      });
      box.appendChild(upBtn);
      bodyEl.appendChild(box);
      return;
    }

    // ---------- TAB 1: MULTI-TURN AI CHAT ----------
    if (aiState.activeTab === 'chat') {
      const wrap = document.createElement('div');
      wrap.className = 'sp-ai-chat-wrap';

      const pageKey = getCurrentAppPageKey();
      const pageMeta = AI_PAGE_META[pageKey] || AI_PAGE_META.dashboard;

      const msgList = document.createElement('div');
      msgList.className = 'sp-ai-chat-messages';

      if (!aiState.chatMessages.length) {
        const welcome = document.createElement('div');
        welcome.className = 'sp-ai-bubble sp-ai-bubble--assistant';
        const wm = document.createElement('div');
        wm.className = 'sp-ai-bubble-meta';
        wm.textContent = `StayPilot AI · Context: ${pageKey}`;
        welcome.appendChild(wm);
        const wp = document.createElement('div');
        wp.textContent = `Ask anything about your properties, bookings, pricing, revenue, expenses, staff tasks, or guest messages. I automatically read your live operational metrics.`;
        welcome.appendChild(wp);
        msgList.appendChild(welcome);

        const chips = document.createElement('div');
        chips.className = 'sp-ai-chip-row';
        for (const p of pageMeta.prompts) {
          const cb = document.createElement('button');
          cb.type = 'button';
          cb.className = 'sp-ai-chip';
          cb.textContent = p;
          cb.addEventListener('click', () => sendAiChatMessage(p, bodyEl, closeDrawer));
          chips.appendChild(cb);
        }
        msgList.appendChild(chips);
      } else {
        for (const m of aiState.chatMessages) {
          const b = document.createElement('div');
          b.className = `sp-ai-bubble sp-ai-bubble--${m.role}`;
          if (m.role === 'assistant') {
            const metaRow = document.createElement('div');
            metaRow.className = 'sp-ai-bubble-meta';
            const ml = document.createElement('span');
            ml.textContent = `StayPilot AI${m.meta ? ` · ${m.meta}` : ''}`;
            metaRow.appendChild(ml);
            const cp = document.createElement('button');
            cp.type = 'button';
            cp.className = 'sp-id-btn';
            cp.style.cssText = 'padding:2px 7px;font-size:10px;';
            cp.textContent = 'Copy';
            cp.addEventListener('click', () => {
              if (navigator.clipboard?.writeText) navigator.clipboard.writeText(m.text).catch(() => {});
              cp.textContent = 'Copied!';
              setTimeout(() => { cp.textContent = 'Copy'; }, 1400);
            });
            metaRow.appendChild(cp);
            b.appendChild(metaRow);
            const body = document.createElement('div');
            body.className = 'sp-ai-output-body';
            renderSafeFormattedText(body, m.text);
            if (m.isNew && !prefersReducedMotion) {
              m.isNew = false;
              applyStreamReveal(body);
            }
            b.appendChild(body);
          } else {
            b.textContent = m.text;
          }
          msgList.appendChild(b);
        }
        if (aiState.chatLoading) {
          msgList.appendChild(createAiThinkingIndicator('Thinking with live property metrics…', planKey));
        }
      }
      wrap.appendChild(msgList);

      if (aiState.error) {
        const errBox = document.createElement('div');
        errBox.className = 'sp-ai-error';
        errBox.textContent = aiState.error;
        wrap.appendChild(errBox);
      }

      const form = document.createElement('form');
      form.className = 'sp-ai-chat-form';
      const ta = document.createElement('textarea');
      ta.className = 'sp-ai-textarea';
      ta.style.minHeight = '70px';
      ta.maxLength = 2000;
      ta.placeholder = `Ask StayPilot AI about your ${pageKey}… (Enter to send, Shift+Enter for newline)`;
      ta.value = aiState.chatDraft;
      ta.addEventListener('input', () => { aiState.chatDraft = ta.value; });
      ta.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && !ev.shiftKey) {
          ev.preventDefault();
          if (!aiState.chatLoading) sendAiChatMessage(aiState.chatDraft, bodyEl, closeDrawer);
        }
      });
      form.appendChild(ta);

      const actRow = document.createElement('div');
      actRow.className = 'sp-ai-chat-actions';
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'sp-ai-inline-btn sp-ai-inline-btn--ghost';
      clearBtn.textContent = 'Clear chat';
      clearBtn.disabled = !aiState.chatMessages.length || aiState.chatLoading;
      clearBtn.addEventListener('click', () => {
        aiState.chatMessages = [];
        aiState.error = '';
        renderAiDrawerBody(bodyEl, closeDrawer);
      });
      const sendBtn = document.createElement('button');
      sendBtn.type = 'submit';
      sendBtn.className = 'sp-ai-submit';
      sendBtn.style.cssText = 'padding:8px 16px;width:auto;';
      sendBtn.disabled = aiState.chatLoading;
      sendBtn.textContent = aiState.chatLoading ? 'Sending…' : 'Send (1 cr)';
      actRow.appendChild(clearBtn);
      actRow.appendChild(sendBtn);
      form.appendChild(actRow);

      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        if (!aiState.chatLoading) sendAiChatMessage(aiState.chatDraft, bodyEl, closeDrawer);
      });
      wrap.appendChild(form);
      bodyEl.appendChild(wrap);
      return;
    }

    // ---------- TAB 3: QUICK ACTIONS ----------
    if (aiState.activeTab === 'quick') {
      const lbl = document.createElement('div');
      lbl.className = 'sp-ai-section-label';
      lbl.textContent = 'One-Click Hospitality Workflows';
      bodyEl.appendChild(lbl);

      const qGrid = document.createElement('div');
      qGrid.className = 'sp-ai-quick-grid';
      for (const qa of AI_QUICK_ACTIONS) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'sp-ai-quick-card';
        const t = document.createElement('div');
        t.className = 'sp-ai-quick-title';
        t.textContent = qa.title;
        const d = document.createElement('div');
        d.className = 'sp-ai-quick-desc';
        d.textContent = qa.desc;
        card.appendChild(t);
        card.appendChild(d);
        card.addEventListener('click', () => {
          if (qa.mode === 'chat') {
            aiState.activeTab = 'chat';
            sendAiChatMessage(qa.prompt, bodyEl, closeDrawer);
          } else {
            aiState.activeTab = 'tools';
            aiState.selectedTool = qa.tool;
            aiState.prompt = qa.prompt;
            renderAiDrawerBody(bodyEl, closeDrawer);
          }
        });
        qGrid.appendChild(card);
      }
      bodyEl.appendChild(qGrid);
      return;
    }

    // ---------- TAB 2: 10 AI TOOLS WITH CATEGORY FILTER ----------
    const filterRow = document.createElement('div');
    filterRow.className = 'sp-ai-filter-row';
    for (const [cat, label] of [
      ['all', 'All'],
      ['guest', 'Guest'],
      ['revenue', 'Revenue'],
      ['ops', 'Ops'],
      ['strategy', 'Strategy'],
    ]) {
      const fb = document.createElement('button');
      fb.type = 'button';
      fb.className = `sp-ai-filter-btn${aiState.toolCategory === cat ? ' is-active' : ''}`;
      fb.textContent = label;
      fb.addEventListener('click', () => {
        aiState.toolCategory = cat;
        renderAiDrawerBody(bodyEl, closeDrawer);
      });
      filterRow.appendChild(fb);
    }
    bodyEl.appendChild(filterRow);

    const visibleTools = tools.filter((t) => aiState.toolCategory === 'all' || (t.category || 'ops') === aiState.toolCategory);
    const grid = document.createElement('div');
    grid.className = 'sp-ai-tools';
    for (const tool of visibleTools) {
      const locked = isToolLocked(tool);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `sp-ai-tool-card${tool.id === activeTool.id ? ' is-selected' : ''}${locked ? ' is-locked' : ''}`;

      const head = document.createElement('div');
      head.className = 'sp-ai-tool-head';
      const title = document.createElement('span');
      title.textContent = tool.name;
      head.appendChild(title);

      const tag = document.createElement('span');
      tag.className = `sp-ai-mini-tag ${tool.minPlan === 'scale' ? 'sp-ai-mini-tag--scale' : tool.minPlan === 'enterprise' ? 'sp-ai-mini-tag--ent' : 'sp-ai-mini-tag--pro'}`;
      tag.textContent = locked ? (tool.minPlan === 'scale' ? 'SCALE 🔒' : 'ENT 🔒') : `${tool.creditCost} cr`;
      head.appendChild(tag);
      card.appendChild(head);

      const desc = document.createElement('div');
      desc.className = 'sp-ai-tool-desc';
      desc.textContent = tool.description;
      card.appendChild(desc);

      card.addEventListener('click', () => {
        aiState.selectedTool = tool.id;
        aiState.error = '';
        renderAiDrawerBody(bodyEl, closeDrawer);
      });
      grid.appendChild(card);
    }
    bodyEl.appendChild(grid);

    if (toolLockedForTier) {
      const box = document.createElement('div');
      box.className = 'sp-ai-upgrade-box';
      const ut = document.createElement('div');
      ut.className = 'sp-ai-upgrade-title';
      ut.textContent = activeTool.minPlan === 'scale'
        ? `Unlock ${activeTool.name} with Chain Scale or Global Sovereign`
        : `Unlock ${activeTool.name} with Enterprise+`;
      box.appendChild(ut);

      const ux = document.createElement('div');
      ux.className = 'sp-ai-upgrade-text';
      ux.textContent = activeTool.minPlan === 'scale'
        ? 'Chain Scale ($599/mo) and Global Sovereign ($1,999/mo) unlock Boardroom & Anomaly Memos, 25,000–100,000 monthly AI credits, and deep/xHigh reasoning depth.'
        : 'Enterprise unlocks multi-property portfolio context, enhanced reasoning, staff training builders, night-audit briefs, SOP builders, and downloadable reports.';
      box.appendChild(ux);

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'sp-ai-submit sp-ai-submit--upgrade';
      upBtn.textContent = 'Upgrade in Billing →';
      upBtn.addEventListener('click', () => {
        closeDrawer();
        window.location.hash = '#/billing';
      });
      box.appendChild(upBtn);
      bodyEl.appendChild(box);
      return;
    }

    const form = document.createElement('form');
    form.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

    const toneField = document.createElement('div');
    toneField.className = 'sp-ai-field';
    const toneLbl = document.createElement('label');
    toneLbl.className = 'sp-ai-label';
    toneLbl.textContent = 'Response Tone';
    toneField.appendChild(toneLbl);
    const toneSel = document.createElement('select');
    toneSel.className = 'sp-ai-select';
    for (const [val, label] of [
      ['professional', 'Professional'],
      ['warm', 'Warm & Hospitality'],
      ['concise', 'Concise & Actionable'],
      ['executive', 'Executive & Analytical'],
      ['luxurious', 'Boutique / Luxury'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      toneSel.appendChild(opt);
    }
    toneSel.value = aiState.tone;
    toneSel.addEventListener('change', () => { aiState.tone = toneSel.value; });
    toneField.appendChild(toneSel);
    form.appendChild(toneField);

    const reqField = document.createElement('div');
    reqField.className = 'sp-ai-field';
    const reqLbl = document.createElement('label');
    reqLbl.className = 'sp-ai-label';
    reqLbl.textContent = `${activeTool.name} — Scenario or Goal`;
    reqField.appendChild(reqLbl);
    const textarea = document.createElement('textarea');
    textarea.className = 'sp-ai-textarea';
    textarea.maxLength = 3000;
    textarea.placeholder = activeTool.placeholder || 'Describe what you need help with...';
    textarea.value = aiState.prompt;
    textarea.addEventListener('input', () => { aiState.prompt = textarea.value; });
    reqField.appendChild(textarea);
    form.appendChild(reqField);

    if (isEnt) {
      const customField = document.createElement('div');
      customField.className = 'sp-ai-field';
      const cLbl = document.createElement('label');
      cLbl.className = 'sp-ai-label';
      cLbl.textContent = 'Brand / Policy Instructions (Enterprise+ Exclusive · Optional)';
      customField.appendChild(cLbl);
      const cInput = document.createElement('input');
      cInput.type = 'text';
      cInput.className = 'sp-ai-input';
      cInput.maxLength = 1000;
      cInput.placeholder = 'e.g. Always prioritize direct-booking perks; maintain 15-min VIP escalation SLA.';
      cInput.value = aiState.customInstructions;
      cInput.addEventListener('input', () => { aiState.customInstructions = cInput.value; });
      customField.appendChild(cInput);
      form.appendChild(customField);
    }

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'sp-ai-submit';
    submitBtn.disabled = aiState.loading;
    submitBtn.textContent = aiState.loading
      ? 'Generating…'
      : `Run ${activeTool.name} (${activeTool.creditCost} credit${activeTool.creditCost > 1 ? 's' : ''})`;
    form.appendChild(submitBtn);

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const prompt = aiState.prompt.trim();
      if (!prompt) {
        aiState.error = 'Please describe your scenario or request first.';
        renderAiDrawerBody(bodyEl, closeDrawer);
        return;
      }
      const token = getAuthToken();
      if (!token) {
        aiState.error = 'Please sign in to run AI Copilot.';
        renderAiDrawerBody(bodyEl, closeDrawer);
        return;
      }
      aiState.loading = true;
      aiState.error = '';
      renderAiDrawerBody(bodyEl, closeDrawer);

      try {
        const res = await fetch('/api/ai/copilot', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tool: activeTool.id,
            prompt,
            tone: aiState.tone,
            propertyName: getActivePropertyLabel(),
            customInstructions: isEnt ? aiState.customInstructions : '',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          aiState.error = data.error || `Request failed (${res.status}).`;
        } else {
          aiState.lastOutput = data;
          if (aiState.status) {
            aiState.status.creditsUsed = data.creditsUsed;
            aiState.status.creditsRemaining = data.creditsRemaining;
            aiState.status.creditsLimit = data.creditsLimit;
          }
        }
      } catch {
        aiState.error = 'Network error while contacting AI Copilot. Please try again.';
      } finally {
        aiState.loading = false;
        renderAiDrawerBody(bodyEl, closeDrawer);
      }
    });

    bodyEl.appendChild(form);

    if (aiState.error) {
      const errBox = document.createElement('div');
      errBox.className = 'sp-ai-error';
      errBox.textContent = aiState.error;
      bodyEl.appendChild(errBox);
    }

    if (aiState.lastOutput && aiState.lastOutput.output) {
      const out = aiState.lastOutput;
      const card = document.createElement('div');
      card.className = 'sp-ai-output';

      const head = document.createElement('div');
      head.className = 'sp-ai-output-head';
      const label = document.createElement('span');
      label.textContent = `${out.toolName} · ${out.planName} (${out.reasoningDepth || 'fast'})`;
      head.appendChild(label);

      const actions = document.createElement('div');
      actions.className = 'sp-ai-output-actions';
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'sp-id-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', () => {
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(out.output).catch(() => {});
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1500);
      });
      actions.appendChild(copyBtn);

      if (isEnt) {
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'sp-id-btn sp-id-btn--primary';
        dlBtn.textContent = 'Download .md';
        dlBtn.addEventListener('click', () => downloadAiReport(out.toolName, out.output));
        actions.appendChild(dlBtn);
      }
      head.appendChild(actions);
      card.appendChild(head);

      const content = document.createElement('div');
      content.className = 'sp-ai-output-body';
      renderSafeFormattedText(content, out.output);
      card.appendChild(content);
      bodyEl.appendChild(card);
    }
  }

  function openAiCopilot() {
    const existing = document.querySelector('.sp-ai-backdrop');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-ai-backdrop';

    const panel = document.createElement('div');
    panel.className = 'sp-ai-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'StayPilot AI Copilot');

    const head = document.createElement('div');
    head.className = 'sp-ai-head';
    const headLeft = document.createElement('div');
    const headTitle = document.createElement('div');
    headTitle.className = 'sp-ai-head-title';
    headTitle.textContent = '✦ StayPilot AI Suite';
    const headSub = document.createElement('div');
    headSub.className = 'sp-ai-head-sub';
    headSub.textContent = 'Multi-turn Chat · 10 AI Tools · Quick Workflows · Scales by Plan';
    headLeft.appendChild(headTitle);
    headLeft.appendChild(headSub);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-ai-close';
    closeBtn.setAttribute('aria-label', 'Close AI Copilot');
    closeBtn.textContent = '×';
    head.appendChild(headLeft);
    head.appendChild(closeBtn);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'sp-ai-body';

    panel.appendChild(head);
    panel.appendChild(bodyEl);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    const closeDrawer = () => backdrop.remove();
    closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeDrawer();
    });

    aiState.error = '';
    renderAiDrawerBody(bodyEl, closeDrawer);
    fetchAiStatus().then(() => {
      if (document.body.contains(backdrop)) {
        renderAiDrawerBody(bodyEl, closeDrawer);
      }
    });
  }

  window.__spOpenAiCopilot = openAiCopilot;

  // ---------- Ultra-Premium Plans ($599 Chain Scale & $1,999 Global Sovereign) ----------
  const PREMIUM_PLANS_CLIENT = [
    {
      key: 'scale',
      name: 'Chain Scale',
      ribbon: '▲ Regional Chains · 5× AI',
      price: '$599',
      period: '/ month · $479/mo annual',
      meta: '25,000 AI credits/mo · Forecasting & Cohort Stats',
      desc: 'High-volume revenue & operations command center for hotel chains, resort groups & 25–100+ property operators.',
      features: [
        'Everything in Enterprise (unlimited properties, rooms & staff)',
        '25,000 monthly AI credits with Deep Reasoning priority',
        '30/60/90-day revenue scenarios (Conservative / Base / Upside)',
        'Booking lead-time cohorts & OTA commission savings calculator',
        'Multi-property performance ranking & efficiency scoring',
        'Automated OTA rate-parity monitoring & consolidated group P&L',
        'Bi-directional ERP / accounting sync & 10-minute priority SLA',
      ],
    },
    {
      key: 'sovereign',
      name: 'Global Sovereign',
      ribbon: '♛ Flagship · Boardroom Suite',
      price: '$1,999',
      period: '/ month · $1,599/mo annual',
      meta: '100,000 AI credits/mo · Anomaly & Health Index',
      desc: 'Institutional global hospitality suite with automated anomaly detection, boardroom reporting & dedicated war-room SLA.',
      features: [
        'Everything in Chain Scale (25× Enterprise AI headroom)',
        '100,000 monthly AI credits + custom prompt & policy governance',
        'Automated Risk & Anomaly Detection Engine (AR, costs, cancellations)',
        'Executive Portfolio Health Index (0–100 score) & concentration risk',
        'One-click Owner & Investor Boardroom report exports (.md & .csv)',
        'White-label native guest app & multi-entity treasury payouts',
        'SOC-2 audit log packs, data residency & 5-min 24/7 war-room SLA',
      ],
    },
  ];

  function showToastMessage(msg) {
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    toast.style.cssText =
      'position:fixed;bottom:82px;right:20px;z-index:10035;padding:11px 16px;border-radius:10px;background:#0b192c;color:#f8fafc;border:1px solid rgba(45,212,191,0.55);font-size:12.5px;font-weight:600;box-shadow:0 16px 36px -12px rgba(0,0,0,0.45);';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3600);
  }

  function syncPremiumPlanCards(activePlanKey) {
    const banner = document.querySelector('.sp-active-tier-banner');
    if (banner) {
      if (activePlanKey === 'scale' || activePlanKey === 'sovereign') {
        banner.hidden = false;
        const plan = PREMIUM_PLANS_CLIENT.find((p) => p.key === activePlanKey);
        const text = banner.querySelector('[data-sp-banner-text]');
        if (text && plan) {
          text.textContent = `Active Plan: ${plan.name} (${plan.price}/mo) — ${plan.meta}.`;
        }
      } else {
        banner.hidden = true;
      }
    }
    document.querySelectorAll('.sp-premium-card').forEach((card) => {
      const key = card.dataset.spPlanKey;
      const btn = card.querySelector('.sp-premium-cta');
      if (!btn) return;
      const isActive = key === activePlanKey;
      btn.disabled = isActive;
      btn.textContent = isActive
        ? 'Active Plan ✓'
        : card.dataset.spIsBilling === '1'
          ? `Switch to ${card.dataset.spPlanName}`
          : `Choose ${card.dataset.spPlanName} →`;
    });
  }

  async function switchPlan(planKey, btn) {
    const token = getAuthToken();
    if (!token) {
      window.location.hash = '#/signup';
      return;
    }
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Switching plan…';
    try {
      const res = await fetch('/api/plans/switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToastMessage(data.error || 'Could not switch plan.');
        btn.disabled = false;
        btn.textContent = prevText;
        return;
      }
      if (aiState.status) {
        aiState.status.planKey = data.planKey;
        aiState.status.planName = data.planName;
        aiState.status.creditsLimit = data.creditsLimit;
        aiState.status.creditsRemaining = Math.max(0, data.creditsLimit - (aiState.status.creditsUsed || 0));
      }
      updateAiTriggerBadge(data.planKey);
      syncPremiumPlanCards(data.planKey);
      showToastMessage(data.message || `Switched to ${data.planName}!`);
      fetchAiStatus();
    } catch {
      showToastMessage('Network error while switching plan.');
      btn.disabled = false;
      btn.textContent = prevText;
    }
  }

  function buildPremiumPlansSection(isBilling) {
    const section = document.createElement('div');
    section.className = `sp-premium-section${isBilling ? ' sp-premium-section--billing' : ''}`;
    section.dataset.spInjected = '1';
    section.dataset.spPremium = isBilling ? 'billing' : 'landing';

    if (isBilling) {
      const banner = document.createElement('div');
      banner.className = 'sp-active-tier-banner';
      banner.hidden = !(aiState.lastBadgePlan === 'scale' || aiState.lastBadgePlan === 'sovereign');
      const bt = document.createElement('strong');
      bt.dataset.spBannerText = '1';
      bt.textContent = '';
      banner.appendChild(bt);
      const bActions = document.createElement('div');
      bActions.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'sp-id-btn sp-id-btn--primary';
      sBtn.textContent = 'Open Exec Stats';
      sBtn.addEventListener('click', openExecStats);
      const aBtn = document.createElement('button');
      aBtn.type = 'button';
      aBtn.className = 'sp-id-btn';
      aBtn.textContent = 'Open AI Copilot';
      aBtn.addEventListener('click', openAiCopilot);
      bActions.appendChild(sBtn);
      bActions.appendChild(aBtn);
      banner.appendChild(bActions);
      section.appendChild(banner);
    }

    const head = document.createElement('div');
    head.className = 'sp-premium-header';
    const hl = document.createElement('div');
    const ht = document.createElement('div');
    ht.className = 'sp-premium-title';
    ht.textContent = 'Scale & Institutional Plans (Up to $1,999/mo)';
    const hs = document.createElement('div');
    hs.className = 'sp-premium-sub';
    hs.textContent = 'Built for multi-city chains, luxury groups & portfolio owners needing forecasting, anomaly detection & massive AI headroom.';
    hl.appendChild(ht);
    hl.appendChild(hs);
    head.appendChild(hl);
    section.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'sp-premium-grid';

    for (const plan of PREMIUM_PLANS_CLIENT) {
      const card = document.createElement('div');
      card.className = `sp-premium-card sp-premium-card--${plan.key}`;
      card.dataset.spPlanKey = plan.key;
      card.dataset.spPlanName = plan.name;
      card.dataset.spIsBilling = isBilling ? '1' : '0';

      const ribbon = document.createElement('div');
      ribbon.className = `sp-premium-ribbon sp-premium-ribbon--${plan.key}`;
      ribbon.textContent = plan.ribbon;
      card.appendChild(ribbon);

      const top = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'sp-premium-name';
      name.textContent = plan.name;
      top.appendChild(name);

      const desc = document.createElement('div');
      desc.className = 'sp-premium-desc';
      desc.textContent = plan.desc;
      top.appendChild(desc);

      const prow = document.createElement('div');
      prow.className = 'sp-premium-price-row';
      const price = document.createElement('span');
      price.className = 'sp-premium-price';
      price.textContent = plan.price;
      const per = document.createElement('span');
      per.className = 'sp-premium-period';
      per.textContent = plan.period;
      prow.appendChild(price);
      prow.appendChild(per);
      top.appendChild(prow);

      const meta = document.createElement('div');
      meta.className = 'sp-premium-meta';
      meta.textContent = plan.meta;
      top.appendChild(meta);

      const ul = document.createElement('ul');
      ul.className = 'sp-premium-list';
      for (const feat of plan.features) {
        const li = document.createElement('li');
        const ck = document.createElement('span');
        ck.className = 'sp-premium-check';
        ck.textContent = '✓';
        const tx = document.createElement('span');
        tx.textContent = feat;
        li.appendChild(ck);
        li.appendChild(tx);
        ul.appendChild(li);
      }
      top.appendChild(ul);
      card.appendChild(top);

      const cta = document.createElement('button');
      cta.type = 'button';
      cta.className = `sp-premium-cta sp-premium-cta--${plan.key}`;
      const isActive = aiState.lastBadgePlan === plan.key;
      cta.disabled = isActive;
      cta.textContent = isActive
        ? 'Active Plan ✓'
        : isBilling
          ? `Switch to ${plan.name}`
          : `Choose ${plan.name} →`;
      cta.addEventListener('click', () => {
        if (isBilling) {
          switchPlan(plan.key, cta);
        } else {
          window.location.hash = getAuthToken() ? '#/billing' : '#/signup';
        }
      });
      card.appendChild(cta);
      grid.appendChild(card);
    }

    section.appendChild(grid);
    if (aiState.lastBadgePlan) {
      setTimeout(() => syncPremiumPlanCards(aiState.lastBadgePlan), 0);
    }
    return section;
  }

  // ---------- Advanced Statistics & Executive Analytics Suite ----------
  function fmtMoney(currency, val) {
    const num = Number(val) || 0;
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD',
        maximumFractionDigits: num >= 1000 ? 0 : 2,
      }).format(num);
    } catch {
      return `${currency || 'USD'} ${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    }
  }

  function addKpi(grid, label, value, sub, gold) {
    const c = document.createElement('div');
    c.className = `sp-kpi-card${gold ? ' sp-kpi-card--gold' : ''}`;
    const l = document.createElement('div');
    l.className = 'sp-kpi-label';
    l.textContent = label;
    const v = document.createElement('div');
    v.className = 'sp-kpi-value';
    v.textContent = value;
    c.appendChild(l);
    c.appendChild(v);
    if (sub) {
      const s = document.createElement('div');
      s.className = 'sp-kpi-sub';
      s.textContent = sub;
      c.appendChild(s);
    }
    grid.appendChild(c);
  }

  function addBarList(container, items, fillClass, labelFn, valueFn) {
    if (!items || !items.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:11.5px;color:#64748b;';
      empty.textContent = 'No records yet — add bookings or expenses to populate live stats.';
      container.appendChild(empty);
      return;
    }
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'sp-bar-row';
      const meta = document.createElement('div');
      meta.className = 'sp-bar-meta';
      const left = document.createElement('span');
      left.style.fontWeight = '600';
      left.textContent = labelFn(item);
      const right = document.createElement('span');
      right.textContent = valueFn(item);
      meta.appendChild(left);
      meta.appendChild(right);
      const track = document.createElement('div');
      track.className = 'sp-bar-track';
      const fill = document.createElement('div');
      fill.className = `sp-bar-fill${fillClass ? ` ${fillClass}` : ''}`;
      fill.style.width = `${Math.max(2, Math.min(100, Number(item.sharePct || 0)))}%`;
      track.appendChild(fill);
      row.appendChild(meta);
      row.appendChild(track);
      container.appendChild(row);
    }
  }

  function makeLockedTeaser(text, targetPlanLabel, closeDrawer) {
    const box = document.createElement('div');
    box.className = 'sp-locked-preview';
    const msg = document.createElement('span');
    msg.textContent = text;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sp-id-btn sp-id-btn--primary';
    btn.textContent = `Unlock on ${targetPlanLabel} →`;
    btn.addEventListener('click', () => {
      closeDrawer();
      window.location.hash = '#/billing';
    });
    box.appendChild(msg);
    box.appendChild(btn);
    return box;
  }

  function exportStatsCsv(data) {
    const rows = [
      ['Metric', 'Value'],
      ['Organization', data.orgName || ''],
      ['Plan Tier', data.planName || ''],
      ['Scope', data.scopeLabel || ''],
      ['Currency', data.currency || 'USD'],
      ['Gross Revenue', data.core?.grossRevenue ?? 0],
      ['Collected Revenue', data.core?.collectedRevenue ?? 0],
      ['Balance Due', data.core?.balanceDue ?? 0],
      ['Expenses', data.core?.totalExpenses ?? 0],
      ['Net Profit', data.core?.netProfit ?? 0],
      ['Net Margin %', data.core?.netMargin ?? 0],
      ['ADR', data.core?.adr ?? 0],
      ['RevPAR', data.core?.revpar ?? 0],
      ['Occupancy %', data.core?.occupancyRate ?? 0],
    ];
    if (data.enterprise) {
      rows.push(
        ['GOPPAR', data.enterprise.goppar],
        ['Cancellation Rate %', data.enterprise.cancellationRate],
        ['Avg Length of Stay', data.enterprise.alos],
        ['Repeat Guest Rate %', data.enterprise.repeatGuestRate],
        ['Task Completion %', data.enterprise.taskCompletionRate]
      );
    }
    if (data.sovereign) {
      rows.push(
        ['Executive Health Index', `${data.sovereign.healthIndex}/100`],
        ['Channel Concentration Risk', data.sovereign.concentrationRisk]
      );
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staypilot-executive-stats-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportBoardroomMd(data) {
    const lines = [
      `# StayPilot Executive Boardroom Report — ${data.orgName || ''}`,
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      `Plan Tier: ${data.planName}`,
      `Scope: ${data.scopeLabel}`,
      '',
      '## Executive Summary',
      data.sovereign?.boardroomNarrative || '',
      '',
      '## Core Financial KPIs',
      `- Gross Revenue: ${fmtMoney(data.currency, data.core?.grossRevenue)}`,
      `- Net Profit: ${fmtMoney(data.currency, data.core?.netProfit)} (${data.core?.netMargin}% margin)`,
      `- Occupancy Rate: ${data.core?.occupancyRate}% | ADR: ${fmtMoney(data.currency, data.core?.adr)} | RevPAR: ${fmtMoney(data.currency, data.core?.revpar)}`,
      `- GOPPAR: ${fmtMoney(data.currency, data.enterprise?.goppar)} | Cancellation Rate: ${data.enterprise?.cancellationRate}%`,
      '',
      '## Risk & Anomaly Flags',
      ...(data.sovereign?.anomalies || []).map((a) => `- [${a.severity.toUpperCase()}] ${a.title}: ${a.detail}`),
    ];
    downloadAiReport('boardroom-report', lines.join('\n'));
  }

  function renderExecStatsBody(bodyEl, payload, errorMsg, closeDrawer) {
    bodyEl.textContent = '';

    if (errorMsg) {
      const box = document.createElement('div');
      box.className = 'sp-ai-upgrade-box';
      const t = document.createElement('div');
      t.className = 'sp-ai-upgrade-title';
      t.textContent = 'Unlock Advanced Statistics & Executive Analytics';
      const p = document.createElement('div');
      p.className = 'sp-ai-upgrade-text';
      p.textContent = `${errorMsg} Upgrade progressively across Professional (ADR/RevPAR/Mix), Enterprise (Portfolio Benchmarking & GOPPAR), Chain Scale (30/60/90d Forecasting & Cohorts), and Global Sovereign (Health Index & Anomaly Detection).`;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp-ai-submit sp-ai-submit--upgrade';
      b.textContent = 'View Plans in Billing →';
      b.addEventListener('click', () => {
        closeDrawer();
        window.location.hash = '#/billing';
      });
      box.appendChild(t);
      box.appendChild(p);
      box.appendChild(b);
      bodyEl.appendChild(box);
      return;
    }

    if (!payload) {
      const ld = document.createElement('div');
      ld.style.cssText = 'font-size:13px;color:#64748b;padding:24px 0;text-align:center;';
      ld.textContent = 'Calculating live statistics from your properties…';
      bodyEl.appendChild(ld);
      return;
    }

    const tier = payload.statsTier || 0;
    const cur = payload.currency || 'USD';

    // Header status bar
    const topBar = document.createElement('div');
    topBar.className = 'sp-ai-status-bar';
    const r = document.createElement('div');
    r.className = 'sp-ai-status-row';
    const pill = document.createElement('span');
    pill.className = `sp-ai-tier-pill sp-ai-tier-pill--${payload.planKey}`;
    pill.textContent = `${payload.planName} · Tier ${tier}/4 Analytics`;
    const scope = document.createElement('span');
    scope.style.cssText = 'font-size:11.5px;font-weight:600;color:#64748b;';
    scope.textContent = payload.scopeLabel || '';
    r.appendChild(pill);
    r.appendChild(scope);

    if (tier >= 2) {
      const acts = document.createElement('div');
      acts.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      const csvBtn = document.createElement('button');
      csvBtn.type = 'button';
      csvBtn.className = 'sp-id-btn';
      csvBtn.textContent = 'Export CSV';
      csvBtn.addEventListener('click', () => exportStatsCsv(payload));
      acts.appendChild(csvBtn);
      if (tier >= 4) {
        const mdBtn = document.createElement('button');
        mdBtn.type = 'button';
        mdBtn.className = 'sp-id-btn sp-id-btn--primary';
        mdBtn.textContent = 'Boardroom .md';
        mdBtn.addEventListener('click', () => exportBoardroomMd(payload));
        acts.appendChild(mdBtn);
      }
      r.appendChild(acts);
    }
    topBar.appendChild(r);
    bodyEl.appendChild(topBar);

    // Tier 4 Banner: Executive Health Index (Global Sovereign)
    if (payload.sovereign) {
      const g = document.createElement('div');
      g.className = 'sp-health-gauge';
      const ring = document.createElement('div');
      ring.className = 'sp-health-ring';
      ring.textContent = String(payload.sovereign.healthIndex);
      const info = document.createElement('div');
      const gt = document.createElement('div');
      gt.style.cssText = 'font-size:14px;font-weight:800;color:#fde047;';
      gt.textContent = `Executive Portfolio Health Index · ${payload.sovereign.healthBand}`;
      const gs = document.createElement('div');
      gs.style.cssText = 'font-size:12px;color:#cbd5e1;margin-top:3px;line-height:1.4;';
      gs.textContent = payload.sovereign.boardroomNarrative;
      info.appendChild(gt);
      info.appendChild(gs);
      g.appendChild(ring);
      g.appendChild(info);
      bodyEl.appendChild(g);
    }

    // TIER 1: Core Financial & Yield KPIs (Professional+)
    const core = payload.core;
    const sec1 = document.createElement('div');
    sec1.className = 'sp-stat-section';
    const sh1 = document.createElement('div');
    sh1.className = 'sp-stat-section-title';
    sh1.textContent = 'Tier 1 · Core Revenue, Yield & Cash Flow (Professional+)';
    sec1.appendChild(sh1);

    const kpi1 = document.createElement('div');
    kpi1.className = 'sp-kpi-grid';
    addKpi(kpi1, 'Gross Revenue', fmtMoney(cur, core.grossRevenue), `${core.activeBookings} active bookings`);
    addKpi(kpi1, 'Net Profit', fmtMoney(cur, core.netProfit), `${core.netMargin}% net margin`);
    addKpi(kpi1, 'Collection Rate', `${core.collectionRate}%`, `${fmtMoney(cur, core.balanceDue)} balance due`);
    addKpi(kpi1, 'ADR', fmtMoney(cur, core.adr), 'Avg daily rate');
    addKpi(kpi1, 'RevPAR', fmtMoney(cur, core.revpar), 'Revenue per avail room');
    addKpi(kpi1, 'Occupancy (30d)', `${core.occupancyRate}%`, `${core.totalRoomNights} nights / ${core.totalRooms} rooms`);
    sec1.appendChild(kpi1);

    const chTitle = document.createElement('div');
    chTitle.className = 'sp-ai-section-label';
    chTitle.textContent = 'Booking Channel Mix';
    sec1.appendChild(chTitle);
    addBarList(sec1, core.channelMix, '', (c) => `${c.channel.toUpperCase()} (${c.bookings})`, (c) => `${fmtMoney(cur, c.revenue)} · ${c.sharePct}%`);

    const exTitle = document.createElement('div');
    exTitle.className = 'sp-ai-section-label';
    exTitle.textContent = 'Operating Expense Breakdown';
    sec1.appendChild(exTitle);
    addBarList(sec1, core.expenseBreakdown, 'sp-bar-fill--indigo', (e) => e.category, (e) => `${fmtMoney(cur, e.amount)} · ${e.sharePct}%`);
    bodyEl.appendChild(sec1);

    // TIER 2: Enterprise Portfolio, Loyalty & Operations
    if (payload.enterprise) {
      const ent = payload.enterprise;
      const sec2 = document.createElement('div');
      sec2.className = 'sp-stat-section';
      const sh2 = document.createElement('div');
      sh2.className = 'sp-stat-section-title';
      sh2.textContent = 'Tier 2 · Portfolio Benchmarking, Loyalty & Ops SLAs (Enterprise+)';
      sec2.appendChild(sh2);

      const kpi2 = document.createElement('div');
      kpi2.className = 'sp-kpi-grid';
      addKpi(kpi2, 'GOPPAR', fmtMoney(cur, ent.goppar), 'Profit per avail room');
      addKpi(kpi2, 'Cancellation Rate', `${ent.cancellationRate}%`, 'Incl. no-shows');
      addKpi(kpi2, 'Avg Length of Stay', `${ent.alos} nts`, 'Per active booking');
      addKpi(kpi2, 'Repeat Guest Rate', `${ent.repeatGuestRate}%`, `${ent.repeatGuests} repeat / ${ent.totalGuests} total`);
      addKpi(kpi2, 'Task Completion', `${ent.taskCompletionRate}%`, `${ent.tasksCompleted}/${ent.tasksTotal} done`);
      addKpi(kpi2, 'Open Maintenance', String(ent.openMaintenance), `${ent.urgentMaintenance} high/critical`);
      sec2.appendChild(kpi2);

      if (ent.propertyBenchmark?.length) {
        const wrap = document.createElement('div');
        wrap.className = 'sp-stat-table-wrap';
        const tbl = document.createElement('table');
        tbl.className = 'sp-stat-table';
        const thead = document.createElement('thead');
        const trH = document.createElement('tr');
        for (const h of ['Property', 'Rooms', 'Occ %', 'ADR', 'RevPAR', 'Revenue', 'Cancel %']) {
          const th = document.createElement('th');
          th.textContent = h;
          trH.appendChild(th);
        }
        thead.appendChild(trH);
        tbl.appendChild(thead);
        const tbody = document.createElement('tbody');
        for (const p of ent.propertyBenchmark) {
          const tr = document.createElement('tr');
          for (const val of [p.name, String(p.rooms), `${p.occupancyRate}%`, fmtMoney(cur, p.adr), fmtMoney(cur, p.revpar), fmtMoney(cur, p.revenue), `${p.cancellationRate}%`]) {
            const td = document.createElement('td');
            td.textContent = val;
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        wrap.appendChild(tbl);
        sec2.appendChild(wrap);
      }
      bodyEl.appendChild(sec2);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 GOPPAR, Cancellation & Repeat Guest Rates, Ops SLAs, CSV Export & Multi-Property Benchmarking.', 'Enterprise ($101/mo)', closeDrawer));
    }

    // TIER 3: Chain Scale Forecasting, Lead-Time Cohorts & Commission Savings
    if (payload.scale) {
      const sc = payload.scale;
      const sec3 = document.createElement('div');
      sec3.className = 'sp-stat-section';
      const sh3 = document.createElement('div');
      sh3.className = 'sp-stat-section-title';
      sh3.textContent = 'Tier 3 · 30/60/90-Day Forecast, Cohorts & Commission Savings (Chain Scale+)';
      sec3.appendChild(sh3);

      const kpi3 = document.createElement('div');
      kpi3.className = 'sp-kpi-grid';
      addKpi(kpi3, 'Direct Revenue', fmtMoney(cur, sc.directRevenue), '0% commission');
      addKpi(kpi3, 'Est. OTA Commission', fmtMoney(cur, sc.estimatedOtaCommissionPaid), 'At 15% benchmark');
      addKpi(kpi3, '20% Shift Upside', fmtMoney(cur, sc.potentialSavingsAt20PctShift), 'Annualized savings lever', true);
      sec3.appendChild(kpi3);

      const fWrap = document.createElement('div');
      fWrap.className = 'sp-stat-table-wrap';
      const fTbl = document.createElement('table');
      fTbl.className = 'sp-stat-table';
      const fHead = document.createElement('thead');
      const fHr = document.createElement('tr');
      for (const h of ['Horizon', 'Conservative (-10%)', 'Base Run-Rate', 'Upside (+18%)', 'Est. Net (Base)']) {
        const th = document.createElement('th');
        th.textContent = h;
        fHr.appendChild(th);
      }
      fHead.appendChild(fHr);
      fTbl.appendChild(fHead);
      const fBody = document.createElement('tbody');
      for (const f of sc.forecasts) {
        const tr = document.createElement('tr');
        for (const v of [`${f.horizonDays} Days`, fmtMoney(cur, f.conservative), fmtMoney(cur, f.base), fmtMoney(cur, f.upside), fmtMoney(cur, f.expectedNetBase)]) {
          const td = document.createElement('td');
          td.textContent = v;
          tr.appendChild(td);
        }
        fBody.appendChild(tr);
      }
      fTbl.appendChild(fBody);
      fWrap.appendChild(fTbl);
      sec3.appendChild(fWrap);

      const lb = sc.leadTimeBuckets || {};
      const lbTotal = Math.max(1, (lb.sameDay || 0) + (lb.days1to7 || 0) + (lb.days8to30 || 0) + (lb.days31Plus || 0));
      const lbItems = [
        { label: 'Same-day', count: lb.sameDay || 0, sharePct: Math.round(((lb.sameDay || 0) / lbTotal) * 100) },
        { label: '1–7 days', count: lb.days1to7 || 0, sharePct: Math.round(((lb.days1to7 || 0) / lbTotal) * 100) },
        { label: '8–30 days', count: lb.days8to30 || 0, sharePct: Math.round(((lb.days8to30 || 0) / lbTotal) * 100) },
        { label: '31+ days', count: lb.days31Plus || 0, sharePct: Math.round(((lb.days31Plus || 0) / lbTotal) * 100) },
      ];
      const lbTitle = document.createElement('div');
      lbTitle.className = 'sp-ai-section-label';
      lbTitle.textContent = 'Booking Lead-Time Cohort';
      sec3.appendChild(lbTitle);
      addBarList(sec3, lbItems, 'sp-bar-fill--gold', (x) => x.label, (x) => `${x.count} bookings (${x.sharePct}%)`);

      if (Array.isArray(sc.propertyRanking) && sc.propertyRanking.length > 0) {
        const rTitle = document.createElement('div');
        rTitle.className = 'sp-ai-section-label';
        rTitle.textContent = 'Multi-Property Efficiency Ranking';
        sec3.appendChild(rTitle);

        const rWrap = document.createElement('div');
        rWrap.className = 'sp-stat-table-wrap';
        const rTbl = document.createElement('table');
        rTbl.className = 'sp-stat-table';
        const rHead = document.createElement('thead');
        const rHr = document.createElement('tr');
        for (const h of ['Rank', 'Property', 'Score', 'Occupancy', 'Net Profit', 'Cancel %']) {
          const th = document.createElement('th');
          th.textContent = h;
          rHr.appendChild(th);
        }
        rHead.appendChild(rHr);
        rTbl.appendChild(rHead);
        const rBody = document.createElement('tbody');
        sc.propertyRanking.forEach((p, idx) => {
          const tr = document.createElement('tr');
          for (const v of [
            `#${idx + 1}`,
            p.name,
            `${p.efficiencyScore}/100`,
            `${p.occupancyRate}%`,
            fmtMoney(cur, p.netProfit),
            `${p.cancellationRate}%`,
          ]) {
            const td = document.createElement('td');
            td.textContent = v;
            tr.appendChild(td);
          }
          rBody.appendChild(tr);
        });
        rTbl.appendChild(rBody);
        rWrap.appendChild(rTbl);
        sec3.appendChild(rWrap);
      }

      bodyEl.appendChild(sec3);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 30/60/90-Day Revenue Forecasts, Lead-Time Cohorts, OTA Commission Savings & Efficiency Ranking.', 'Chain Scale ($599/mo)', closeDrawer));
    }

    // TIER 4: Global Sovereign Anomaly Detection & Concentration Risk
    if (payload.sovereign) {
      const sv = payload.sovereign;
      const sec4 = document.createElement('div');
      sec4.className = 'sp-stat-section';
      const sh4 = document.createElement('div');
      sh4.className = 'sp-stat-section-title';
      sh4.textContent = `Tier 4 · Risk & Anomaly Detection Engine (Concentration: ${sv.concentrationRisk} · ${sv.channelConcentrationIndex})`;
      sec4.appendChild(sh4);
      for (const a of sv.anomalies || []) {
        const card = document.createElement('div');
        card.className = `sp-anomaly-card sp-anomaly-card--${a.severity}`;
        const st = document.createElement('strong');
        st.textContent = `[${a.severity.toUpperCase()}] ${a.title}: `;
        card.appendChild(st);
        card.appendChild(document.createTextNode(a.detail));
        sec4.appendChild(card);
      }
      bodyEl.appendChild(sec4);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 Executive Health Index (0–100), Channel Concentration Risk, Automated Anomaly Detection & Boardroom .md Exports.', 'Global Sovereign ($1,999/mo)', closeDrawer));
    }
  }

  function openExecStats() {
    const existing = document.querySelector('.sp-ai-backdrop');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-ai-backdrop sp-stats-backdrop';

    const panel = document.createElement('div');
    panel.className = 'sp-ai-panel sp-stats-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'StayPilot Executive Statistics');

    const head = document.createElement('div');
    head.className = 'sp-ai-head';
    const hl = document.createElement('div');
    const ht = document.createElement('div');
    ht.className = 'sp-ai-head-title';
    ht.textContent = '📊 Executive Statistics Suite';
    const hs = document.createElement('div');
    hs.className = 'sp-ai-head-sub';
    hs.textContent = 'Live portfolio analytics scaling from Professional to Global Sovereign';
    hl.appendChild(ht);
    hl.appendChild(hs);
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-ai-close';
    closeBtn.setAttribute('aria-label', 'Close Executive Statistics');
    closeBtn.textContent = '×';
    head.appendChild(hl);
    head.appendChild(closeBtn);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'sp-ai-body';

    panel.appendChild(head);
    panel.appendChild(bodyEl);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    const closeDrawer = () => backdrop.remove();
    closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeDrawer();
    });

    const token = getAuthToken();
    if (!token) {
      renderExecStatsBody(bodyEl, null, 'Please sign in to access Executive Statistics.', closeDrawer);
      return;
    }

    renderExecStatsBody(bodyEl, null, '', closeDrawer);
    fetch('/api/analytics/executive', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!document.body.contains(backdrop)) return;
        if (!res.ok) {
          renderExecStatsBody(bodyEl, null, data.error || 'Upgrade required to unlock Executive Statistics.', closeDrawer);
        } else {
          renderExecStatsBody(bodyEl, data, '', closeDrawer);
          if (data.planKey) {
            updateAiTriggerBadge(data.planKey);
            syncPremiumPlanCards(data.planKey);
          }
          // AI Executive Narrative card right inside Exec Stats panel
          const narCard = document.createElement('div');
          narCard.className = 'sp-exec-narrative';
          const nTop = document.createElement('div');
          nTop.className = 'sp-ai-bar-top';
          const nl = document.createElement('div');
          const nt = document.createElement('div');
          nt.className = 'sp-ai-bar-title';
          nt.textContent = '✦ AI Executive Narrative';
          const ns = document.createElement('div');
          ns.className = 'sp-ai-bar-sub';
          ns.textContent = `Generate a tailored ${data.planName || ''} strategy brief from these live numbers.`;
          nl.appendChild(nt);
          nl.appendChild(ns);
          const nBtn = document.createElement('button');
          nBtn.type = 'button';
          nBtn.className = 'sp-ai-inline-btn';
          nBtn.textContent = '✦ Generate Narrative (2 cr)';
          nTop.appendChild(nl);
          nTop.appendChild(nBtn);
          narCard.appendChild(nTop);
          const nOut = document.createElement('div');
          narCard.appendChild(nOut);
          nBtn.addEventListener('click', async () => {
            nBtn.disabled = true;
            nBtn.textContent = 'Analyzing portfolio…';
            nOut.textContent = '';
            try {
              const nr = await fetch('/api/ai/exec-summary', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ propertyName: getActivePropertyLabel() }),
              });
              const nd = await nr.json().catch(() => ({}));
              if (!nr.ok) {
                const err = document.createElement('div');
                err.className = 'sp-ai-error';
                err.textContent = nd.error || 'Could not generate AI narrative.';
                nOut.appendChild(err);
              } else {
                const act = document.createElement('div');
                act.style.cssText = 'display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap;';
                const cp = document.createElement('button');
                cp.type = 'button';
                cp.className = 'sp-id-btn';
                cp.textContent = 'Copy';
                cp.addEventListener('click', () => {
                  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(nd.narrative).catch(() => {});
                  cp.textContent = 'Copied!';
                  setTimeout(() => { cp.textContent = 'Copy'; }, 1400);
                });
                const dl = document.createElement('button');
                dl.type = 'button';
                dl.className = 'sp-id-btn sp-id-btn--primary';
                dl.textContent = 'Download .md';
                dl.addEventListener('click', () => downloadAiReport('Executive Narrative', nd.narrative));
                act.appendChild(cp);
                act.appendChild(dl);
                nOut.appendChild(act);
                const body = document.createElement('div');
                body.className = 'sp-ai-output-body';
                renderSafeFormattedText(body, nd.narrative);
                nOut.appendChild(body);
              }
            } catch {
              const err = document.createElement('div');
              err.className = 'sp-ai-error';
              err.textContent = 'Network error while generating AI narrative.';
              nOut.appendChild(err);
            } finally {
              nBtn.disabled = false;
              nBtn.textContent = '↻ Refresh Narrative (2 cr)';
            }
          });
          bodyEl.insertBefore(narCard, bodyEl.firstChild);
        }
      })
      .catch(() => {
        if (document.body.contains(backdrop)) {
          renderExecStatsBody(bodyEl, null, 'Could not load Executive Statistics right now.', closeDrawer);
        }
      });
  }

  window.__spOpenExecStats = openExecStats;

  function ensureAiTrigger() {
    const dashTourBtn = document.querySelector('#root header.h-16 button[title="Start interactive tutorial"]');
    if (!dashTourBtn || !dashTourBtn.parentElement) return;
    const actions = dashTourBtn.parentElement;

    if (!actions.querySelector('.sp-qr-trigger')) {
      const qBtn = document.createElement('button');
      qBtn.type = 'button';
      qBtn.className = 'sp-qr-trigger';
      qBtn.title = 'Scan Guest QR Pass for Fast Check-In';
      qBtn.setAttribute('aria-label', 'Open QR Code Scanner');
      const qSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      qSvg.setAttribute('viewBox', '0 0 24 24');
      qSvg.setAttribute('fill', 'none');
      qSvg.setAttribute('stroke', 'currentColor');
      qSvg.setAttribute('stroke-width', '2.1');
      qSvg.setAttribute('stroke-linecap', 'round');
      qSvg.setAttribute('stroke-linejoin', 'round');
      qSvg.setAttribute('aria-hidden', 'true');
      ['M3 7V5a2 2 0 0 1 2-2h2', 'M17 3h2a2 2 0 0 1 2 2v2', 'M21 17v2a2 2 0 0 1-2 2h-2', 'M7 21H5a2 2 0 0 1-2-2v-2', 'M7 12h10'].forEach((d) => {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d);
        qSvg.appendChild(p);
      });
      const qLbl = document.createElement('span');
      qLbl.className = 'sp-qr-trigger-label';
      qLbl.textContent = 'Scan QR';
      qBtn.appendChild(qSvg);
      qBtn.appendChild(qLbl);
      qBtn.addEventListener('click', openQrScanner);
      actions.insertBefore(qBtn, dashTourBtn);
    }

    if (!actions.querySelector('.sp-stats-trigger')) {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'sp-stats-trigger';
      sBtn.title = 'Open Executive Statistics Suite (Paid Plans)';
      sBtn.setAttribute('aria-label', 'Open Executive Statistics Suite');
      sBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/></svg>' +
        '<span class="sp-stats-trigger-label">Exec Stats</span>';
      sBtn.addEventListener('click', openExecStats);
      actions.insertBefore(sBtn, dashTourBtn);
    }

    if (actions.querySelector('.sp-ai-trigger')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sp-ai-trigger';
    btn.title = 'Open StayPilot AI Copilot (Paid Plans)';
    btn.setAttribute('aria-label', 'Open StayPilot AI Copilot');
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z"/></svg>' +
      '<span class="sp-ai-trigger-label">AI Copilot</span>' +
      '<span class="sp-ai-trigger-badge sp-ai-trigger-badge--lock">PAID</span>';
    btn.addEventListener('click', openAiCopilot);
    actions.insertBefore(btn, dashTourBtn);

    if (aiState.lastBadgePlan) {
      updateAiTriggerBadge(aiState.lastBadgePlan);
    } else if (getAuthToken()) {
      fetchAiStatus();
    }
  }

  // ---------- Contextual In-Page AI Insight Bar ----------
  function readCachedInsight(pageKey) {
    try {
      const raw = sessionStorage.getItem(`sp_ai_insight_${pageKey}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeCachedInsight(pageKey, data) {
    try {
      sessionStorage.setItem(`sp_ai_insight_${pageKey}`, JSON.stringify(data));
    } catch {}
  }

  function renderInsightContent(host, data, errorMsg) {
    host.textContent = '';
    if (errorMsg) {
      const e = document.createElement('div');
      e.className = 'sp-ai-error';
      e.textContent = errorMsg;
      host.appendChild(e);
      return;
    }
    if (!data) return;

    const headRow = document.createElement('div');
    headRow.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;';
    const badge = document.createElement('span');
    badge.className = `sp-ai-prio sp-ai-prio--${data.priorityLevel || 'medium'}`;
    badge.textContent = `${data.priorityLevel || 'medium'} priority`;
    const hl = document.createElement('strong');
    hl.style.cssText = 'font-size:12px;';
    hl.textContent = data.headline || '';
    headRow.appendChild(badge);
    headRow.appendChild(hl);
    host.appendChild(headRow);

    if (Array.isArray(data.insights) && data.insights.length) {
      const grid = document.createElement('div');
      grid.className = 'sp-ai-insight-grid';
      grid.style.marginTop = '8px';
      for (const it of data.insights) {
        const card = document.createElement('div');
        card.className = 'sp-ai-insight-item';
        const st = document.createElement('strong');
        st.textContent = it.title || '';
        const dt = document.createElement('span');
        dt.textContent = it.detail || '';
        card.appendChild(st);
        card.appendChild(dt);
        if (it.impact) {
          const imp = document.createElement('span');
          imp.className = 'sp-ai-insight-impact';
          imp.textContent = `Impact: ${it.impact}`;
          card.appendChild(imp);
        }
        grid.appendChild(card);
      }
      host.appendChild(grid);
    }

    if (Array.isArray(data.quickActions) && data.quickActions.length) {
      const row = document.createElement('div');
      row.className = 'sp-ai-chip-row';
      row.style.marginTop = '8px';
      for (const q of data.quickActions) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'sp-ai-chip';
        chip.textContent = `↗ ${q}`;
        chip.addEventListener('click', () => {
          aiState.activeTab = 'chat';
          aiState.chatDraft = q;
          openAiCopilot();
        });
        row.appendChild(chip);
      }
      host.appendChild(row);
    }
  }

  function ensureAiPageBar() {
    if (!getAuthToken()) return;
    const h = (window.location.hash || '').toLowerCase();
    const pageKey = Object.keys(AI_PAGE_META).find((k) => h.includes(`/${k}`));
    if (!pageKey) return;
    const main = document.querySelector('#root main');
    if (!main) return;
    const container = main.firstElementChild || main;
    if (container.querySelector(`[data-sp-ai-bar="${pageKey}"]`)) return;
    container.querySelectorAll('[data-sp-ai-bar]').forEach((el) => el.remove());

    const meta = AI_PAGE_META[pageKey];
    const bar = document.createElement('div');
    bar.className = 'sp-ai-bar';
    bar.dataset.spInjected = '1';
    bar.dataset.spAiBar = pageKey;

    const top = document.createElement('div');
    top.className = 'sp-ai-bar-top';
    const left = document.createElement('div');
    left.className = 'sp-ai-bar-left';
    const icon = document.createElement('span');
    icon.className = 'sp-ai-bar-icon';
    icon.textContent = '✦';
    const txt = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'sp-ai-bar-title';
    title.textContent = meta.label;
    const sub = document.createElement('div');
    sub.className = 'sp-ai-bar-sub';
    sub.textContent = meta.sub;
    txt.appendChild(title);
    txt.appendChild(sub);
    left.appendChild(icon);
    left.appendChild(txt);

    const actions = document.createElement('div');
    actions.className = 'sp-ai-bar-actions';
    const askBtn = document.createElement('button');
    askBtn.type = 'button';
    askBtn.className = 'sp-ai-inline-btn sp-ai-inline-btn--ghost';
    askBtn.textContent = '💬 Ask AI';
    askBtn.addEventListener('click', () => {
      aiState.activeTab = 'chat';
      openAiCopilot();
    });

    const genBtn = document.createElement('button');
    genBtn.type = 'button';
    genBtn.className = 'sp-ai-inline-btn';
    const cached = readCachedInsight(pageKey);
    genBtn.textContent = cached ? '↻ Refresh Brief (1 cr)' : '✦ Generate AI Brief (1 cr)';

    actions.appendChild(askBtn);
    actions.appendChild(genBtn);
    top.appendChild(left);
    top.appendChild(actions);
    bar.appendChild(top);

    const contentHost = document.createElement('div');
    bar.appendChild(contentHost);
    if (cached) renderInsightContent(contentHost, cached, '');

    genBtn.addEventListener('click', async () => {
      const token = getAuthToken();
      if (!token) return;
      genBtn.disabled = true;
      genBtn.textContent = 'Analyzing…';
      try {
        const res = await fetch('/api/ai/page-insight', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ page: pageKey, propertyName: getActivePropertyLabel() }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          renderInsightContent(contentHost, null, data.error || 'Upgrade to a paid plan to unlock AI Briefs.');
        } else {
          writeCachedInsight(pageKey, data);
          renderInsightContent(contentHost, data, '');
          if (aiState.status) {
            aiState.status.creditsUsed = data.creditsUsed;
            aiState.status.creditsRemaining = data.creditsRemaining;
            aiState.status.creditsLimit = data.creditsLimit;
          }
        }
      } catch {
        renderInsightContent(contentHost, null, 'Network error while generating AI Brief.');
      } finally {
        genBtn.disabled = false;
        genBtn.textContent = '↻ Refresh Brief (1 cr)';
      }
    });

    container.insertBefore(bar, container.firstChild);
  }

  // ---------- Floating Circular Help AI Button & Side Chat Panel ----------
  const HELP_AI_TIERS_CLIENT = {
    starter: {
      key: 'starter',
      level: 1,
      label: 'Basic Guide',
      badge: 'L1',
      maxHistory: 2,
      dataLabel: 'App Q&A only',
      capabilities: ['App how-to & setup', 'Short answers', '20 free/day'],
      summary: 'Quick StayPilot navigation & setup guide (no live property data).',
      nextTier: 'Professional',
      prompts: ['How do I add a new room?', 'How do bookings calculate totals?', 'How do I check in a guest?'],
    },
    professional: {
      key: 'professional',
      level: 2,
      label: 'Smart Assistant',
      badge: 'L2',
      maxHistory: 6,
      dataLabel: 'Live property data',
      capabilities: ['Live property metrics', 'Pricing & guest help', '6-turn memory'],
      summary: 'Grounded in your active property revenue, occupancy & tasks.',
      nextTier: 'Enterprise',
      prompts: ['Summarize my property right now', 'Should I adjust weekend rates?', 'Draft a quick check-in message'],
    },
    enterprise: {
      key: 'enterprise',
      level: 3,
      label: 'Portfolio Copilot',
      badge: 'L3',
      maxHistory: 10,
      dataLabel: 'Multi-property data',
      capabilities: ['Multi-property context', 'Medium reasoning', '10-turn memory'],
      summary: 'Cross-property operational diagnostics, SOPs & deeper reasoning.',
      nextTier: 'Chain Scale',
      prompts: ['Spot operational bottlenecks now', 'Compare my property performance', 'Draft a front-desk escalation SOP'],
    },
    scale: {
      key: 'scale',
      level: 4,
      label: 'Forecasting Advisor',
      badge: 'L4',
      maxHistory: 14,
      dataLabel: 'Deep + scenarios',
      capabilities: ['High reasoning depth', '90-day scenarios', '14-turn memory'],
      summary: 'High-depth margin, channel mix & scenario forecasting guidance.',
      nextTier: 'Global Sovereign',
      prompts: ['Give me a 90-day scenario outlook', 'How can I shift bookings off OTAs?', 'Where is my biggest margin lever?'],
    },
    sovereign: {
      key: 'sovereign',
      level: 5,
      label: 'Boardroom Strategist',
      badge: 'L5',
      maxHistory: 20,
      dataLabel: 'Executive intelligence',
      capabilities: ['xhigh max reasoning', 'Anomaly playbooks', '20-turn memory'],
      summary: 'Institutional advisor for risk, investor briefs & portfolio strategy.',
      nextTier: null,
      prompts: ['Give me an executive verdict now', 'Flag portfolio risks & anomalies', 'Outline a 30-day EBITDA playbook'],
    },
  };

  const helpAiState = {
    open: false,
    loading: false,
    draft: '',
    error: '',
    messages: [],
    dailyUsed: null,
    dailyLimit: 20,
  };

  function getActiveHelpTier(planKey) {
    const k = planKey && HELP_AI_TIERS_CLIENT[planKey] ? planKey : 'starter';
    const serverTier = aiState.status?.helpAiTiers?.[k];
    const base = HELP_AI_TIERS_CLIENT[k];
    return serverTier ? { ...base, ...serverTier, prompts: base.prompts } : base;
  }

  function updateHelpAiFab(planKey) {
    const fab = document.getElementById('sp-help-fab');
    if (!fab) return;
    const hasToken = Boolean(getAuthToken());
    const k = hasToken && planKey && HELP_AI_TIERS_CLIENT[planKey] ? planKey : 'starter';
    const tier = getActiveHelpTier(k);
    fab.className = `sp-help-fab sp-help-fab--${k}`;
    fab.title = `StayPilot Help AI — Level ${tier.level}/5 (${tier.label})`;
    fab.setAttribute('aria-label', `Toggle StayPilot Help AI chat (Level ${tier.level} ${tier.label})`);
    const badge = fab.querySelector('.sp-help-fab-badge');
    if (badge) badge.textContent = hasToken ? tier.badge : 'AI';
  }

  function closeHelpAiPanel() {
    helpAiState.open = false;
    const existing = document.getElementById('sp-help-panel');
    if (existing) existing.remove();
    const fab = document.getElementById('sp-help-fab');
    if (fab) fab.setAttribute('aria-expanded', 'false');
  }

  async function sendHelpAiMessage(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed || helpAiState.loading) return;
    const token = getAuthToken();
    if (!token) {
      helpAiState.error = 'Please sign in to chat with StayPilot Help AI.';
      renderHelpAiPanel();
      return;
    }
    const activePlan = aiState.status?.planKey || aiState.lastBadgePlan || 'starter';
    const tier = getActiveHelpTier(activePlan);
    const priorHistory = helpAiState.messages.slice(-tier.maxHistory).map((m) => ({ role: m.role, text: m.text }));
    helpAiState.messages.push({ role: 'user', text: trimmed });
    helpAiState.draft = '';
    helpAiState.loading = true;
    helpAiState.error = '';
    renderHelpAiPanel();

    try {
      const res = await fetch('/api/ai/help-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: trimmed,
          history: priorHistory,
          pageContext: getCurrentAppPageKey(),
          propertyName: getActivePropertyLabel(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        helpAiState.error = data.error || `Help AI could not respond (${res.status}).`;
      } else {
        const usedTier = data.helpTier || tier;
        helpAiState.messages.push({
          role: 'assistant',
          text: data.reply,
          meta: `L${usedTier.level} ${usedTier.label}`,
          isNew: true,
        });
        if (typeof data.dailyUsed === 'number') {
          helpAiState.dailyUsed = data.dailyUsed;
          helpAiState.dailyLimit = data.dailyLimit || 20;
        }
        if (aiState.status && typeof data.creditsUsed === 'number') {
          aiState.status.creditsUsed = data.creditsUsed;
          aiState.status.creditsLimit = data.creditsLimit;
          aiState.status.creditsRemaining = data.creditsRemaining;
        }
        if (data.planKey) {
          updateHelpAiFab(data.planKey);
        }
      }
    } catch {
      helpAiState.error = 'Network error while reaching Help AI.';
    } finally {
      helpAiState.loading = false;
      const fabEl = document.getElementById('sp-help-fab');
      if (fabEl) fabEl.classList.remove('is-thinking');
      renderHelpAiPanel();
      const list = document.querySelector('#sp-help-panel .sp-help-messages');
      if (list) list.scrollTop = list.scrollHeight;
    }
  }

  function renderHelpAiPanel() {
    if (!helpAiState.open) return;
    let panel = document.getElementById('sp-help-panel');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'sp-help-panel';
      panel.className = 'sp-help-panel';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'StayPilot Help AI Chat');
      document.body.appendChild(panel);
    }
    panel.textContent = '';

    const token = getAuthToken();
    const planKey = token ? aiState.status?.planKey || aiState.lastBadgePlan || 'starter' : 'starter';
    const tier = getActiveHelpTier(planKey);
    const planDisplayName = token ? aiState.status?.planName || (planKey.charAt(0).toUpperCase() + planKey.slice(1)) : 'Guest Preview';

    // Header
    const head = document.createElement('div');
    head.className = `sp-help-head sp-help-head--${planKey}`;
    const hl = document.createElement('div');
    hl.className = 'sp-help-head-left';
    const trow = document.createElement('div');
    trow.className = 'sp-help-title-row';
    const title = document.createElement('span');
    title.className = 'sp-help-title';
    title.textContent = 'StayPilot Help AI';
    const tag = document.createElement('span');
    tag.className = 'sp-help-lvl-tag';
    tag.textContent = token ? `L${tier.level}/5 · ${tier.label}` : '5 Levels';
    trow.appendChild(title);
    trow.appendChild(tag);
    const sub = document.createElement('div');
    sub.className = 'sp-help-sub';
    sub.textContent = token ? `${planDisplayName} · ${tier.dataLabel}` : 'Scales from Basic Guide to Boardroom Strategist';
    hl.appendChild(trow);
    hl.appendChild(sub);

    const hActs = document.createElement('div');
    hActs.className = 'sp-help-head-actions';
    if (token && helpAiState.messages.length) {
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'sp-help-icon-btn';
      clr.title = 'Clear conversation';
      clr.setAttribute('aria-label', 'Clear conversation');
      clr.textContent = '↺';
      clr.addEventListener('click', () => {
        helpAiState.messages = [];
        helpAiState.error = '';
        renderHelpAiPanel();
      });
      hActs.appendChild(clr);
    }
    const cls = document.createElement('button');
    cls.type = 'button';
    cls.className = 'sp-help-icon-btn';
    cls.title = 'Close Help AI';
    cls.setAttribute('aria-label', 'Close Help AI');
    cls.textContent = '×';
    cls.addEventListener('click', closeHelpAiPanel);
    hActs.appendChild(cls);

    head.appendChild(hl);
    head.appendChild(hActs);
    panel.appendChild(head);

    // 5-tier capability meter
    const meter = document.createElement('div');
    meter.className = 'sp-help-meter';
    const mTop = document.createElement('div');
    mTop.className = 'sp-help-meter-top';
    const mLeft = document.createElement('span');
    mLeft.textContent = token ? `Intelligence Level ${tier.level} of 5` : 'Plan-Scaled AI Depth';
    const mRight = document.createElement('span');
    if (!token) {
      mRight.textContent = 'Sign in to start';
    } else if (planKey === 'starter') {
      const used = helpAiState.dailyUsed ?? aiState.status?.helpAi?.dailyUsed ?? 0;
      const limit = helpAiState.dailyLimit || aiState.status?.helpAi?.dailyLimit || 20;
      mRight.textContent = `${Math.max(0, limit - used)}/${limit} left today`;
    } else {
      const rem = aiState.status?.creditsRemaining;
      mRight.textContent = typeof rem === 'number' ? `${rem.toLocaleString()} credits left` : '1 credit / msg';
    }
    mTop.appendChild(mLeft);
    mTop.appendChild(mRight);
    meter.appendChild(mTop);

    const bars = document.createElement('div');
    bars.className = 'sp-help-bars';
    for (let i = 1; i <= 5; i++) {
      const seg = document.createElement('span');
      seg.className = `sp-help-seg${token && i <= tier.level ? ` is-on is-on--${planKey}` : ''}`;
      bars.appendChild(seg);
    }
    meter.appendChild(bars);

    const caps = document.createElement('div');
    caps.className = 'sp-help-caps';
    for (const c of tier.capabilities) {
      const pill = document.createElement('span');
      pill.className = 'sp-help-cap';
      pill.textContent = c;
      caps.appendChild(pill);
    }
    meter.appendChild(caps);
    panel.appendChild(meter);

    // Messages area
    const msgList = document.createElement('div');
    msgList.className = 'sp-help-messages';

    if (!token) {
      const box = document.createElement('div');
      box.className = 'sp-help-welcome';
      const p = document.createElement('div');
      p.textContent = 'Sign in to chat with StayPilot Help AI. As you upgrade plans, your Help AI unlocks live property data, deeper reasoning, longer memory, and boardroom strategy.';
      box.appendChild(p);

      const tList = document.createElement('div');
      tList.className = 'sp-help-tier-list';
      ['starter', 'professional', 'enterprise', 'scale', 'sovereign'].forEach((k) => {
        const t = HELP_AI_TIERS_CLIENT[k];
        const row = document.createElement('div');
        row.className = 'sp-help-tier-row';
        const l = document.createElement('span');
        l.textContent = `L${t.level} ${k.charAt(0).toUpperCase() + k.slice(1)}`;
        const r = document.createElement('span');
        r.textContent = t.label;
        row.appendChild(l);
        row.appendChild(r);
        tList.appendChild(row);
      });
      box.appendChild(tList);

      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'sp-ai-submit';
      sBtn.textContent = 'Sign in to chat →';
      sBtn.addEventListener('click', () => {
        closeHelpAiPanel();
        window.location.hash = '#/login';
      });
      box.appendChild(sBtn);
      msgList.appendChild(box);
      panel.appendChild(msgList);
      return;
    }

    if (!helpAiState.messages.length) {
      const welcome = document.createElement('div');
      welcome.className = 'sp-help-welcome';
      const wt = document.createElement('div');
      wt.style.fontWeight = '700';
      wt.textContent = `Hi! I'm your ${tier.label} (Level ${tier.level}/5).`;
      const wd = document.createElement('div');
      wd.textContent = tier.summary;
      welcome.appendChild(wt);
      welcome.appendChild(wd);

      const chips = document.createElement('div');
      chips.className = 'sp-ai-chip-row';
      tier.prompts.forEach((prompt, idx) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'sp-ai-chip sp-stagger-in';
        chip.style.setProperty('--sp-i', String(idx));
        chip.textContent = prompt;
        chip.addEventListener('click', () => sendHelpAiMessage(prompt));
        chips.appendChild(chip);
      });
      welcome.appendChild(chips);
      msgList.appendChild(welcome);
    }

    for (const m of helpAiState.messages) {
      const b = document.createElement('div');
      b.className = `sp-ai-bubble sp-ai-bubble--${m.role}`;
      if (m.role === 'assistant') {
        const meta = document.createElement('div');
        meta.className = 'sp-ai-bubble-meta';
        const ml = document.createElement('span');
        ml.textContent = `✦ ${m.meta || tier.label}`;
        const cp = document.createElement('button');
        cp.type = 'button';
        cp.className = 'sp-ai-chip';
        cp.style.padding = '2px 7px';
        cp.textContent = 'Copy';
        cp.addEventListener('click', () => {
          if (navigator.clipboard?.writeText) navigator.clipboard.writeText(m.text).catch(() => {});
          cp.textContent = 'Copied!';
          setTimeout(() => { cp.textContent = 'Copy'; }, 1200);
        });
        meta.appendChild(ml);
        meta.appendChild(cp);
        b.appendChild(meta);
        const body = document.createElement('div');
        body.className = 'sp-ai-output-body';
        body.style.padding = '0';
        renderSafeFormattedText(body, m.text);
        if (m.isNew && !prefersReducedMotion) {
          m.isNew = false;
          applyStreamReveal(body);
        }
        b.appendChild(body);
      } else {
        b.textContent = m.text;
      }
      msgList.appendChild(b);
    }

    if (helpAiState.loading) {
      const fabEl = document.getElementById('sp-help-fab');
      if (fabEl) fabEl.classList.add('is-thinking');
      msgList.appendChild(createAiThinkingIndicator(`Thinking · ${tier.label}…`, planKey));
    }

    if (helpAiState.error) {
      const err = document.createElement('div');
      err.className = 'sp-ai-error';
      err.textContent = helpAiState.error;
      msgList.appendChild(err);
    }

    panel.appendChild(msgList);
    msgList.scrollTop = msgList.scrollHeight;

    // Composer
    const composer = document.createElement('div');
    composer.className = 'sp-help-composer';
    const row = document.createElement('div');
    row.className = 'sp-help-input-row';
    const ta = document.createElement('textarea');
    ta.className = 'sp-help-textarea';
    ta.rows = 1;
    ta.placeholder = planKey === 'starter' ? 'Ask how to use StayPilot…' : `Ask your ${tier.label}…`;
    ta.value = helpAiState.draft;
    ta.disabled = helpAiState.loading;
    ta.addEventListener('input', () => {
      helpAiState.draft = ta.value;
    });
    ta.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        sendHelpAiMessage(ta.value);
      }
    });
    const sendBtn = document.createElement('button');
    sendBtn.type = 'button';
    sendBtn.className = 'sp-help-send';
    sendBtn.title = 'Send message';
    sendBtn.setAttribute('aria-label', 'Send message');
    sendBtn.disabled = helpAiState.loading;
    sendBtn.textContent = '↑';
    sendBtn.addEventListener('click', () => sendHelpAiMessage(ta.value));
    row.appendChild(ta);
    row.appendChild(sendBtn);
    composer.appendChild(row);

    const foot = document.createElement('div');
    foot.className = 'sp-help-foot';
    const fLeft = document.createElement('span');
    fLeft.textContent = 'Enter to send · Shift+Enter newline';
    foot.appendChild(fLeft);
    if (tier.nextTier) {
      const up = document.createElement('button');
      up.type = 'button';
      up.className = 'sp-help-upgrade-link';
      up.textContent = `Upgrade → ${tier.nextTier}`;
      up.addEventListener('click', () => {
        closeHelpAiPanel();
        window.location.hash = '#/billing';
      });
      foot.appendChild(up);
    } else {
      const maxLbl = document.createElement('span');
      maxLbl.style.fontWeight = '700';
      maxLbl.textContent = 'Max AI Level ★';
      foot.appendChild(maxLbl);
    }
    composer.appendChild(foot);
    panel.appendChild(composer);
    setTimeout(() => {
      if (!helpAiState.loading && document.body.contains(ta)) ta.focus();
    }, 30);
  }

  function toggleHelpAiPanel() {
    if (helpAiState.open) {
      closeHelpAiPanel();
      return;
    }
    helpAiState.open = true;
    const fab = document.getElementById('sp-help-fab');
    if (fab) fab.setAttribute('aria-expanded', 'true');
    renderHelpAiPanel();
    if (getAuthToken()) {
      fetchAiStatus().then((st) => {
        if (st?.helpAi && typeof st.helpAi.dailyUsed === 'number') {
          helpAiState.dailyUsed = st.helpAi.dailyUsed;
          helpAiState.dailyLimit = st.helpAi.dailyLimit || 20;
        }
        updateHelpAiFab(st?.planKey || 'starter');
        if (helpAiState.open) renderHelpAiPanel();
      });
    }
  }

  function ensureHelpAiWidget() {
    let fab = document.getElementById('sp-help-fab');
    if (!fab) {
      fab = document.createElement('button');
      fab.id = 'sp-help-fab';
      fab.type = 'button';
      fab.className = 'sp-help-fab sp-help-fab--starter';
      fab.setAttribute('aria-expanded', 'false');
      fab.setAttribute('aria-controls', 'sp-help-panel');
      fab.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
        '<path d="M12 7l.9 2.1L15 10l-2.1.9L12 13l-.9-2.1L9 10l2.1-.9L12 7z" fill="currentColor" stroke="none"/>' +
        '</svg>' +
        '<span class="sp-help-fab-badge">AI</span>';
      fab.addEventListener('click', toggleHelpAiPanel);
      document.body.appendChild(fab);
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && helpAiState.open) {
          closeHelpAiPanel();
        }
      });
    }
    const planKey = aiState.status?.planKey || aiState.lastBadgePlan || 'starter';
    updateHelpAiFab(planKey);
  }

  window.__spToggleHelpAi = toggleHelpAiPanel;

  // ---------- Interactive AI-UI Motion Layer ----------
  function createAiThinkingIndicator(label, planKey) {
    const wrap = document.createElement('div');
    wrap.className = 'sp-ai-thinking-wrap';
    const orb = document.createElement('span');
    orb.className = `sp-ai-orb${planKey ? ` sp-ai-orb--${planKey}` : ''}`;
    orb.setAttribute('aria-hidden', 'true');
    const wave = document.createElement('span');
    wave.className = 'sp-ai-wave';
    wave.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 5; i++) wave.appendChild(document.createElement('span'));
    const txt = document.createElement('span');
    txt.textContent = label || 'Thinking…';
    wrap.appendChild(orb);
    wrap.appendChild(wave);
    wrap.appendChild(txt);
    return wrap;
  }

  function applyStreamReveal(container) {
    if (!container || prefersReducedMotion) return;
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.trim()) textNodes.push(node);
    }
    let idx = 0;
    const maxAnimatedWords = 85;
    for (const tn of textNodes) {
      const parts = tn.nodeValue.split(/(\s+)/);
      if (parts.length <= 1) continue;
      const frag = document.createDocumentFragment();
      for (const part of parts) {
        if (!part || /^\s+$/.test(part) || idx >= maxAnimatedWords) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const sp = document.createElement('span');
          sp.className = 'sp-stream-w';
          sp.style.setProperty('--sp-d', `${Math.min(idx * 14, 950)}ms`);
          sp.textContent = part;
          frag.appendChild(sp);
          idx++;
        }
      }
      if (tn.parentNode) tn.parentNode.replaceChild(frag, tn);
    }
    if (idx > 0) {
      const caret = document.createElement('span');
      caret.className = 'sp-ai-caret';
      caret.setAttribute('aria-hidden', 'true');
      const target = container.lastElementChild || container;
      target.appendChild(caret);
      setTimeout(() => caret.remove(), Math.min(idx * 14 + 360, 1450));
    }
  }

  function mountHeroNeuralCanvas(hero) {
    if (!hero || hero.querySelector('.sp-hero-neural')) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'sp-hero-neural';
    canvas.dataset.spInjected = '1';
    canvas.setAttribute('aria-hidden', 'true');
    hero.insertBefore(canvas, hero.firstChild);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0;
    let h = 0;
    const nodes = [];
    const nodeCount = 34;

    const resize = () => {
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    for (let i = 0; i < nodeCount; i++) {
      nodes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        r: 1.4 + Math.random() * 1.9,
        hue: i % 3 === 0 ? '45,212,191' : i % 3 === 1 ? '56,189,248' : '129,140,248',
      });
    }

    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    const step = () => {
      if (!document.body.contains(canvas)) {
        window.removeEventListener('resize', resize);
        cancelAnimationFrame(rafId);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;
        a.x = Math.max(0, Math.min(w, a.x));
        a.y = Math.max(0, Math.min(h, a.y));

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) {
            const alpha = (1 - d / 130) * 0.28;
            ctx.strokeStyle = `rgba(${a.hue},${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
        ctx.fillStyle = `rgba(${a.hue},0.78)`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
  }

  // Cursor-based animations intentionally removed per user request.

  // ---------- Extended Motion Pack Helpers ----------
  function ensureAppAurora() {
    if (prefersReducedMotion || document.getElementById('sp-app-aurora')) return;
    const wrap = document.createElement('div');
    wrap.id = 'sp-app-aurora';
    wrap.className = 'sp-app-aurora';
    wrap.setAttribute('aria-hidden', 'true');
    ['1', '2', '3'].forEach((n) => {
      const b = document.createElement('div');
      b.className = `sp-aurora-blob sp-aurora-blob--${n}`;
      wrap.appendChild(b);
    });
    document.body.insertBefore(wrap, document.body.firstChild);
  }

  const titledEls = new WeakSet();
  function enhancePageTitles() {
    if (prefersReducedMotion) return;
    document.querySelectorAll('#root main h1').forEach((h1) => {
      if (titledEls.has(h1)) return;
      titledEls.add(h1);
      h1.classList.add('sp-title-reveal');
    });
  }

  const animatedRows = new WeakSet();
  function enhanceTableRows() {
    if (prefersReducedMotion) return;
    document.querySelectorAll('#root tbody tr').forEach((tr, idx) => {
      if (animatedRows.has(tr)) return;
      animatedRows.add(tr);
      tr.style.setProperty('--sp-r', String(Math.min(idx, 14)));
      tr.classList.add('sp-row-in');
    });
  }

  const countedEls = new WeakSet();
  function animateKpiText(el) {
    if (countedEls.has(el)) return;
    if (el.closest && el.closest('table, input, textarea, select')) return;
    const raw = (el.textContent || '').trim();
    if (!raw || raw.length > 18) return;
    const m = raw.match(/^([^0-9\-]*)(\-?\d[\d,]*(?:\.\d+)?)([^0-9]*)$/);
    if (!m) return;
    const prefix = m[1];
    const numStr = m[2];
    const suffix = m[3];
    // Avoid animating years, IDs, or multi-separator codes
    if (suffix && !['%', '+', 'x', '×', 'K', 'M', 'k', 'm'].includes(suffix.trim())) return;
    const target = parseFloat(numStr.replace(/,/g, ''));
    if (!isFinite(target) || target === 0 || Math.abs(target) > 1e9) return;
    const decimals = numStr.includes('.') ? (numStr.split('.')[1] || '').length : 0;
    const hasComma = numStr.includes(',');
    countedEls.add(el);

    const start = performance.now();
    const duration = 680;
    const formatVal = (v) => {
      const fixed = v.toFixed(decimals);
      if (!hasComma) return fixed;
      const parts = fixed.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return parts.join('.');
    };

    const tick = (now) => {
      if (!document.body.contains(el)) return;
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = `${prefix}${formatVal(target * eased)}${suffix}`;
      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = raw;
        el.classList.add('sp-counter-done');
        setTimeout(() => el.classList.remove('sp-counter-done'), 420);
      }
    };
    requestAnimationFrame(tick);
  }

  function enhanceAnimatedCounters() {
    if (prefersReducedMotion) return;
    document.querySelectorAll('.sp-kpi-value, #root main .tabular-nums.font-bold, #root main .text-2xl.font-bold, #root main .text-3xl.font-bold').forEach((el) => {
      if (el.children && el.children.length > 0) return;
      animateKpiText(el);
    });
  }

  function enhanceCardSparkles() {
    if (prefersReducedMotion) return;
    const targets = document.querySelectorAll('.sp-premium-card--scale, .sp-premium-card--sovereign, .sp-ai-bar');
    targets.forEach((card) => {
      if (card.dataset.spSparkled === '1') return;
      card.dataset.spSparkled = '1';
      const layer = document.createElement('div');
      layer.className = 'sp-twinkle-layer';
      layer.dataset.spInjected = '1';
      layer.setAttribute('aria-hidden', 'true');
      const isGold = card.classList.contains('sp-premium-card--sovereign');
      const positions = [
        [10, 18, 2.8, 0.2],
        [86, 14, 3.4, 1.1],
        [74, 78, 3.1, 0.6],
        [22, 82, 3.8, 1.7],
        [52, 26, 2.6, 2.2],
      ];
      positions.forEach(([x, y, dur, dl], idx) => {
        const dot = document.createElement('span');
        dot.className = 'sp-twinkle';
        dot.style.left = `${x}%`;
        dot.style.top = `${y}%`;
        dot.style.color = isGold ? (idx % 2 === 0 ? '#fde047' : '#f59e0b') : idx % 2 === 0 ? '#5eead4' : '#818cf8';
        dot.style.setProperty('--sp-dur', `${dur}s`);
        dot.style.setProperty('--sp-dl', `${dl}s`);
        layer.appendChild(dot);
      });
      card.insertBefore(layer, card.firstChild);
    });
  }

  // ---------- Orchestrator ----------
  let scanTimer = null;
  function safeRun(fn) {
    try {
      fn();
    } catch {}
  }

  function runScan() {
    const root = document.getElementById('root');
    if (!root) return;
    safeRun(ensureBars);
    safeRun(ensureAppAurora);
    safeRun(ensureViewSwitcher);
    safeRun(ensureAiTrigger);
    safeRun(ensureHelpAiWidget);
    safeRun(ensureAiPageBar);
    safeRun(updateScrollBar);
    safeRun(enhanceHero);
    safeRun(enhancePageTitles);
    safeRun(enhanceTableRows);
    safeRun(enhanceAnimatedCounters);
    safeRun(enhancePricingGrids);
    safeRun(enhanceCardSparkles);
    safeRun(enhanceGeneralCards);
    safeRun(enhanceGuestModals);
    safeRun(() => enhanceButtons(root));
  }

  // Throttle (do not reset an already-pending timer) so frequent DOM updates
  // like loading spinners can never starve runScan / enhancePricingGrids.
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      runScan();
    }, 50);
  }

  function bindBillingPlanSwitchSync() {
    document.addEventListener(
      'click',
      (ev) => {
        if (!(window.location.hash || '').includes('/billing')) return;
        const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn || btn.closest('[data-sp-premium]')) return;
        if (!btn.closest('.grid')) return;
        const label = (btn.textContent || '').trim();
        if (!/^(Switch to |Downgrade)/i.test(label)) return;
        [250, 750, 1500, 2600].forEach((ms) => {
          setTimeout(() => {
            safeRun(enhancePricingGrids);
            if (getAuthToken()) {
              fetchAiStatus();
            }
          }, ms);
        });
      },
      true
    );
  }

  function isOnlySpInjectedMutation(mutation) {
    const nodes = mutation.addedNodes;
    if (!nodes || nodes.length === 0) return true;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.nodeType !== 1) return false;
      if (!n.dataset || n.dataset.spInjected !== '1') {
        if (!n.closest || !n.closest('[data-sp-injected="1"]')) {
          return false;
        }
      }
    }
    return true;
  }

  // ---------- Guest QR Check-In Pass & Camera Scanner ----------
  function showQrToast(message, isError) {
    const el = document.createElement('div');
    el.className = `sp-qr-toast${isError ? ' is-error' : ''}`;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.textContent = message;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-show'));
    setTimeout(() => {
      el.classList.remove('is-show');
      setTimeout(() => el.remove(), 320);
    }, 3200);
  }

  function playScanChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.11);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
      setTimeout(() => ctx.close().catch(() => {}), 350);
    } catch {}
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load QR image.'));
      img.src = src;
    });
  }

  async function buildBrandedPassPng(passData) {
    const canvas = document.createElement('canvas');
    const W = 760;
    const H = 1040;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Outer white card with subtle border
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Header gradient
    const grad = ctx.createLinearGradient(0, 0, W, 240);
    grad.addColorStop(0, '#0b192c');
    grad.addColorStop(1, '#115e59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 240);

    // Decorative teal glow ring
    ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
    ctx.beginPath();
    ctx.arc(W - 80, 60, 140, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5eead4';
    ctx.font = '700 19px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STAYPILOT  ·  GUEST CHECK-IN PASS', W / 2, 74);

    const gName = [passData.guest?.firstName, passData.guest?.lastName].filter(Boolean).join(' ').trim() || 'Valued Guest';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px Inter, system-ui, sans-serif';
    const clippedName = gName.length > 26 ? `${gName.slice(0, 25)}…` : gName;
    ctx.fillText(clippedName, W / 2, 142);

    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.fillText(passData.orgName || 'StayPilot Hospitality', W / 2, 190);

    // White QR frame card
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    const boxSize = 516;
    const bx = (W - boxSize) / 2;
    const by = 290;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(bx, by, boxSize, boxSize, 28);
    } else {
      ctx.rect(bx, by, boxSize, boxSize);
    }
    ctx.fill();
    ctx.stroke();

    const qrImg = await loadImageElement(passData.qrDataUrl);
    ctx.drawImage(qrImg, bx + 28, by + 28, boxSize - 56, boxSize - 56);

    // Short pass code pill text
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 32px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(passData.shortCode || 'SP-PASS', W / 2, 876);

    ctx.fillStyle = '#475569';
    ctx.font = '500 21px Inter, system-ui, sans-serif';
    ctx.fillText('Present this QR pass at front desk check-in', W / 2, 922);

    // Bottom accent bar
    ctx.fillStyle = '#0d9488';
    ctx.fillRect(0, H - 18, W, 18);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 17px Inter, system-ui, sans-serif';
    const issued = new Date(passData.issuedAt || Date.now()).toLocaleDateString();
    ctx.fillText(`Issued ${issued}  ·  Powered by StayPilot`, W / 2, 982);

    return canvas.toDataURL('image/png');
  }

  function triggerDataUrlDownload(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function openGuestQrPass(guestInfo, isAutoNew) {
    if (!guestInfo || !guestInfo.id) return;
    const existing = document.getElementById('sp-qr-pass-modal');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'sp-qr-pass-modal';
    backdrop.className = 'sp-qr-backdrop';
    backdrop.dataset.spInjected = '1';

    const card = document.createElement('div');
    card.className = 'sp-qr-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'Guest QR Check-In Pass');

    const head = document.createElement('div');
    head.className = 'sp-qr-card-head';

    const titleWrap = document.createElement('div');
    const kicker = document.createElement('div');
    kicker.className = 'sp-qr-kicker';
    kicker.textContent = isAutoNew ? 'Guest Created · Pass Ready' : 'Guest Check-In Pass';
    const title = document.createElement('h3');
    title.className = 'sp-qr-title';
    const fullName = [guestInfo.firstName, guestInfo.lastName].filter(Boolean).join(' ').trim() || 'Guest Profile';
    title.textContent = fullName;
    titleWrap.appendChild(kicker);
    titleWrap.appendChild(title);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-qr-close';
    closeBtn.setAttribute('aria-label', 'Close QR pass');
    closeBtn.textContent = '×';

    head.appendChild(titleWrap);
    head.appendChild(closeBtn);

    const body = document.createElement('div');
    body.className = 'sp-qr-card-body';

    const statusEl = document.createElement('div');
    statusEl.className = 'sp-qr-loading';
    statusEl.textContent = 'Generating secure check-in QR pass…';
    body.appendChild(statusEl);

    card.appendChild(head);
    card.appendChild(body);
    backdrop.appendChild(card);

    const onKey = (ev) => {
      if (ev.key === 'Escape') close();
    };
    const close = () => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) close();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);

    const token = getAuthToken();
    fetch(`/api/qr/guest/${encodeURIComponent(guestInfo.id)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not generate QR pass.');
        return data;
      })
      .then((data) => {
        body.textContent = '';
        if (!isSafePreviewUrl(data.qrDataUrl)) {
          throw new Error('Invalid QR image returned by server.');
        }

        const displayName =
          [data.guest?.firstName, data.guest?.lastName].filter(Boolean).join(' ').trim() || fullName;
        title.textContent = displayName;

        const passFrame = document.createElement('div');
        passFrame.className = 'sp-qr-pass-frame';

        const qrImg = document.createElement('img');
        qrImg.className = 'sp-qr-image';
        qrImg.src = data.qrDataUrl;
        qrImg.alt = `QR Check-In Pass for ${displayName}`;
        passFrame.appendChild(qrImg);

        const codeLine = document.createElement('div');
        codeLine.className = 'sp-qr-short-code';
        codeLine.textContent = data.shortCode || 'SP-PASS';
        passFrame.appendChild(codeLine);

        const metaLine = document.createElement('div');
        metaLine.className = 'sp-qr-pass-meta';
        metaLine.textContent = `${data.orgName || 'StayPilot'} · Scan at front desk for instant check-in`;
        passFrame.appendChild(metaLine);

        body.appendChild(passFrame);

        const safeSlug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'guest';

        const btnGrid = document.createElement('div');
        btnGrid.className = 'sp-qr-actions';

        const dlCardBtn = document.createElement('button');
        dlCardBtn.type = 'button';
        dlCardBtn.className = 'sp-qr-btn sp-qr-btn--primary';
        dlCardBtn.textContent = 'Download Pass (PNG)';
        dlCardBtn.addEventListener('click', async () => {
          dlCardBtn.disabled = true;
          const prev = dlCardBtn.textContent;
          dlCardBtn.textContent = 'Preparing…';
          try {
            const cardPng = await buildBrandedPassPng(data);
            triggerDataUrlDownload(cardPng, `staypilot-pass-${safeSlug}.png`);
            showQrToast('Guest QR pass downloaded!');
          } catch {
            triggerDataUrlDownload(data.qrDataUrl, `staypilot-qr-${safeSlug}.png`);
            showQrToast('QR code downloaded!');
          } finally {
            dlCardBtn.disabled = false;
            dlCardBtn.textContent = prev;
          }
        });

        const dlRawBtn = document.createElement('button');
        dlRawBtn.type = 'button';
        dlRawBtn.className = 'sp-qr-btn';
        dlRawBtn.textContent = 'QR Only (PNG)';
        dlRawBtn.addEventListener('click', () => {
          triggerDataUrlDownload(data.qrDataUrl, `staypilot-qr-${safeSlug}.png`);
          showQrToast('QR image downloaded!');
        });

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'sp-qr-btn';
        copyBtn.textContent = 'Copy Pass Code';
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(data.passCode);
            showQrToast('Pass code copied to clipboard!');
          } catch {
            showQrToast('Could not copy automatically — please download the pass.', true);
          }
        });

        const scanNowBtn = document.createElement('button');
        scanNowBtn.type = 'button';
        scanNowBtn.className = 'sp-qr-btn';
        scanNowBtn.textContent = 'Open Scanner';
        scanNowBtn.addEventListener('click', () => {
          close();
          openQrScanner();
        });

        btnGrid.appendChild(dlCardBtn);
        btnGrid.appendChild(dlRawBtn);
        btnGrid.appendChild(copyBtn);
        btnGrid.appendChild(scanNowBtn);
        body.appendChild(btnGrid);

        // ---------- Automatic Email QR Pass (No Gmail Sign-In Needed) ----------
        const emailBox = document.createElement('div');
        emailBox.className = 'sp-qr-email-box';

        const emailHead = document.createElement('div');
        emailHead.className = 'sp-qr-email-head';
        const emailTitle = document.createElement('div');
        emailTitle.className = 'sp-qr-email-title';
        emailTitle.textContent = 'Email QR Pass to Guest';
        const emailSub = document.createElement('div');
        emailSub.className = 'sp-qr-email-sub';
        emailSub.textContent = 'Sends automatically as a styled boarding-pass email with the QR code embedded — no account sign-in needed.';
        emailHead.appendChild(emailTitle);
        emailHead.appendChild(emailSub);
        emailBox.appendChild(emailHead);

        const recipientRow = document.createElement('div');
        recipientRow.className = 'sp-qr-email-row';
        const emailInput = document.createElement('input');
        emailInput.type = 'email';
        emailInput.className = 'sp-qr-email-input';
        emailInput.placeholder = 'guest@example.com';
        emailInput.setAttribute('aria-label', 'Guest recipient email');
        emailInput.value = (data.guest?.email || guestInfo.email || '').trim();

        const previewBtn = document.createElement('button');
        previewBtn.type = 'button';
        previewBtn.className = 'sp-qr-btn sp-qr-email-preview-btn';
        previewBtn.textContent = 'Preview Email';
        recipientRow.appendChild(emailInput);
        recipientRow.appendChild(previewBtn);
        emailBox.appendChild(recipientRow);

        const previewWrap = document.createElement('div');
        previewWrap.className = 'sp-qr-email-preview-wrap';
        previewWrap.hidden = true;
        emailBox.appendChild(previewWrap);

        const emailActionSlot = document.createElement('div');
        emailActionSlot.className = 'sp-qr-email-actions';
        emailBox.appendChild(emailActionSlot);

        const emailStatus = document.createElement('div');
        emailStatus.className = 'sp-qr-email-status';
        emailStatus.hidden = true;
        emailBox.appendChild(emailStatus);

        const guestKey = String(data.guest?.id || guestInfo.id);
        let sendingEmail = false;
        let previewLoaded = false;
        let emailConfigured = null;

        function setEmailStatus(msg, kind) {
          if (!msg) {
            emailStatus.hidden = true;
            emailStatus.textContent = '';
            emailStatus.className = 'sp-qr-email-status';
            return;
          }
          emailStatus.hidden = false;
          emailStatus.className = `sp-qr-email-status${kind ? ` sp-qr-email-status--${kind}` : ''}`;
          emailStatus.textContent = msg;
        }

        async function loadEmailPreview() {
          previewWrap.textContent = '';
          const loadingNote = document.createElement('div');
          loadingNote.className = 'sp-qr-loading';
          loadingNote.textContent = 'Building email preview…';
          previewWrap.appendChild(loadingNote);
          previewWrap.hidden = false;
          previewBtn.textContent = 'Hide Preview';
          try {
            const authTok = getAuthToken();
            const res = await fetch('/api/qr/email/preview', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(authTok ? { Authorization: `Bearer ${authTok}` } : {}),
              },
              body: JSON.stringify({
                guestId: guestKey,
                to: emailInput.value.trim(),
              }),
            });
            const pData = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(pData.error || 'Could not load preview.');
            previewLoaded = true;
            previewWrap.textContent = '';
            const subjBar = document.createElement('div');
            subjBar.className = 'sp-qr-email-subject';
            subjBar.textContent = `Subject: ${pData.subject || 'Your Express Check-In QR Pass'}`;
            const frame = document.createElement('iframe');
            frame.className = 'sp-qr-email-iframe';
            frame.setAttribute('sandbox', '');
            frame.setAttribute('title', 'Guest QR Pass Email Preview');
            frame.srcdoc = String(pData.previewHtml || '');
            previewWrap.appendChild(subjBar);
            previewWrap.appendChild(frame);
          } catch (err) {
            previewWrap.textContent = '';
            const eDiv = document.createElement('div');
            eDiv.className = 'sp-qr-error';
            eDiv.textContent = err instanceof Error ? err.message : 'Could not load preview.';
            previewWrap.appendChild(eDiv);
          }
        }

        previewBtn.addEventListener('click', () => {
          if (!previewWrap.hidden) {
            previewWrap.hidden = true;
            previewBtn.textContent = 'Preview Email';
            return;
          }
          if (previewLoaded && previewWrap.querySelector('iframe')) {
            previewWrap.hidden = false;
            previewBtn.textContent = 'Hide Preview';
            return;
          }
          loadEmailPreview();
        });

        async function executeSendEmail(isAuto) {
          const recipient = emailInput.value.trim();
          if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(recipient)) {
            if (!isAuto) {
              setEmailStatus('Please enter a valid guest email address first.', 'error');
              emailInput.focus();
            }
            return;
          }
          sendingEmail = true;
          setEmailStatus(isAuto ? `Sending styled pass automatically to ${recipient}…` : '', '');
          renderEmailControls();
          try {
            const authTok = getAuthToken();
            const res = await fetch('/api/qr/email/send', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(authTok ? { Authorization: `Bearer ${authTok}` } : {}),
              },
              body: JSON.stringify({
                guestId: guestKey,
                to: recipient,
              }),
            });
            const sData = await res.json().catch(() => ({}));
            if (!res.ok) {
              if (sData.code === 'EMAIL_NOT_CONFIGURED') {
                emailConfigured = false;
              }
              throw new Error(sData.error || 'Could not send email.');
            }
            if (isAuto) {
              window.__spAutoEmailedGuests = window.__spAutoEmailedGuests || new Set();
              window.__spAutoEmailedGuests.add(guestKey);
            }
            setEmailStatus(
              isAuto
                ? `QR pass sent automatically to ${sData.to || recipient}!`
                : `QR pass email sent to ${sData.to || recipient}!`,
              'success'
            );
            showQrToast(`Pass emailed to ${sData.to || recipient}`);
          } catch (err) {
            setEmailStatus(err instanceof Error ? err.message : 'Could not send email.', 'error');
          } finally {
            sendingEmail = false;
            renderEmailControls();
          }
        }

        function renderEmailControls() {
          emailActionSlot.textContent = '';
          if (emailConfigured === false) {
            const setupNote = document.createElement('div');
            setupNote.className = 'sp-qr-email-note';
            setupNote.textContent =
              'To send automatically without connecting Gmail, add RESEND_API_KEY (and optional EMAIL_FROM) once in Settings → Secrets. Your styled email preview works right now.';
            emailActionSlot.appendChild(setupNote);
            return;
          }
          const sendBtn = document.createElement('button');
          sendBtn.type = 'button';
          sendBtn.className = 'sp-qr-btn sp-qr-btn--primary sp-qr-send-email-btn';
          sendBtn.disabled = sendingEmail || emailConfigured === null;
          sendBtn.textContent = sendingEmail
            ? 'Sending…'
            : emailConfigured === null
              ? 'Checking email setup…'
              : '✉ Send QR Pass Email';
          sendBtn.addEventListener('click', () => executeSendEmail(false));
          emailActionSlot.appendChild(sendBtn);
        }

        renderEmailControls();
        if (isAutoNew && emailInput.value.trim()) {
          loadEmailPreview();
        }
        body.appendChild(emailBox);

        fetch('/api/qr/email/status', { cache: 'no-store' })
          .then((r) => r.json())
          .then((st) => {
            emailConfigured = Boolean(st?.configured);
            renderEmailControls();
            window.__spAutoEmailedGuests = window.__spAutoEmailedGuests || new Set();
            if (
              emailConfigured &&
              isAutoNew &&
              emailInput.value.trim() &&
              !window.__spAutoEmailedGuests.has(guestKey)
            ) {
              executeSendEmail(true);
            }
          })
          .catch(() => {
            emailConfigured = false;
            renderEmailControls();
          });
      })
      .catch((err) => {
        body.textContent = '';
        const errBox = document.createElement('div');
        errBox.className = 'sp-qr-error';
        errBox.textContent = err instanceof Error ? err.message : 'Could not load QR pass.';
        body.appendChild(errBox);
      });
  }

  let jsQrPromise = null;
  function ensureJsQrLoaded() {
    if (typeof window.jsQR === 'function') return Promise.resolve(window.jsQR);
    if (jsQrPromise) return jsQrPromise;
    jsQrPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = './vendor/jsqr.js';
      s.async = true;
      s.onload = () => resolve(typeof window.jsQR === 'function' ? window.jsQR : null);
      s.onerror = () => {
        jsQrPromise = null;
        resolve(null);
      };
      document.head.appendChild(s);
    });
    return jsQrPromise;
  }

  async function decodeQrFromCanvas(canvas, detector) {
    if (detector) {
      try {
        const codes = await detector.detect(canvas);
        if (codes && codes.length && codes[0].rawValue) {
          return String(codes[0].rawValue);
        }
      } catch {}
    }
    const jsQR = await ensureJsQrLoaded();
    if (jsQR) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = jsQR(imgData.data, imgData.width, imgData.height, {
        inversionAttempts: 'dontInvert',
      });
      if (result && result.data) return String(result.data);
    }
    return null;
  }

  function openQrScanner() {
    const existing = document.getElementById('sp-qr-scanner-modal');
    if (existing) existing.remove();

    let stream = null;
    let scanTimer = null;
    let facingMode = 'environment';
    let torchOn = false;
    let busyVerifying = false;
    let closed = false;
    let detector = null;
    if (typeof window.BarcodeDetector === 'function') {
      try {
        detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        detector = null;
      }
    }

    ensureJsQrLoaded();

    const backdrop = document.createElement('div');
    backdrop.id = 'sp-qr-scanner-modal';
    backdrop.className = 'sp-qr-backdrop';
    backdrop.dataset.spInjected = '1';

    const card = document.createElement('div');
    card.className = 'sp-qr-card sp-qr-card--scanner';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'QR Code Scanner for Guest Check-In');

    // Header
    const head = document.createElement('div');
    head.className = 'sp-qr-card-head';
    const titleWrap = document.createElement('div');
    const kicker = document.createElement('div');
    kicker.className = 'sp-qr-kicker';
    kicker.textContent = 'Fast Check-In & Identity Verification';
    const title = document.createElement('h3');
    title.className = 'sp-qr-title';
    title.textContent = 'Scan Guest QR Pass';
    titleWrap.appendChild(kicker);
    titleWrap.appendChild(title);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-qr-close';
    closeBtn.setAttribute('aria-label', 'Close QR scanner');
    closeBtn.textContent = '×';
    head.appendChild(titleWrap);
    head.appendChild(closeBtn);

    const body = document.createElement('div');
    body.className = 'sp-qr-card-body';

    // Camera view container
    const camView = document.createElement('div');
    camView.className = 'sp-qr-cam-view';

    const stage = document.createElement('div');
    stage.className = 'sp-qr-stage';

    const video = document.createElement('video');
    video.setAttribute('autoplay', '');
    video.setAttribute('playsinline', '');
    video.muted = true;

    const overlay = document.createElement('div');
    overlay.className = 'sp-qr-reticle';
    const laser = document.createElement('div');
    laser.className = 'sp-qr-laser';
    overlay.appendChild(laser);

    const camMsg = document.createElement('div');
    camMsg.className = 'sp-qr-cam-status';
    camMsg.textContent = 'Starting camera…';

    stage.appendChild(video);
    stage.appendChild(overlay);
    stage.appendChild(camMsg);

    const controls = document.createElement('div');
    controls.className = 'sp-qr-controls';

    const flipBtn = document.createElement('button');
    flipBtn.type = 'button';
    flipBtn.className = 'sp-qr-btn';
    flipBtn.textContent = 'Flip Camera';

    const torchBtn = document.createElement('button');
    torchBtn.type = 'button';
    torchBtn.className = 'sp-qr-btn';
    torchBtn.textContent = 'Flashlight';
    torchBtn.hidden = true;

    const uploadLabel = document.createElement('button');
    uploadLabel.type = 'button';
    uploadLabel.className = 'sp-qr-btn';
    uploadLabel.textContent = 'Upload QR Image';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.hidden = true;

    controls.appendChild(flipBtn);
    controls.appendChild(torchBtn);
    controls.appendChild(uploadLabel);
    controls.appendChild(fileInput);

    // Manual code fallback form
    const manualForm = document.createElement('form');
    manualForm.className = 'sp-qr-manual';
    const manualInput = document.createElement('input');
    manualInput.type = 'text';
    manualInput.className = 'sp-qr-input';
    manualInput.placeholder = 'Or enter pass code / booking ref (e.g., SP-AB12C)';
    manualInput.setAttribute('aria-label', 'Pass code or booking reference');
    const manualBtn = document.createElement('button');
    manualBtn.type = 'submit';
    manualBtn.className = 'sp-qr-btn sp-qr-btn--primary';
    manualBtn.textContent = 'Verify';
    manualForm.appendChild(manualInput);
    manualForm.appendChild(manualBtn);

    const scanError = document.createElement('div');
    scanError.className = 'sp-qr-error';
    scanError.hidden = true;

    camView.appendChild(stage);
    camView.appendChild(controls);
    camView.appendChild(manualForm);
    camView.appendChild(scanError);

    // Verification result container
    const resultView = document.createElement('div');
    resultView.className = 'sp-qr-result';
    resultView.hidden = true;

    body.appendChild(camView);
    body.appendChild(resultView);

    card.appendChild(head);
    card.appendChild(body);
    backdrop.appendChild(card);

    const offscreen = document.createElement('canvas');

    function stopCamera() {
      if (scanTimer) {
        clearTimeout(scanTimer);
        scanTimer = null;
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      torchOn = false;
      torchBtn.classList.remove('is-active');
    }

    function onKey(ev) {
      if (ev.key === 'Escape') closeAll();
    }

    function closeAll() {
      closed = true;
      document.removeEventListener('keydown', onKey);
      stopCamera();
      backdrop.remove();
    }

    function showScanErr(msg) {
      if (!msg) {
        scanError.hidden = true;
        scanError.textContent = '';
      } else {
        scanError.hidden = false;
        scanError.textContent = msg;
      }
    }

    function renderVerificationResult(data) {
      stopCamera();
      camView.hidden = true;
      resultView.hidden = false;
      resultView.textContent = '';

      const banner = document.createElement('div');
      banner.className = 'sp-qr-verified-banner';
      const badge = document.createElement('span');
      badge.className = 'sp-qr-badge-ok';
      badge.textContent = data.sigVerified ? '✓ Authentic Pass Verified' : '✓ Guest Pass Found';
      const codeSpan = document.createElement('span');
      codeSpan.className = 'sp-qr-short-pill';
      codeSpan.textContent = data.shortCode || '';
      banner.appendChild(badge);
      if (data.shortCode) banner.appendChild(codeSpan);
      resultView.appendChild(banner);

      const g = data.guest;
      if (g) {
        const gCard = document.createElement('div');
        gCard.className = 'sp-qr-guest-box';
        const gName = [g.firstName, g.lastName].filter(Boolean).join(' ').trim() || 'Guest';
        const gTitle = document.createElement('div');
        gTitle.className = 'sp-qr-guest-name';
        gTitle.textContent = gName;
        gCard.appendChild(gTitle);

        const contactParts = [g.email, g.phone, g.nationality].filter(Boolean);
        if (contactParts.length) {
          const gSub = document.createElement('div');
          gSub.className = 'sp-qr-guest-sub';
          gSub.textContent = contactParts.join(' · ');
          gCard.appendChild(gSub);
        }

        // Identity verification section (shows saved local ID photo + ID type/number)
        const localDoc = window.__spGuestDocs ? window.__spGuestDocs.get(g.id) : null;
        const idTypeVal = g.idType || (localDoc && localDoc.idType) || '';
        const idNumVal = g.idNumber || (localDoc && localDoc.idNumber) || '';

        const idRow = document.createElement('div');
        idRow.className = 'sp-qr-id-row';

        if (localDoc && localDoc.dataUrl && isSafePreviewUrl(localDoc.dataUrl)) {
          if (localDoc.mimeType === 'application/pdf') {
            const pdfBadge = document.createElement('span');
            pdfBadge.className = 'sp-id-pdf-badge';
            pdfBadge.textContent = 'PDF ID';
            idRow.appendChild(pdfBadge);
          } else {
            const thumb = document.createElement('img');
            thumb.className = 'sp-qr-id-thumb';
            thumb.src = localDoc.dataUrl;
            thumb.alt = 'Saved guest ID photo';
            thumb.title = 'Click to enlarge ID';
            thumb.addEventListener('click', () => openLightbox(localDoc));
            idRow.appendChild(thumb);
          }
        }

        const idMeta = document.createElement('div');
        idMeta.className = 'sp-qr-id-meta';
        const idLabel = document.createElement('div');
        idLabel.className = 'sp-qr-id-label';
        idLabel.textContent = idTypeVal || idNumVal ? 'ID on File' : 'No ID recorded yet';
        const idVal = document.createElement('div');
        idVal.className = 'sp-qr-id-val';
        idVal.textContent = [idTypeVal, idNumVal].filter(Boolean).join(' · ') || 'Verify physical ID below before check-in';
        idMeta.appendChild(idLabel);
        idMeta.appendChild(idVal);
        idRow.appendChild(idMeta);
        gCard.appendChild(idRow);

        // Quick optional ID capture/input right during check-in
        const idEditRow = document.createElement('div');
        idEditRow.className = 'sp-qr-id-inputs';
        const typeSelect = document.createElement('select');
        typeSelect.className = 'sp-qr-input';
        typeSelect.setAttribute('aria-label', 'Verify ID type');
        ['', 'Passport', "Driver's License", 'National ID', 'Visa', 'Other'].forEach((opt) => {
          const o = document.createElement('option');
          o.value = opt;
          o.textContent = opt || 'ID Type (optional)';
          typeSelect.appendChild(o);
        });
        typeSelect.value = idTypeVal;
        const numInput = document.createElement('input');
        numInput.type = 'text';
        numInput.className = 'sp-qr-input';
        numInput.placeholder = 'Document # (optional)';
        numInput.value = idNumVal;
        numInput.setAttribute('aria-label', 'Verify ID number');
        idEditRow.appendChild(typeSelect);
        idEditRow.appendChild(numInput);
        gCard.appendChild(idEditRow);

        gCard._getIdFields = () => ({
          idType: typeSelect.value.trim(),
          idNumber: numInput.value.trim(),
        });
        resultView.appendChild(gCard);
      }

      const bList = Array.isArray(data.bookings) ? data.bookings : [];
      const bSectionTitle = document.createElement('div');
      bSectionTitle.className = 'sp-qr-section-title';
      bSectionTitle.textContent = `Bookings (${bList.length})`;
      resultView.appendChild(bSectionTitle);

      if (!bList.length) {
        const empty = document.createElement('div');
        empty.className = 'sp-qr-empty';
        empty.textContent = 'No bookings are linked to this guest yet. Create a booking on the Bookings page first.';
        resultView.appendChild(empty);
      } else {
        const gCardRef = resultView.querySelector('.sp-qr-guest-box');
        bList.forEach((b) => {
          const row = document.createElement('div');
          row.className = 'sp-qr-booking-card';

          const top = document.createElement('div');
          top.className = 'sp-qr-booking-top';
          const refEl = document.createElement('strong');
          refEl.textContent = `${b.reference || 'Booking'} · ${b.propertyName || 'Property'}`;
          const stEl = document.createElement('span');
          stEl.className = `sp-qr-status sp-qr-status--${b.status}`;
          stEl.textContent = b.status.replace(/_/g, ' ');
          top.appendChild(refEl);
          top.appendChild(stEl);
          row.appendChild(top);

          const detail = document.createElement('div');
          detail.className = 'sp-qr-booking-meta';
          const unit = [b.roomLabel, b.bedLabel].filter(Boolean).join(' · ') || 'Unassigned unit';
          const balText = b.balanceDue > 0 ? `Balance due: ${b.currency} ${b.balanceDue.toFixed(2)}` : 'Paid in full';
          detail.textContent = `${unit} · ${b.checkInDate} → ${b.checkOutDate} (${b.nights}n) · ${balText}`;
          row.appendChild(detail);

          if (b.canCheckIn) {
            const ciBtn = document.createElement('button');
            ciBtn.type = 'button';
            ciBtn.className = 'sp-qr-btn sp-qr-btn--primary sp-qr-checkin-btn';
            ciBtn.textContent = '✓ Verify Identity & Check In Now';
            ciBtn.addEventListener('click', async () => {
              ciBtn.disabled = true;
              ciBtn.textContent = 'Checking in…';
              try {
                const idFields = gCardRef && typeof gCardRef._getIdFields === 'function' ? gCardRef._getIdFields() : {};
                const token = getAuthToken();
                const res = await fetch('/api/qr/checkin', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                  },
                  body: JSON.stringify({
                    bookingId: b.id,
                    guestId: g ? g.id : '',
                    idType: idFields.idType || '',
                    idNumber: idFields.idNumber || '',
                  }),
                });
                const out = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(out.error || 'Check-in failed.');
                stEl.className = 'sp-qr-status sp-qr-status--checked_in';
                stEl.textContent = 'checked in';
                ciBtn.className = 'sp-qr-btn sp-qr-btn--success sp-qr-checkin-btn';
                ciBtn.textContent = '✓ Checked In';
                playScanChime();
                showQrToast(out.message || 'Guest checked in!');
              } catch (err) {
                ciBtn.disabled = false;
                ciBtn.textContent = '✓ Verify Identity & Check In Now';
                showQrToast(err instanceof Error ? err.message : 'Check-in failed.', true);
              }
            });
            row.appendChild(ciBtn);
          }

          resultView.appendChild(row);
        });
      }

      const foot = document.createElement('div');
      foot.className = 'sp-qr-result-foot';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'sp-qr-btn';
      nextBtn.textContent = 'Scan Next Guest';
      nextBtn.addEventListener('click', () => {
        resultView.hidden = true;
        camView.hidden = false;
        showScanErr('');
        manualInput.value = '';
        startCamera();
      });
      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'sp-qr-btn sp-qr-btn--primary';
      doneBtn.textContent = 'Done';
      doneBtn.addEventListener('click', closeAll);
      foot.appendChild(nextBtn);
      foot.appendChild(doneBtn);
      resultView.appendChild(foot);
    }

    async function verifyCode(rawCode) {
      const code = String(rawCode || '').trim();
      if (!code || busyVerifying) return;
      busyVerifying = true;
      showScanErr('');
      camMsg.textContent = 'Verifying pass…';
      try {
        const token = getAuthToken();
        if (!token) {
          throw new Error('Please sign in first to scan and check in guests.');
        }
        const res = await fetch('/api/qr/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not verify QR pass.');
        playScanChime();
        renderVerificationResult(data);
      } catch (err) {
        showScanErr(err instanceof Error ? err.message : 'Verification failed.');
        camMsg.textContent = 'Point camera at guest QR code';
      } finally {
        busyVerifying = false;
      }
    }

    function scheduleFrame() {
      if (closed || !stream) return;
      scanTimer = setTimeout(async () => {
        if (closed || !stream) return;
        if (!busyVerifying && video.readyState >= 2 && video.videoWidth > 0) {
          const maxW = 640;
          const scale = Math.min(1, maxW / video.videoWidth);
          offscreen.width = Math.max(1, Math.round(video.videoWidth * scale));
          offscreen.height = Math.max(1, Math.round(video.videoHeight * scale));
          const ctx = offscreen.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
          const decoded = await decodeQrFromCanvas(offscreen, detector);
          if (decoded) {
            await verifyCode(decoded);
            if (!resultView.hidden) return;
          }
        }
        scheduleFrame();
      }, 150);
    }

    async function startCamera() {
      stopCamera();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        camMsg.textContent = 'Camera unavailable — upload a QR image or enter the code below.';
        return;
      }
      camMsg.textContent = 'Starting camera…';
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (closed) {
          stopCamera();
          return;
        }
        video.srcObject = stream;
        await video.play().catch(() => {});
        camMsg.textContent = 'Align the guest QR pass inside the frame';

        const track = stream.getVideoTracks()[0];
        const caps = track && typeof track.getCapabilities === 'function' ? track.getCapabilities() : {};
        torchBtn.hidden = !caps || !caps.torch;
        scheduleFrame();
      } catch {
        camMsg.textContent = 'Camera permission denied or unavailable — upload a QR image or enter the code below.';
      }
    }

    flipBtn.addEventListener('click', () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      startCamera();
    });

    torchBtn.addEventListener('click', async () => {
      const track = stream && stream.getVideoTracks()[0];
      if (!track || typeof track.applyConstraints !== 'function') return;
      try {
        torchOn = !torchOn;
        await track.applyConstraints({ advanced: [{ torch: torchOn }] });
        torchBtn.classList.toggle('is-active', torchOn);
      } catch {
        torchOn = false;
      }
    });

    uploadLabel.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!f) return;
      showScanErr('');
      try {
        const objUrl = URL.createObjectURL(f);
        try {
          const img = await loadImageElement(objUrl);
          const maxW = 1024;
          const scale = Math.min(1, maxW / Math.max(img.width, img.height, 1));
          offscreen.width = Math.max(1, Math.round(img.width * scale));
          offscreen.height = Math.max(1, Math.round(img.height * scale));
          offscreen.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, offscreen.width, offscreen.height);
          const decoded = await decodeQrFromCanvas(offscreen, detector);
          if (!decoded) {
            throw new Error('No readable QR code was found in that image.');
          }
          await verifyCode(decoded);
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      } catch (err) {
        showScanErr(err instanceof Error ? err.message : 'Could not read QR image.');
      }
    });

    manualForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      verifyCode(manualInput.value);
    });

    closeBtn.addEventListener('click', closeAll);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeAll();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);
    startCamera();
  }

  window.__spQrPass = {
    openScanner: openQrScanner,
    openGuestPass: (guest) => openGuestQrPass(guest, false),
    onGuestCreated: (guest) => {
      if (!guest || !guest.id) return;
      setTimeout(() => openGuestQrPass(guest, true), 260);
    },
  };

  function init() {
    ensureBars();
    ensureAppAurora();
    ensureHelpAiWidget();
    bindModalDismiss();
    bindBillingPlanSwitchSync();
    runScan();
    showPendingToast();
    window.addEventListener(
      'scroll',
      () => {
        updateScrollBar();
        updateHeroParallax();
      },
      { passive: true }
    );
    window.addEventListener('hashchange', () => {
      cleanupInjected();
      setTimeout(() => {
        applyRouteEntrance();
        runScan();
        if (helpAiState.open) renderHelpAiPanel();
      }, 90);
    });

    const root = document.getElementById('root');
    if (root && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.addedNodes && m.addedNodes.length > 0 && !isOnlySpInjectedMutation(m)) {
            scheduleScan();
            return;
          }
        }
      });
      mo.observe(root, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
