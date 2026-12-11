// Digital Coffee Menu (12 Categories, Filters, Favorites & Customization Modal)

import { apiRequest } from '../api.js';
import {
  addToCart,
  calculateItemUnitPrice,
  closeModal,
  escapeHtml,
  openModal,
  showToast,
  state,
  updateCartItem,
} from '../state.js';

export function openCustomizeModal(product, existingCartItem = null) {
  const sizes = product.sizes && product.sizes.length ? product.sizes : ['Regular'];
  const draft = existingCartItem
    ? {
        temperature: existingCartItem.temperature,
        cup_size: existingCartItem.cup_size,
        sugar_level: existingCartItem.sugar_level,
        milk_preference: existingCartItem.milk_preference,
        quantity: existingCartItem.quantity,
      }
    : {
        temperature: product.hot_available ? 'Hot' : 'Cold',
        cup_size: sizes.includes('Regular') ? 'Regular' : sizes[0],
        sugar_level: 'Normal',
        milk_preference: product.milk_based ? 'Regular Milk' : 'No Milk',
        quantity: 1,
      };

  function renderModal() {
    const unitPrice = calculateItemUnitPrice({
      item_type: 'standard',
      product_id: product.id,
      base_price_pkr: product.price_pkr,
      cup_size: draft.cup_size,
      milk_preference: draft.milk_preference,
    });
    const tempChoices = [];
    if (product.hot_available) tempChoices.push('Hot');
    if (product.cold_available) tempChoices.push('Cold');

    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:start;gap:12px;margin-bottom:14px;">
        <div>
          <span class="eyebrow">${escapeHtml(product.category_name || 'Artisan Brew')}</span>
          <h3 style="margin:0;">${escapeHtml(product.name)}</h3>
        </div>
        <button class="btn-icon-close" id="modal-close-x">&times;</button>
      </div>
      <p style="font-size:0.88rem;color:var(--text-muted);margin-top:0;">${escapeHtml(product.description)}</p>

      <div class="form-group">
        <span class="form-label">Temperature</span>
        <div class="option-pills">
          ${tempChoices
            .map(
              (t) => `<button type="button" class="pill-btn ${draft.temperature === t ? 'active' : ''}" data-m-temp="${t}">${t === 'Hot' ? '☕ Hot' : '🧊 Cold'}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="form-group">
        <span class="form-label">Cup Size</span>
        <div class="option-pills">
          ${sizes
            .map(
              (s) => `<button type="button" class="pill-btn ${draft.cup_size === s ? 'active' : ''}" data-m-size="${escapeHtml(s)}">${escapeHtml(s)}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="two-col" style="gap:12px;">
        <div class="form-group">
          <label class="form-label">Sugar Level</label>
          <select class="form-control" id="m-sugar">
            ${['No Sugar', 'Less Sugar', 'Normal', 'Extra Sweet']
              .map((s) => `<option value="${s}" ${draft.sugar_level === s ? 'selected' : ''}>${s}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Milk Preference</label>
          <select class="form-control" id="m-milk">
            ${['Regular Milk', 'Skim Milk', 'Oat Milk', 'Almond Milk', 'No Milk']
              .map((m) => `<option value="${m}" ${draft.milk_preference === m ? 'selected' : ''}>${m}</option>`)
              .join('')}
          </select>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding-top:14px;border-top:1px solid var(--beige);flex-wrap:wrap;gap:12px;">
        <div>
          <small style="color:var(--text-muted);display:block;">Total (${draft.quantity} cup${draft.quantity > 1 ? 's' : ''})</small>
          <strong style="font-size:1.35rem;font-family:'Playfair Display',serif;">PKR ${(unitPrice * draft.quantity).toLocaleString()}</strong>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <button type="button" class="pill-btn" id="m-qty-dec">-</button>
          <strong>${draft.quantity}</strong>
          <button type="button" class="pill-btn" id="m-qty-inc">+</button>
          <button type="button" class="btn-primary" id="m-confirm-btn">
            ${existingCartItem ? 'Update Selection' : 'Add to Cart'}
          </button>
        </div>
      </div>
    `);

    const dialog = document.getElementById('modal-dialog');
    dialog.querySelector('#modal-close-x').onclick = closeModal;
    dialog.querySelectorAll('[data-m-temp]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.temperature = b.dataset.mTemp;
        renderModal();
      })
    );
    dialog.querySelectorAll('[data-m-size]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.cup_size = b.dataset.mSize;
        renderModal();
      })
    );
    dialog.querySelector('#m-sugar').onchange = (e) => { draft.sugar_level = e.target.value; };
    dialog.querySelector('#m-milk').onchange = (e) => { draft.milk_preference = e.target.value; renderModal(); };
    dialog.querySelector('#m-qty-dec').onclick = () => { if (draft.quantity > 1) { draft.quantity--; renderModal(); } };
    dialog.querySelector('#m-qty-inc').onclick = () => { if (draft.quantity < 20) { draft.quantity++; renderModal(); } };
    dialog.querySelector('#m-confirm-btn').onclick = () => {
      if (existingCartItem) {
        updateCartItem(existingCartItem.uid, draft);
        showToast(`Updated ${product.name} in cart.`, 'success');
      } else {
        addToCart({
          product_id: product.id,
          item_type: 'standard',
          item_name: product.name,
          image_url: product.image_url,
          primary_flavor: product.name,
          base_price_pkr: product.price_pkr,
          ...draft,
        });
      }
      closeModal();
    };
  }

  renderModal();
}

