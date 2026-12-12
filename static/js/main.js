// Main SPA Router, Header/Cart/Modal Sync, QR Table Simulator & Global Order Ready Watcher

import { apiRequest, subscribeOrderEvents } from './api.js';
import { renderAccountPage } from './components/account.js';
import { renderAdminDashboard } from './components/admin.js';
import { renderAiAssistantWidget } from './components/aiAssistant.js';
import { renderCartDrawer } from './components/cartDrawer.js';
import { renderContactPage } from './components/contact.js';
import { renderExperiencePage } from './components/experience.js';
import { renderHomePage } from './components/home.js';
import { renderLoyaltyPage } from './components/loyaltyCard.js';
import { renderMenuPage } from './components/menu.js';
import { renderOrderTrackerPage } from './components/orderTracker.js';
import { renderSignatureCupBuilder } from './components/signatureCup.js';
import { renderStoryPage } from './components/story.js';
import {
  closeModal,
  detectTableFromUrl,
  escapeHtml,
  getCartCount,
  loginDemo,
  openModal,
  refreshBootstrap,
  setActiveTable,
  showToast,
  state,
  subscribe,
} from './state.js';

let activeRouteCleanup = null;
let globalOrderUnsub = null;
let globalOrderPollTimer = null;
let revealObserver = null;

function openCartDrawer() {
  document.getElementById('cart-drawer').classList.add('open');
  renderCartDrawer(() => {
    startGlobalOrderWatch(state.activeOrderCode);
  });
}

function closeCartDrawer() {
  document.getElementById('cart-drawer').classList.remove('open');
}

function showReadyBanner(order) {
  if (!order || order.status !== 'Ready for Pickup') return;
  if (state.dismissedReadyCode === order.order_code) return;
  const banner = document.getElementById('ready-alert-banner');
  const codeSpan = document.getElementById('ready-alert-code');
  if (!banner || !codeSpan) return;
  codeSpan.textContent = order.order_code;
  banner.hidden = false;
}

function startGlobalOrderWatch(orderCode) {
  if (globalOrderUnsub) {
    globalOrderUnsub();
    globalOrderUnsub = null;
  }
  if (globalOrderPollTimer) {
    clearInterval(globalOrderPollTimer);
    globalOrderPollTimer = null;
  }
  if (!orderCode) return;

  const checkOrderStatus = () =>
    apiRequest(`/api/orders/track/${encodeURIComponent(orderCode)}`)
      .then((res) => {
        if (res.order.status === 'Ready for Pickup') showReadyBanner(res.order);
      })
      .catch(() => {});

  checkOrderStatus();
  globalOrderPollTimer = setInterval(checkOrderStatus, 12000);

  globalOrderUnsub = subscribeOrderEvents(orderCode, (updated) => {
    if (updated.status === 'Ready for Pickup') {
      showReadyBanner(updated);
      showToast(`Order ${updated.order_code}: Your coffee is ready!`, 'success');
    }
  });
}

