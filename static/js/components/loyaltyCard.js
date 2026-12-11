// Digital Vintage 8-Stamp Loyalty Card & Rewards Page

import { apiRequest } from '../api.js';
import { escapeHtml, loginDemo, showToast, state } from '../state.js';

export function renderLoyaltyPage(root) {
  let loyaltyData = null;
  let lastVoucher = '';
  let loading = Boolean(state.user);

  async function loadLoyalty() {
    if (!state.user) {
      loading = false;
      render();
      return;
    }
    try {
      loyaltyData = await apiRequest('/api/loyalty/me');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      loading = false;
      render();
    }
  }

  function render() {
    if (!state.user) {
      root.innerHTML = `
        <section class="section">
          <div class="container" style="max-width:760px;text-align:center;">
            <span class="eyebrow">8-Stamp Vintage Rewards</span>
            <h2>Digital Coffee Loyalty Card</h2>
            <p style="color:var(--text-muted);margin-bottom:24px;">
              Sign in or create a customer account to collect 1 verified digital stamp per completed order and unlock rewards at 8 stamps.
            </p>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-bottom:26px;">
              <a href="#/account" class="btn-primary">Sign In / Register</a>
              ${
                state.settings.demo_mode
                  ? `<button type="button" class="btn-outline-dark" id="btn-demo-loyalty-login">Try Demo Customer (7/8 Stamps)</button>`
                  : ''
              }
            </div>
            <div class="card-box" style="text-align:left;">
              <h4>Available 8-Stamp Rewards</h4>
              <ul>
                ${state.rewards
                  .map((r) => `<li><strong>${escapeHtml(r.title)}</strong> — ${escapeHtml(r.description)}</li>`)
                  .join('')}
              </ul>
            </div>
          </div>
        </section>
      `;
      const demoBtn = root.querySelector('#btn-demo-loyalty-login');
      if (demoBtn) {
        demoBtn.onclick = async () => {
          await loginDemo('customer');
          await loadLoyalty();
        };
      }
      return;
    }

    if (loading || !loyaltyData) {
      root.innerHTML = `<section class="section"><div class="container">Loading your loyalty card...</div></section>`;
      return;
    }

    const card = loyaltyData.card;
    const stampsCount = Number(card.stamps_count || 0);
    const target = Number(loyaltyData.stamps_target || 8);
    const earnedVisible = Math.min(target, stampsCount);
    const remaining = Math.max(0, target - stampsCount);
    const canRedeem = stampsCount >= target;

    root.innerHTML = `
      <section class="section">
        <div class="container" style="max-width:960px;">
          <div class="section-header">
            <span class="eyebrow">Customer Loyalty Program</span>
            <h2>Your Vintage Digital Loyalty Card</h2>
            <p>Each completed eligible order earns 1 verified stamp. Duplicate stamps for the same order are automatically blocked.</p>
          </div>

          ${
            lastVoucher
              ? `<div class="card-box" style="background:#FFF8E8;border-color:var(--caramel);margin-bottom:20px;">
                   <strong>🎉 Reward Redeemed!</strong> ${escapeHtml(lastVoucher)}
                 </div>`
              : ''
          }

          <div class="two-col" style="align-items:start;">
            <div class="loyalty-card-visual">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <div>
                  <span class="eyebrow" style="margin:0;">Card No. ${escapeHtml(card.card_number)}</span>
                  <h3 style="color:var(--cream);margin:4px 0 0;">${escapeHtml(state.user.full_name)}</h3>
                </div>
                <span class="badge badge-gold">${stampsCount} / ${target} Stamps</span>
              </div>

              <div class="stamp-grid">
                ${Array.from({ length: target }, (_, idx) => {
                  const earned = idx < earnedVisible;
                  return `<div class="stamp-slot ${earned ? 'earned' : ''}">${earned ? `☕<br/><small>Stamp ${idx + 1}</small>` : `Slot ${idx + 1}`}</div>`;
                }).join('')}
              </div>

              <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:0.84rem;color:var(--beige);">
                <span>${canRedeem ? '✨ Reward Unlocked! Choose a gift on the right.' : `${remaining} more completed order(s) to unlock a reward.`}</span>
                <span>Lifetime Stamps: ${card.total_lifetime_stamps} · Redeemed: ${card.rewards_redeemed}</span>
              </div>
            </div>

            <div class="card-box">
              <span class="eyebrow">8-Stamp Reward Vault</span>
              <h3 style="margin-bottom:12px;">Choose Your Reward</h3>
              ${loyaltyData.rewards
                .map(
                  (r) => `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--beige);">
                  <div>
                    <strong>${escapeHtml(r.title)}</strong>
                    <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(r.description)}</div>
                  </div>
                  <button
                    type="button"
                    class="btn-primary btn-sm"
                    data-redeem-id="${r.id}"
                    ${stampsCount < r.stamps_required ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}
                  >
                    Redeem (${r.stamps_required})
                  </button>
                </div>
              `
                )
                .join('')}

              ${
                loyaltyData.redemptions.length
                  ? `
                  <h4 style="margin-top:20px;margin-bottom:8px;">Past Redemptions</h4>
                  <ul style="padding-left:18px;margin:0;font-size:0.84rem;color:var(--text-muted);">
                    ${loyaltyData.redemptions
                      .map((rd) => `<li>${escapeHtml(rd.reward_title)} — ${escapeHtml(rd.redeemed_at)}</li>`)
                      .join('')}
                  </ul>
                `
                  : ''
              }
            </div>
          </div>
        </div>
      </section>
    `;

    root.querySelectorAll('[data-redeem-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const res = await apiRequest('/api/loyalty/redeem', {
            method: 'POST',
            body: JSON.stringify({ reward_id: Number(btn.dataset.redeemId) }),
          });
          lastVoucher = res.message;
          showToast(res.message, 'success');
          await loadLoyalty();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  render();
  loadLoyalty();
}