export function renderProductCard(product) {
  const isFav = state.favorites.includes(product.id);
  const availBadges = [];
  if (product.hot_available) availBadges.push('Hot');
  if (product.cold_available) availBadges.push('Cold');

  return `
    <article class="coffee-card" data-product-id="${product.id}">
      <div class="coffee-card-media">
        <img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}" loading="lazy" />
        <div class="card-badges">
          ${product.is_bestseller ? '<span class="badge badge-gold">Bestseller</span>' : ''}
          <span class="badge">${escapeHtml(product.category_name)}</span>
          ${!product.is_available ? '<span class="badge badge-danger">Sold Out</span>' : ''}
        </div>
        <button class="btn-fav ${isFav ? 'active' : ''}" data-fav-id="${product.id}" title="Save to Favorites">
          ${isFav ? '♥' : '♡'}
        </button>
      </div>
      <div class="coffee-card-body">
        <div class="coffee-card-title-row">
          <h3>${escapeHtml(product.name)}</h3>
          <span class="price-tag">PKR ${Number(product.price_pkr).toLocaleString()}</span>
        </div>
        <p class="coffee-card-desc">${escapeHtml(product.description)}</p>
        <div class="coffee-meta">
          <span class="meta-tag">${availBadges.join(' / ')}</span>
          <span class="meta-tag">${escapeHtml((product.sizes || []).join(', '))}</span>
          <span class="meta-tag">${escapeHtml(product.flavor_profile)}</span>
        </div>
        <div class="coffee-card-actions">
          <button class="btn-outline-dark btn-sm" data-customize-id="${product.id}" ${!product.is_available ? 'disabled' : ''}>
            Customize
          </button>
          <button class="btn-secondary btn-sm" style="flex:1;" data-quick-add="${product.id}" ${!product.is_available ? 'disabled' : ''}>
            ${product.is_available ? 'Add to Cart' : 'Unavailable'}
          </button>
        </div>
      </div>
    </article>
  `;
}

