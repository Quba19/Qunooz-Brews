// AI Coffee Recommendation Assistant ("FIND YOUR PERFECT COFFEE")

import { apiRequest } from '../api.js';
import { addToCart, escapeHtml, showToast, state } from '../state.js';

export function renderAiAssistantWidget(container) {
  const prefs = {
    temperature: 'hot',
    strength: 'medium',
    sweetness: 'medium',
    milk: 'milk',
    flavor: 'sweet',
    budget_pkr: 850,
  };

  let result = null;
  let loading = false;

  function render() {
    container.innerHTML = `
      <div class="ai-box">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:22px;">
          <div>
            <span class="eyebrow">Intelligent Barista Curation</span>
            <h2 style="color:var(--cream);margin:0;">FIND YOUR PERFECT COFFEE</h2>
          </div>
          <span class="badge badge-gold">
            ${state.settings.gemini_configured ? 'Google Gemini AI Active' : 'Rule-Based AI Demo Mode'}
          </span>
        </div>

        <div class="ai-grid">
          <div class="ai-pref-card">
            <div class="form-group">
              <span class="form-label">1. Hot or Cold Preference?</span>
              <div class="option-pills">
                ${[
                  ['hot', '☕ Hot Brew'],
                  ['cold', '🧊 Cold / Iced'],
                  ['either', '✨ Surprise Me'],
                ]
                  .map(([v, lbl]) => `<button type="button" class="pill-btn ${prefs.temperature === v ? 'active' : ''}" data-ai-temp="${v}">${lbl}</button>`)
                  .join('')}
              </div>
            </div>

            <div class="form-group">
              <span class="form-label">2. Roast Strength</span>
              <div class="option-pills">
                ${[
                  ['mild', 'Mild & Smooth'],
                  ['medium', 'Balanced'],
                  ['strong', 'Strong & Bold'],
                ]
                  .map(([v, lbl]) => `<button type="button" class="pill-btn ${prefs.strength === v ? 'active' : ''}" data-ai-str="${v}">${lbl}</button>`)
                  .join('')}
              </div>
            </div>

            <div class="form-group">
              <span class="form-label">3. Sweetness Level</span>
              <div class="option-pills">
                ${[
                  ['low', 'Less Sweet'],
                  ['medium', 'Balanced'],
                  ['sweet', 'Sweet & Creamy'],
                ]
                  .map(([v, lbl]) => `<button type="button" class="pill-btn ${prefs.sweetness === v ? 'active' : ''}" data-ai-swt="${v}">${lbl}</button>`)
                  .join('')}
              </div>
            </div>

            <div class="form-group">
              <span class="form-label">4. Milk-Based or Black Coffee?</span>
              <div class="option-pills">
                ${[
                  ['milk', '🥛 Milk-Based'],
                  ['black', '☕ Black Coffee'],
                  ['either', 'Either'],
                ]
                  .map(([v, lbl]) => `<button type="button" class="pill-btn ${prefs.milk === v ? 'active' : ''}" data-ai-milk="${v}">${lbl}</button>`)
                  .join('')}
              </div>
            </div>

            <div class="two-col" style="gap:12px;">
              <div class="form-group">
                <label class="form-label">5. Preferred Flavor</label>
                <select class="form-control" id="ai-flavor-select">
                  ${[
                    ['any', 'Any Signature Profile'],
                    ['sweet', 'Caramel / Vanilla / Spanish'],
                    ['chocolatey', 'Belgian Chocolate / Mocha'],
                    ['creamy', 'Hazelnut / Honey Creamy'],
                    ['bold', 'Rich Roasted Espresso'],
                    ['spiced', 'Cardamom / Brown Sugar'],
                    ['fruity', 'Floral / Citrus Single-Origin'],
                  ]
                    .map(([v, lbl]) => `<option value="${v}" ${prefs.flavor === v ? 'selected' : ''}>${lbl}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">6. Max Budget: PKR <span id="ai-budget-val">${prefs.budget_pkr}</span></label>
                <input type="range" id="ai-budget-range" min="450" max="1100" step="30" value="${prefs.budget_pkr}" style="width:100%;margin-top:10px;accent-color:var(--caramel);" />
              </div>
            </div>

            <button type="button" class="btn-primary" id="btn-run-ai" style="width:100%;" ${loading ? 'disabled' : ''}>
              ${loading ? 'Analyzing Taste Profile...' : 'Recommend My Perfect Coffee'}
            </button>
          </div>

          <div>
            ${
              result
                ? `
                <div style="margin-bottom:14px;">
                  <span class="badge" style="background:rgba(245,235,221,0.16);margin-bottom:8px;display:inline-block;">
                    ${escapeHtml(result.mode_label)}
                  </span>
                  <p style="color:var(--beige);margin:6px 0 14px;font-size:0.9rem;">${escapeHtml(result.summary)}</p>
                </div>

                ${result.recommendations
                  .map(
                    (rec) => `
                  <div class="ai-rec-card">
                    <img src="${escapeHtml(rec.image_url)}" alt="${escapeHtml(rec.name)}" />
                    <div style="flex:1;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                        <strong>${escapeHtml(rec.name)}</strong>
                        <span class="badge badge-gold">${rec.match_score}% Match · PKR ${Number(rec.price_pkr).toLocaleString()}</span>
                      </div>
                      <p style="font-size:0.82rem;color:var(--text-muted);margin:5px 0 10px;">${escapeHtml(rec.explanation)}</p>
                      <button type="button" class="btn-secondary btn-sm" data-ai-add="${rec.product_id}" data-ai-temp-pick="${escapeHtml(rec.recommended_temp)}">
                        Add ${escapeHtml(rec.recommended_temp)} to Cart
                      </button>
                    </div>
                  </div>
                `
                  )
                  .join('')}

                ${
                  result.signature_pairing
                    ? `
                    <div style="background:rgba(183,131,80,0.18);border:1px solid var(--caramel);border-radius:14px;padding:16px;margin-top:10px;">
                      <strong style="color:var(--cream);">✨ AI 2-in-1 Signature Cup Pairing Idea</strong>
                      <p style="margin:6px 0 10px;font-size:0.84rem;color:var(--beige);">
                        ${escapeHtml(result.signature_pairing.reason)}
                      </p>
                      <button type="button" class="btn-outline-cream btn-sm" id="btn-try-ai-pairing">
                        Customize "${escapeHtml(result.signature_pairing.primary_flavor)} + ${escapeHtml(result.signature_pairing.secondary_flavor)}"
                      </button>
                    </div>
                  `
                    : ''
                }
              `
                : `
                <div style="border:1px dashed rgba(220,203,181,0.35);border-radius:16px;padding:32px;text-align:center;">
                  <div style="font-size:2.4rem;margin-bottom:10px;">🤖☕</div>
                  <h3 style="color:var(--cream);margin-bottom:8px;">Ready to Curate Your Cup</h3>
                  <p style="color:var(--beige);font-size:0.9rem;margin:0;">
                    Tell our AI Coffee Assistant your taste preferences on the left and receive personalized recommendations directly from our live PKR menu — with full explanations and one-click cart ordering.
                  </p>
                </div>
              `
            }
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-ai-temp]').forEach((b) =>
      b.addEventListener('click', () => { prefs.temperature = b.dataset.aiTemp; render(); })
    );
    container.querySelectorAll('[data-ai-str]').forEach((b) =>
      b.addEventListener('click', () => { prefs.strength = b.dataset.aiStr; render(); })
    );
    container.querySelectorAll('[data-ai-swt]').forEach((b) =>
      b.addEventListener('click', () => { prefs.sweetness = b.dataset.aiSwt; render(); })
    );
    container.querySelectorAll('[data-ai-milk]').forEach((b) =>
      b.addEventListener('click', () => { prefs.milk = b.dataset.aiMilk; render(); })
    );

    const flSel = container.querySelector('#ai-flavor-select');
    if (flSel) flSel.addEventListener('change', (e) => { prefs.flavor = e.target.value; });

    const rangeEl = container.querySelector('#ai-budget-range');
    const rangeVal = container.querySelector('#ai-budget-val');
    if (rangeEl) {
      rangeEl.addEventListener('input', (e) => {
        prefs.budget_pkr = Number(e.target.value);
        if (rangeVal) rangeVal.textContent = String(prefs.budget_pkr);
      });
    }

    const runBtn = container.querySelector('#btn-run-ai');
    if (runBtn) {
      runBtn.addEventListener('click', async () => {
        loading = true;
        render();
        try {
          result = await apiRequest('/api/ai/recommend', {
            method: 'POST',
            body: JSON.stringify(prefs),
          });
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          loading = false;
          render();
        }
      });
    }

    container.querySelectorAll('[data-ai-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = Number(btn.dataset.aiAdd);
        const prod = state.products.find((p) => p.id === pid);
        if (!prod) return;
        addToCart({
          product_id: prod.id,
          item_type: 'standard',
          item_name: prod.name,
          image_url: prod.image_url,
          primary_flavor: prod.name,
          base_price_pkr: prod.price_pkr,
          temperature: btn.dataset.aiTempPick || 'Hot',
          cup_size: (prod.sizes || []).includes('Regular') ? 'Regular' : (prod.sizes?.[0] || 'Regular'),
          sugar_level: prefs.sweetness === 'low' ? 'Less Sugar' : prefs.sweetness === 'sweet' ? 'Extra Sweet' : 'Normal',
          milk_preference: prefs.milk === 'black' ? 'No Milk' : 'Regular Milk',
          quantity: 1,
        });
      });
    });

    const pairBtn = container.querySelector('#btn-try-ai-pairing');
    if (pairBtn && result?.signature_pairing) {
      pairBtn.addEventListener('click', () => {
        state.signatureDraft = {
          cup_mode: 'double',
          primary_flavor: result.signature_pairing.primary_flavor,
          secondary_flavor: result.signature_pairing.secondary_flavor,
          temperature: result.signature_pairing.temperature || 'Hot',
          cup_size: 'Regular',
          sugar_level: 'Normal',
          milk_preference: 'Regular Milk',
          surprise_gift: 'Brass Coffee Keychain',
        };
        window.location.hash = '#/signature-cup';
      });
    }
  }

  render();
}
