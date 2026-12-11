// Customer Account (Registration, Login, Demo Login, Orders, Favorites, Loyalty Shortcut)

import { apiRequest, setAuthToken } from '../api.js';
import { escapeHtml, loginDemo, logoutUser, refreshBootstrap, showToast, state } from '../state.js';
import { openCustomizeModal } from './menu.js';

export function renderAccountPage(root) {
  let mode = 'login'; // login | register
  let myOrders = [];
  let loadedOrders = false;

  async function loadProfileOrders() {
    if (!state.user) return;
    try {
      const res = await apiRequest('/api/orders/my');
      myOrders = res.orders || [];
      loadedOrders = true;
      render();
    } catch {
      loadedOrders = true;
    }
  }

  function render() {
    if (!state.user) {
      root.innerHTML = `
        <section class="section">
          <div class="container" style="max-width:540px;">
            <div class="card-box">
              <div style="text-align:center;margin-bottom:20px;">
                <span class="eyebrow">Member Access</span>
                <h2>${mode === 'login' ? 'Welcome Back' : 'Create Your Account'}</h2>
                <p style="color:var(--text-muted);font-size:0.88rem;margin:0;">
                  Track orders, save favorite coffees, and collect 8 vintage loyalty stamps.
                </p>
              </div>

              <div class="option-pills" style="justify-content:center;margin-bottom:20px;">
                <button type="button" class="pill-btn ${mode === 'login' ? 'active' : ''}" id="tab-login">Sign In</button>
                <button type="button" class="pill-btn ${mode === 'register' ? 'active' : ''}" id="tab-register">Create Account</button>
              </div>

              <form id="auth-form">
                ${
                  mode === 'register'
                    ? `
                    <div class="form-group">
                      <label class="form-label">Full Name</label>
                      <input type="text" id="auth-name" class="form-control" required placeholder="e.g. Sara Ali" />
                    </div>
                    <div class="form-group">
                      <label class="form-label">Phone Number (optional)</label>
                      <input type="text" id="auth-phone" class="form-control" placeholder="+92 300 0000000" />
                    </div>
                  `
                    : ''
                }
                <div class="form-group">
                  <label class="form-label">Email Address</label>
                  <input type="email" id="auth-email" class="form-control" required placeholder="you@example.com" />
                </div>
                <div class="form-group">
                  <label class="form-label">Password</label>
                  <input type="password" id="auth-pass" class="form-control" required minlength="6" placeholder="Minimum 6 characters" />
                </div>
                <button type="submit" class="btn-primary" style="width:100%;">
                  ${mode === 'login' ? 'Sign In' : 'Create Customer Account'}
                </button>
              </form>

              ${
                state.settings.demo_mode
                  ? `
                  <div style="margin-top:22px;padding-top:18px;border-top:1px dashed var(--beige);">
                    <span class="eyebrow">University Demo Shortcuts</span>
                    <p style="font-size:0.8rem;color:var(--text-muted);margin:0 0 10px;">
                      One-click demo accounts for classroom evaluation (clearly flagged as demo users):
                    </p>
                    <div style="display:flex;gap:10px;flex-wrap:wrap;">
                      <button type="button" class="btn-outline-dark btn-sm" id="btn-acc-demo-cust">Demo Customer (Ayesha · 7/8 Stamps)</button>
                      <button type="button" class="btn-secondary btn-sm" id="btn-acc-demo-admin">Demo Café Admin</button>
                    </div>
                  </div>
                `
                  : ''
              }
            </div>
          </div>
        </section>
      `;

      root.querySelector('#tab-login').onclick = () => { mode = 'login'; render(); };
      root.querySelector('#tab-register').onclick = () => { mode = 'register'; render(); };

      root.querySelector('#auth-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
          const body = {
            email: root.querySelector('#auth-email').value.trim(),
            password: root.querySelector('#auth-pass').value,
          };
          if (mode === 'register') {
            body.full_name = root.querySelector('#auth-name').value.trim();
            body.phone = root.querySelector('#auth-phone').value.trim();
          }
          const res = await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(body) });
          setAuthToken(res.token);
          await refreshBootstrap();
          showToast(`Welcome, ${res.user.full_name}!`, 'success');
          if (res.user.role === 'admin') window.location.hash = '#/admin';
          else loadProfileOrders();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      const dc = root.querySelector('#btn-acc-demo-cust');
      if (dc) dc.onclick = async () => { await loginDemo('customer'); await loadProfileOrders(); };
      const da = root.querySelector('#btn-acc-demo-admin');
      if (da) da.onclick = async () => { await loginDemo('admin'); window.location.hash = '#/admin'; };
      return;
    }

    const favProducts = state.products.filter((p) => state.favorites.includes(p.id));

    root.innerHTML = `
      <section class="section">
        <div class="container">
          <div class="card-box" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;margin-bottom:26px;">
            <div>
              <span class="eyebrow">${state.user.is_demo ? 'Demo Account' : 'Verified Member'} · ${escapeHtml(state.user.role.toUpperCase())}</span>
              <h2 style="margin:0;">${escapeHtml(state.user.full_name)}</h2>
              <small style="color:var(--text-muted);">${escapeHtml(state.user.email)} ${state.user.phone ? ' · ' + escapeHtml(state.user.phone) : ''}</small>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <a href="#/loyalty" class="btn-primary btn-sm">My Loyalty Card</a>
              ${state.user.role === 'admin' ? `<a href="#/admin" class="btn-secondary btn-sm">Open Admin Dashboard</a>` : ''}
              <button type="button" class="btn-outline-dark btn-sm" id="btn-logout">Sign Out</button>
            </div>
          </div>

          <div class="two-col">
            <div class="card-box">
              <span class="eyebrow">Order History &amp; Live Orders</span>
              <h3>Your Coffee Orders</h3>
              ${
                !loadedOrders
                  ? '<p>Loading orders...</p>'
                  : myOrders.length
                  ? myOrders
                      .map(
                        (o) => `
                    <div style="padding:12px 0;border-bottom:1px solid var(--beige);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                      <div>
                        <strong>${escapeHtml(o.order_code)}</strong>
                        <span class="badge ${o.status === 'Ready for Pickup' ? 'badge-gold' : ''}" style="margin-left:6px;">${escapeHtml(o.status)}</span>
                        <div style="font-size:0.8rem;color:var(--text-muted);margin-top:3px;">
                          PKR ${Number(o.total_pkr).toLocaleString()} · ${o.items.length} item(s) · ${escapeHtml(o.created_at)}
                        </div>
                      </div>
                      <a href="#/track?code=${encodeURIComponent(o.order_code)}" class="btn-outline-dark btn-sm">Track</a>
                    </div>
                  `
                      )
                      .join('')
                  : '<p style="color:var(--text-muted);">No orders placed yet. Explore the menu to order your first coffee!</p>'
              }
            </div>

            <div class="card-box">
              <span class="eyebrow">Saved Brews</span>
              <h3>Your Favorite Coffees</h3>
              ${
                favProducts.length
                  ? favProducts
                      .map(
                        (p) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--beige);gap:10px;">
                      <div>
                        <strong>${escapeHtml(p.name)}</strong>
                        <div style="font-size:0.8rem;color:var(--text-muted);">PKR ${Number(p.price_pkr).toLocaleString()}</div>
                      </div>
                      <button type="button" class="btn-secondary btn-sm" data-fav-order="${p.id}">Order</button>
                    </div>
                  `
                      )
                      .join('')
                  : '<p style="color:var(--text-muted);">Tap the heart icon ♡ on any coffee in the Menu to save it here.</p>'
              }
            </div>
          </div>
        </div>
      </section>
    `;

    root.querySelector('#btn-logout').onclick = async () => {
      await logoutUser();
      render();
    };
    root.querySelectorAll('[data-fav-order]').forEach((b) =>
      b.addEventListener('click', () => {
        const prod = state.products.find((p) => p.id === Number(b.dataset.favOrder));
        if (prod) openCustomizeModal(prod);
      })
    );
  }

  render();
  if (state.user) loadProfileOrders();
}