export function bindProductCardEvents(root) {
  root.querySelectorAll('[data-customize-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prod = state.products.find((p) => p.id === Number(btn.dataset.customizeId));
      if (!prod) return;
      if (prod.slug === 'signature-2in1-heritage-duo') {
        window.location.hash = '#/signature-cup';
        return;
      }
      openCustomizeModal(prod);
    });
  });

  root.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prod = state.products.find((p) => p.id === Number(btn.dataset.quickAdd));
      if (!prod || !prod.is_available) return;
      if (prod.slug === 'signature-2in1-heritage-duo') {
        window.location.hash = '#/signature-cup';
        return;
      }
      addToCart({
        product_id: prod.id,
        item_type: 'standard',
        item_name: prod.name,
        image_url: prod.image_url,
        primary_flavor: prod.name,
        base_price_pkr: prod.price_pkr,
        temperature: prod.hot_available ? 'Hot' : 'Cold',
        cup_size: (prod.sizes || []).includes('Regular') ? 'Regular' : (prod.sizes?.[0] || 'Regular'),
        sugar_level: 'Normal',
        milk_preference: prod.milk_based ? 'Regular Milk' : 'No Milk',
        quantity: 1,
      });
    });
  });

  root.querySelectorAll('[data-fav-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!state.user) {
        showToast('Sign in to save coffees to your Favorites!', 'info');
        window.location.hash = '#/account';
        return;
      }
      const pid = Number(btn.dataset.favId);
      try {
        const res = await apiRequest(`/api/favorites/${pid}`, { method: 'POST' });
        if (res.favorited) {
          if (!state.favorites.includes(pid)) state.favorites.push(pid);
        } else {
          state.favorites = state.favorites.filter((id) => id !== pid);
        }
        btn.classList.toggle('active', res.favorited);
        btn.textContent = res.favorited ? '♥' : '♡';
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

export function renderMenuPage(root) {
  let activeCategory = 'all';
  let tempFilter = 'all';
  let searchQuery = '';

  function render() {
    const filtered = state.products.filter((p) => {
      if (activeCategory !== 'all' && p.category_slug !== activeCategory) return false;
      if (tempFilter === 'hot' && !p.hot_available) return false;
      if (tempFilter === 'cold' && !p.cold_available) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category_name.toLowerCase().includes(q)
        );
      }
      return true;
    });

    root.innerHTML = `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <span class="eyebrow">12 Curated Brew Categories · PKR Pricing</span>
            <h2>Complete Digital Coffee Menu</h2>
            <p>
              Crafted fresh to order. Customize temperature, cup size, sugar, and milk — or build our signature 2-in-1 dual-flavor cup.
            </p>
          </div>

          <div class="category-tabs">
            <button class="pill-btn ${activeCategory === 'all' ? 'active' : ''}" data-cat="all">All (${state.products.length})</button>
            ${state.categories
              .map(
                (c) => `<button class="pill-btn ${activeCategory === c.slug ? 'active' : ''}" data-cat="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</button>`
              )
              .join('')}
          </div>

          <div class="filter-bar">
            <input
              type="search"
              id="menu-search"
              class="form-control"
              style="max-width:340px;"
              placeholder="Search espresso, Spanish latte, mocha..."
              value="${escapeHtml(searchQuery)}"
            />
            <div class="option-pills" style="margin-top:0;">
              <button class="pill-btn ${tempFilter === 'all' ? 'active' : ''}" data-tfilter="all">All Temps</button>
              <button class="pill-btn ${tempFilter === 'hot' ? 'active' : ''}" data-tfilter="hot">☕ Hot</button>
              <button class="pill-btn ${tempFilter === 'cold' ? 'active' : ''}" data-tfilter="cold">🧊 Cold / Iced</button>
              <a href="#/signature-cup" class="btn-primary btn-sm">Build 2-in-1 Cup</a>
            </div>
          </div>

          ${
            filtered.length
              ? `<div class="cards-grid">${filtered.map(renderProductCard).join('')}</div>`
              : `<div class="card-box" style="text-align:center;">No coffee items match your current filter. Try clearing the search or choosing another category.</div>`
          }
        </div>
      </section>
    `;

    root.querySelectorAll('[data-cat]').forEach((b) =>
      b.addEventListener('click', () => {
        activeCategory = b.dataset.cat;
        render();
      })
    );
    root.querySelectorAll('[data-tfilter]').forEach((b) =>
      b.addEventListener('click', () => {
        tempFilter = b.dataset.tfilter;
        render();
      })
    );
    const searchEl = root.querySelector('#menu-search');
    searchEl.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      render();
      const refocused = root.querySelector('#menu-search');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(searchQuery.length, searchQuery.length);
      }
    });
    bindProductCardEvents(root);
  }

  render();
}
