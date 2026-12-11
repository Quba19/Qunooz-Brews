// Interactive Signature 2-in-1 Coffee Cup Builder

import { addToCart, calculateItemUnitPrice, escapeHtml, state } from '../state.js';

const SURPRISE_GIFTS = [
  { id: 'Brass Coffee Keychain', icon: '🗝️', desc: 'Vintage miniature coffee-bean brass charm' },
  { id: 'Artisanal Dark Chocolate', icon: '🍫', desc: 'Single-origin handmade cocoa truffle' },
  { id: 'Vintage Caramel Candy', icon: '🍬', desc: 'Classic butterscotch espresso drop' },
];

export function renderSignatureCupBuilder(container, options = {}) {
  const flavorItems = state.products.filter((p) => p.is_signature_flavor && p.is_available);
  const defaultFlavors = flavorItems.length
    ? flavorItems
    : [
        { name: 'Royal Spanish Latte', accent_color: '#C98D56' },
        { name: 'Belgian Dark Mocha', accent_color: '#542E21' },
      ];

  const draft = state.signatureDraft || {
    cup_mode: 'double',
    primary_flavor: defaultFlavors[0]?.name || 'Royal Spanish Latte',
    secondary_flavor: defaultFlavors[1]?.name || 'Belgian Dark Mocha',
    temperature: 'Hot',
    cup_size: 'Regular',
    sugar_level: 'Normal',
    milk_preference: 'Regular Milk',
    surprise_gift: SURPRISE_GIFTS[0].id,
  };

  function getFlavorColor(name) {
    const match = state.products.find((p) => p.name === name);
    return match ? match.accent_color : '#6F4E37';
  }

  function updateUI() {
    const unitPrice = calculateItemUnitPrice({
      item_type: 'signature_2in1',
      cup_mode: draft.cup_mode,
      cup_size: draft.cup_size,
      milk_preference: draft.milk_preference,
    });
    const c1 = getFlavorColor(draft.primary_flavor);
    const c2 = getFlavorColor(draft.secondary_flavor);
    const isDouble = draft.cup_mode === 'double';
    const isCold = draft.temperature === 'Cold';
    const giftObj = SURPRISE_GIFTS.find((g) => g.id === draft.surprise_gift) || SURPRISE_GIFTS[0];

    container.innerHTML = `
      <div class="signature-grid">
        <div class="cup-stage">
          <div class="cup-stage-badge">${isDouble ? 'Double Compartment Stacked Cup' : 'Single Compartment Signature Cup'}</div>
          <div class="stacked-cup-visual">
            ${
              !isCold
                ? '<div class="cup-steam"><span></span><span></span><span></span></div>'
                : '<div style="height:28px;color:#DCCBB5;font-size:0.8rem;">❄️ Chilled Over Crystal Ice</div>'
            }
            <div class="cup-lid"></div>
            <div class="cup-shell">
              <div class="cup-chamber ${!isDouble ? 'single-expanded' : ''}" style="background: linear-gradient(160deg, ${c1}, #2A160E);">
                <small>${isDouble ? 'Upper Chamber' : 'Full Signature Chamber'}</small>
                <strong>${escapeHtml(draft.primary_flavor)}</strong>
                ${isCold ? '<div class="cup-ice-dots"><span></span><span></span><span></span></div>' : ''}
              </div>
              ${
                isDouble
                  ? `
                  <div class="cup-divider" title="Aromatic Chamber Divider"></div>
                  <div class="cup-chamber" style="background: linear-gradient(160deg, ${c2}, #1D100A);">
                    <small>Lower Chamber</small>
                    <strong>${escapeHtml(draft.secondary_flavor)}</strong>
                    ${isCold ? '<div class="cup-ice-dots"><span></span><span></span></div>' : ''}
                  </div>
                `
                  : ''
              }
            </div>
          </div>

          <div style="font-size:0.85rem;color:#DCCBB5;margin-bottom:8px;">
            ${escapeHtml(draft.temperature)} · ${escapeHtml(draft.cup_size)} · ${escapeHtml(draft.milk_preference)} · ${escapeHtml(draft.sugar_level)} Sugar
          </div>
          <div class="gift-preview-pill">
            <span>${giftObj.icon}</span>
            <span>Includes Surprise Gift: <strong>${escapeHtml(giftObj.id)}</strong></span>
          </div>
        </div>

        <div class="builder-panel">
          ${
            options.compactHeading
              ? `<span class="eyebrow">Our Iconic Invention</span>
                 <h2 style="margin-bottom:8px;">Signature 2-in-1 Stacked Cup</h2>
                 <p style="color:var(--text-muted);font-size:0.92rem;margin-top:0;">
                   Why choose one flavor when our split-chamber cup serves two handcrafted brews — paired with a vintage keepsake gift.
                 </p>`
              : ''
          }

          <div class="form-group">
            <span class="form-label">1. Choose Cup Architecture</span>
            <div class="option-pills">
              <button type="button" class="pill-btn ${!isDouble ? 'active' : ''}" data-mode="single">
                Option A: Single Cup (PKR ${state.settings.signature_base_single_pkr || 650})
              </button>
              <button type="button" class="pill-btn ${isDouble ? 'active' : ''}" data-mode="double">
                Option B: Double 2-in-1 Cup (PKR ${state.settings.signature_base_double_pkr || 890})
              </button>
            </div>
          </div>

          <div class="${isDouble ? 'two-col' : ''}" style="gap:14px;">
            <div class="form-group">
              <label class="form-label">${isDouble ? '2. Upper Chamber Flavor' : '2. Coffee Flavor'}</label>
              <select class="form-control" id="sig-primary-select">
                ${defaultFlavors
                  .map(
                    (f) => `<option value="${escapeHtml(f.name)}" ${f.name === draft.primary_flavor ? 'selected' : ''}>${escapeHtml(f.name)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            ${
              isDouble
                ? `
                <div class="form-group">
                  <label class="form-label">3. Lower Chamber Flavor</label>
                  <select class="form-control" id="sig-secondary-select">
                    ${defaultFlavors
                      .map(
                        (f) => `<option value="${escapeHtml(f.name)}" ${f.name === draft.secondary_flavor ? 'selected' : ''}>${escapeHtml(f.name)}</option>`
                      )
                      .join('')}
                  </select>
                </div>
              `
                : ''
            }
          </div>

          <div class="two-col" style="gap:14px;">
            <div class="form-group">
              <span class="form-label">Temperature</span>
              <div class="option-pills">
                ${['Hot', 'Cold']
                  .map(
                    (t) => `<button type="button" class="pill-btn ${draft.temperature === t ? 'active' : ''}" data-temp="${t}">${t === 'Hot' ? '☕ Hot' : '🧊 Cold'}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="form-group">
              <span class="form-label">Cup Size</span>
              <div class="option-pills">
                ${['Small', 'Regular', 'Large']
                  .map(
                    (s) => `<button type="button" class="pill-btn ${draft.cup_size === s ? 'active' : ''}" data-size="${s}">${s}</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="two-col" style="gap:14px;">
            <div class="form-group">
              <label class="form-label">Sugar Preference</label>
              <select class="form-control" id="sig-sugar-select">
                ${['No Sugar', 'Less Sugar', 'Normal', 'Extra Sweet']
                  .map((s) => `<option value="${s}" ${draft.sugar_level === s ? 'selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Milk Preference</label>
              <select class="form-control" id="sig-milk-select">
                ${['Regular Milk', 'Skim Milk', 'Oat Milk', 'Almond Milk', 'No Milk']
                  .map((m) => `<option value="${m}" ${draft.milk_preference === m ? 'selected' : ''}>${m}${m === 'Oat Milk' || m === 'Almond Milk' ? ' (+PKR 90)' : ''}</option>`)
                  .join('')}
              </select>
            </div>
          </div>

          <div class="form-group">
            <span class="form-label">Complimentary Surprise Keepsake Gift</span>
            <div class="option-pills">
              ${SURPRISE_GIFTS.map(
                (g) => `<button type="button" class="pill-btn ${draft.surprise_gift === g.id ? 'active' : ''}" data-gift="${escapeHtml(g.id)}">${g.icon} ${escapeHtml(g.id)}</button>`
              ).join('')}
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--beige);">
            <div>
              <small style="color:var(--text-muted);display:block;">Custom Cup Price</small>
              <strong style="font-size:1.45rem;font-family:'Playfair Display',serif;">PKR ${unitPrice.toLocaleString()}</strong>
            </div>
            <button type="button" class="btn-primary" id="btn-add-signature-cup">
              Add Signature Cup to Cart
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-mode]').forEach((btn) =>
      btn.addEventListener('click', () => {
        draft.cup_mode = btn.dataset.mode;
        state.signatureDraft = { ...draft };
        updateUI();
      })
    );
    container.querySelectorAll('[data-temp]').forEach((btn) =>
      btn.addEventListener('click', () => {
        draft.temperature = btn.dataset.temp;
        state.signatureDraft = { ...draft };
        updateUI();
      })
    );
    container.querySelectorAll('[data-size]').forEach((btn) =>
      btn.addEventListener('click', () => {
        draft.cup_size = btn.dataset.size;
        state.signatureDraft = { ...draft };
        updateUI();
      })
    );
    container.querySelectorAll('[data-gift]').forEach((btn) =>
      btn.addEventListener('click', () => {
        draft.surprise_gift = btn.dataset.gift;
        state.signatureDraft = { ...draft };
        updateUI();
      })
    );

    const pSel = container.querySelector('#sig-primary-select');
    if (pSel) pSel.addEventListener('change', (e) => { draft.primary_flavor = e.target.value; state.signatureDraft = { ...draft }; updateUI(); });

    const sSel = container.querySelector('#sig-secondary-select');
    if (sSel) sSel.addEventListener('change', (e) => { draft.secondary_flavor = e.target.value; state.signatureDraft = { ...draft }; updateUI(); });

    const sugSel = container.querySelector('#sig-sugar-select');
    if (sugSel) sugSel.addEventListener('change', (e) => { draft.sugar_level = e.target.value; state.signatureDraft = { ...draft }; updateUI(); });

    const milkSel = container.querySelector('#sig-milk-select');
    if (milkSel) milkSel.addEventListener('change', (e) => { draft.milk_preference = e.target.value; state.signatureDraft = { ...draft }; updateUI(); });

    const addBtn = container.querySelector('#btn-add-signature-cup');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        const sigProd = state.products.find((p) => p.slug === 'signature-2in1-heritage-duo');
        addToCart({
          product_id: sigProd ? sigProd.id : null,
          item_type: 'signature_2in1',
          item_name:
            draft.cup_mode === 'double'
              ? `Signature 2-in-1 Cup (${draft.primary_flavor} + ${draft.secondary_flavor})`
              : `Signature Single Cup (${draft.primary_flavor})`,
          image_url: '/static/images/signature-2in1-cup.jpg',
          cup_mode: draft.cup_mode,
          primary_flavor: draft.primary_flavor,
          secondary_flavor: draft.cup_mode === 'double' ? draft.secondary_flavor : '',
          temperature: draft.temperature,
          cup_size: draft.cup_size,
          sugar_level: draft.sugar_level,
          milk_preference: draft.milk_preference,
          surprise_gift: draft.surprise_gift,
          quantity: 1,
        });
      });
    }
  }

  updateUI();
}