function openQrSimulatorModal() {
  const origin = window.location.origin;
  openModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div>
        <span class="eyebrow" style="margin:0;">Table QR Ordering Demo</span>
        <h3 style="margin:2px 0 0;">Select or Scan a Café Table</h3>
      </div>
      <button class="btn-icon-close" id="qr-sim-close">&times;</button>
    </div>
    <p style="font-size:0.86rem;color:var(--text-muted);margin-top:0;">
      Each table has a unique scannable QR code linking to <code>/?table=T01</code>..<code>T05</code>. Click any table below to simulate scanning its QR code on your phone!
    </p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;margin-top:14px;">
      ${state.tables
        .map(
          (t) => `
        <div style="border:1px solid ${state.activeTable === t.table_code ? 'var(--caramel)' : 'var(--beige)'};background:var(--cream-soft);border-radius:12px;padding:12px;text-align:center;">
          <img src="/api/tables/${encodeURIComponent(t.table_code)}/qr.svg?base_url=${encodeURIComponent(origin)}" alt="${escapeHtml(t.table_name)}" style="width:110px;margin:0 auto 8px;border-radius:8px;" />
          <strong style="display:block;font-size:0.9rem;">${escapeHtml(t.table_name)}</strong>
          <small style="color:var(--text-muted);display:block;margin-bottom:8px;">${escapeHtml(t.zone)}</small>
          <button type="button" class="btn-primary btn-sm" style="width:100%;" data-pick-table="${escapeHtml(t.table_code)}">
            Scan ${escapeHtml(t.table_code)}
          </button>
        </div>
      `
        )
        .join('')}
    </div>
    ${
      state.activeTable
        ? `<div style="margin-top:16px;text-align:center;">
             <button type="button" class="btn-outline-dark btn-sm" id="qr-clear-table">Clear Table Selection (Switch to Counter Pickup)</button>
           </div>`
        : ''
    }
  `);

  const dialog = document.getElementById('modal-dialog');
  dialog.querySelector('#qr-sim-close').onclick = closeModal;
  dialog.querySelectorAll('[data-pick-table]').forEach((b) =>
    b.addEventListener('click', () => {
      const code = b.dataset.pickTable;
      setActiveTable(code);
      closeModal();
      showToast(`Table ${code} identified via QR! All orders will bind to ${code}.`, 'success');
      window.location.hash = '#/menu';
    })
  );
  const clr = dialog.querySelector('#qr-clear-table');
  if (clr) {
    clr.onclick = () => {
      setActiveTable('');
      closeModal();
      showToast('Switched to Counter Pickup.');
    };
  }
}

function syncChrome() {
  const cfg = state.settings || {};
  const cafeName = cfg.cafe_name || 'Qunooz-Brews';
  document.title = `${cafeName} — Smart Vintage Café`;

  const navName = document.getElementById('nav-cafe-name');
  const navTag = document.getElementById('nav-cafe-tagline');
  const footerName = document.getElementById('footer-cafe-name');
  const footerCopy = document.getElementById('footer-copy-name');
  const footerAddr = document.getElementById('footer-address');
  const footerHours = document.getElementById('footer-hours');
  const footerPhone = document.getElementById('footer-phone');
  const footerAi = document.getElementById('footer-ai-badge');

  if (navName) navName.textContent = cafeName;
  if (navTag) navTag.textContent = cfg.tagline || 'Vintage Soul · Smart Brewing';
  if (footerName) footerName.textContent = cafeName;
  if (footerCopy) footerCopy.textContent = cafeName;
  if (footerAddr) footerAddr.textContent = cfg.address || '';
  if (footerHours) footerHours.textContent = cfg.opening_hours || '';
  if (footerPhone) footerPhone.textContent = cfg.phone || '';
  if (footerAi) {
    footerAi.textContent = cfg.gemini_configured
      ? 'Google Gemini AI Active'
      : 'Rule-Based AI Demo Mode Active';
  }

  // Demo ribbon
  const ribbon = document.getElementById('demo-ribbon');
  if (ribbon) ribbon.hidden = !cfg.demo_mode;

  // Admin nav link visibility
  const adminLink = document.getElementById('nav-admin-link');
  if (adminLink) {
    adminLink.hidden = !(state.user && state.user.role === 'admin');
  }

  // Account button label
  const accBtn = document.getElementById('btn-nav-account');
  if (accBtn) {
    accBtn.textContent = state.user ? state.user.full_name.split(' ')[0] : 'Sign In';
  }

  // Table badge
  const tblBtn = document.getElementById('btn-table-indicator');
  const tblLbl = document.getElementById('table-badge-label');
  if (tblBtn && tblLbl) {
    if (state.activeTable) {
      tblBtn.classList.add('active');
      tblLbl.textContent = `Table ${state.activeTable}`;
    } else {
      tblBtn.classList.remove('active');
      tblLbl.textContent = 'Scan Table QR';
    }
  }

  // Cart badge + drawer re-render if open
  const cartBadge = document.getElementById('cart-count-badge');
  if (cartBadge) cartBadge.textContent = String(getCartCount());
  if (document.getElementById('cart-drawer')?.classList.contains('open')) {
    renderCartDrawer(() => startGlobalOrderWatch(state.activeOrderCode));
  }
}

function triggerPageAnimations(root) {
  root.classList.remove('route-enter');
  void root.offsetWidth;
  root.classList.add('route-enter');

  if (revealObserver) {
    revealObserver.disconnect();
    revealObserver = null;
  }

  const targets = root.querySelectorAll(
    '.anim-reveal, .section-header, .coffee-card, .corner-card, .card-box, .loyalty-card-visual, .qr-card, .cup-stage, .builder-panel'
  );

  root.querySelectorAll('.anim-stagger').forEach((grid) => {
    Array.from(grid.children).forEach((child, idx) => {
      child.style.setProperty('--stagger-delay', `${Math.min(idx * 75, 450)}ms`);
    });
  });

  if (typeof IntersectionObserver === 'undefined') {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const delay = entry.target.dataset.delay;
          if (delay) entry.target.style.setProperty('--stagger-delay', `${delay}ms`);
          entry.target.classList.add('is-visible');
          revealObserver?.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
  );

  targets.forEach((el) => {
    el.classList.add('qb-reveal-target');
    revealObserver.observe(el);
  });
}

function renderRoute() {
  if (activeRouteCleanup) {
    activeRouteCleanup();
    activeRouteCleanup = null;
  }

  const rawHash = window.location.hash.replace(/^#/, '') || '/';
  const [routePath, queryString = ''] = rawHash.split('?');
  const path = routePath.startsWith('/') ? routePath : `/${routePath}`;
  const queryParams = new URLSearchParams(queryString);

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === path);
  });
  document.getElementById('main-nav')?.classList.remove('open');

  const root = document.getElementById('app-root');
  if (!root) return;

  if (path === '/') {
    renderHomePage(root, { openQrSimulator: openQrSimulatorModal, openCart: openCartDrawer });
  } else if (path === '/story') {
    activeRouteCleanup = renderStoryPage(root);
    return;
  } else if (path === '/menu') {
    renderMenuPage(root);
  } else if (path === '/signature-cup') {
    root.innerHTML = `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <span class="eyebrow">Signature Dual-Chamber Invention</span>
            <h2>The 2-in-1 Coffee Cup Builder</h2>
            <p>Choose Single or Double Flavor compartments, customize temperature, size, milk &amp; sugar, and select a complimentary keepsake gift.</p>
          </div>
          <div id="page-signature-mount"></div>
        </div>
      </section>
    `;
    renderSignatureCupBuilder(root.querySelector('#page-signature-mount'), { compactHeading: false });
  } else if (path === '/ai-assistant') {
    root.innerHTML = `
      <section class="section">
        <div class="container">
          <div id="page-ai-mount"></div>
        </div>
      </section>
    `;
    renderAiAssistantWidget(root.querySelector('#page-ai-mount'));
  } else if (path === '/experience') {
    renderExperiencePage(root);
  } else if (path === '/track') {
    activeRouteCleanup = renderOrderTrackerPage(root, queryParams, showReadyBanner);
  } else if (path === '/loyalty') {
    renderLoyaltyPage(root);
  } else if (path === '/contact') {
    renderContactPage(root);
  } else if (path === '/account') {
    renderAccountPage(root);
  } else if (path === '/admin') {
    renderAdminDashboard(root);
  } else {
    window.location.hash = '#/';
    return;
  }

  triggerPageAnimations(root);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function initApp() {
  detectTableFromUrl();
  subscribe(syncChrome);

  document.getElementById('btn-open-cart').onclick = openCartDrawer;
  document.getElementById('btn-close-cart').onclick = closeCartDrawer;
  document.getElementById('cart-backdrop').onclick = closeCartDrawer;
  document.getElementById('modal-backdrop').onclick = closeModal;
  document.getElementById('btn-table-indicator').onclick = openQrSimulatorModal;
  document.getElementById('footer-qr-btn').onclick = openQrSimulatorModal;

  document.getElementById('btn-mobile-menu').onclick = () => {
    document.getElementById('main-nav').classList.toggle('open');
  };

  document.getElementById('btn-open-qr-sim').onclick = openQrSimulatorModal;
  document.getElementById('btn-quick-demo-cust').onclick = async () => {
    await loginDemo('customer');
    renderRoute();
  };
  document.getElementById('btn-quick-demo-admin').onclick = async () => {
    await loginDemo('admin');
    window.location.hash = '#/admin';
  };

  document.getElementById('btn-view-ready-order').onclick = () => {
    window.location.hash = `#/track?code=${encodeURIComponent(state.activeOrderCode)}`;
  };
  document.getElementById('btn-dismiss-ready-alert').onclick = () => {
    state.dismissedReadyCode = state.activeOrderCode;
    document.getElementById('ready-alert-banner').hidden = true;
  };

  try {
    await refreshBootstrap();
  } catch (err) {
    showToast('Unable to reach server API: ' + err.message, 'error');
  }

  if (state.activeTable) {
    showToast(`Table ${state.activeTable} QR detected! Orders will go to ${state.activeTable}.`, 'success');
  }
  if (state.activeOrderCode) {
    startGlobalOrderWatch(state.activeOrderCode);
  }

  window.addEventListener('hashchange', renderRoute);
  renderRoute();
}

initApp();
