// Secure Role-Guarded Admin Dashboard (Orders, AI Analytics, Menu CRUD, QR Codes, Loyalty & Café Info)

import { apiRequest } from '../api.js';
import {
  closeModal,
  escapeHtml,
  loginDemo,
  openModal,
  refreshBootstrap,
  setActiveTable,
  showToast,
  state,
} from '../state.js';

export function renderAdminDashboard(root) {
  let activeTab = 'orders'; // orders | analytics | menu | tables | loyalty | settings
  let analyticsScope = 'all'; // all | real | demo
  let overview = null;
  let analytics = null;
  let loading = true;

  async function loadAdminData() {
    if (!state.user || state.user.role !== 'admin') {
      loading = false;
      render();
      return;
    }
    try {
      const [ov, an] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest(`/api/admin/analytics?scope=${encodeURIComponent(analyticsScope)}`),
      ]);
      overview = ov;
      analytics = an;
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      loading = false;
      render();
    }
  }

  function renderAccessGate() {
    root.innerHTML = `
      <section class="section">
        <div class="container" style="max-width:600px;text-align:center;">
          <div class="card-box">
            <span class="eyebrow">Role-Based Access Control</span>
            <h2>Admin Dashboard Restricted</h2>
            <p style="color:var(--text-muted);">
              ${
                state.user
                  ? `You are currently signed in as a Customer (${escapeHtml(state.user.email)}). Customers cannot access café administration.`
                  : 'Please sign in with an administrator account to manage orders, menu pricing, QR tables, and AI analytics.'
              }
            </p>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:18px;">
              <a href="#/account" class="btn-outline-dark">Sign In as Admin</a>
              ${
                state.settings.demo_mode
                  ? `<button type="button" class="btn-primary" id="btn-admin-gate-demo">Demo Admin Login</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      </section>
    `;
    const btn = root.querySelector('#btn-admin-gate-demo');
    if (btn) {
      btn.onclick = async () => {
        await loginDemo('admin');
        loading = true;
        render();
        await loadAdminData();
      };
    }
  }

  function renderBarList(items, labelKey, countKey) {
    if (!items || !items.length) {
      return '<p style="color:var(--text-muted);font-size:0.86rem;">No order data in this scope yet.</p>';
    }
    const maxVal = Math.max(...items.map((i) => Number(i[countKey] || 0)), 1);
    return items
      .map((item) => {
        const val = Number(item[countKey] || 0);
        const pct = Math.round((val / maxVal) * 100);
        return `
          <div class="chart-bar-row">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(item[labelKey])}">${escapeHtml(item[labelKey])}</span>
            <div class="chart-track"><div class="chart-fill" style="width:${pct}%;"></div></div>
            <strong>${val}</strong>
          </div>
        `;
      })
      .join('');
  }

  function renderHourlyChart(series) {
    if (!series || !series.length) return '';
    const maxVal = Math.max(...series.map((s) => s.orders), 1);
    return `
      <div style="display:flex;align-items:flex-end;gap:6px;height:140px;padding-top:14px;border-bottom:1px solid var(--beige);">
        ${series
          .map((s) => {
            const hPct = Math.max(6, Math.round((s.orders / maxVal) * 100));
            return `
              <div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end;" title="${s.hour}: ${s.orders} order(s)">
                <small style="font-size:0.65rem;color:var(--coffee);">${s.orders || ''}</small>
                <div style="width:100%;max-width:22px;height:${hPct}%;background:linear-gradient(180deg,var(--caramel),var(--coffee));border-radius:4px 4px 0 0;"></div>
              </div>
            `;
          })
          .join('')}
      </div>
      <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-muted);margin-top:6px;">
        <span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span><span>23:00</span>
      </div>
    `;
  }

  function render() {
    if (!state.user || state.user.role !== 'admin') {
      renderAccessGate();
      return;
    }
    if (loading || !overview || !analytics) {
      root.innerHTML = `<section class="section"><div class="container">Loading Admin Command Center...</div></section>`;
      return;
    }

    const kpis = analytics.kpis;
    const orders = overview.orders || [];

    root.innerHTML = `
      <section class="section">
        <div class="container">
          <div style="display:flex;justify-content:space-between;align-items:end;flex-wrap:wrap;gap:14px;margin-bottom:22px;">
            <div>
              <span class="eyebrow">Owner Command Center</span>
              <h2 style="margin:0;">Admin Dashboard &amp; AI Analytics</h2>
            </div>
            <button type="button" class="btn-outline-dark btn-sm" id="btn-admin-refresh">Refresh Data</button>
          </div>

          <div class="kpi-grid">
            <div class="kpi-card">
              <small>Total Orders (${escapeHtml(analyticsScope)})</small>
              <strong>${kpis.total_orders}</strong>
            </div>
            <div class="kpi-card">
              <small>Weekly Sales</small>
              <strong>PKR ${Number(kpis.weekly_sales_pkr).toLocaleString()}</strong>
            </div>
            <div class="kpi-card">
              <small>Today's Sales</small>
              <strong>PKR ${Number(kpis.daily_sales_pkr).toLocaleString()}</strong>
            </div>
            <div class="kpi-card">
              <small>Top Coffee</small>
              <strong style="font-size:1.15rem;">${escapeHtml(kpis.most_popular_coffee)}</strong>
            </div>
            <div class="kpi-card">
              <small>Peak Hour</small>
              <strong style="font-size:1.15rem;">${escapeHtml(kpis.peak_hour)}</strong>
            </div>
          </div>

          <div class="admin-tabs">
            ${[
              ['orders', `Orders Queue (${orders.length})`],
              ['analytics', 'AI Business Analytics'],
              ['menu', `Menu Manager (${state.products.length})`],
              ['tables', `Table QR Codes (${state.tables.length})`],
              ['loyalty', 'Loyalty & Rewards'],
              ['settings', 'Café Info & Settings'],
            ]
              .map(
                ([k, label]) => `<button type="button" class="pill-btn ${activeTab === k ? 'active' : ''}" data-atab="${k}">${label}</button>`
              )
              .join('')}
          </div>

          <div id="admin-tab-body"></div>
        </div>
      </section>
    `;

    root.querySelector('#btn-admin-refresh').onclick = () => loadAdminData();
    root.querySelectorAll('[data-atab]').forEach((b) =>
      b.addEventListener('click', () => {
        activeTab = b.dataset.atab;
        render();
      })
    );

    const body = root.querySelector('#admin-tab-body');

    if (activeTab === 'orders') {
      body.innerHTML = `
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer &amp; Table</th>
                <th>Items &amp; Customizations</th>
                <th>Total (PKR)</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${orders
                .map(
                  (o) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(o.order_code)}</strong><br/>
                    <span class="badge ${o.is_demo ? '' : 'badge-gold'}" style="margin-top:4px;display:inline-block;">
                      ${o.is_demo ? 'Demo Sample' : 'Live Order'}
                    </span><br/>
                    <small style="color:var(--text-muted);">${escapeHtml(o.created_at)}</small>
                  </td>
                  <td>
                    <strong>${escapeHtml(o.customer_name)}</strong><br/>
                    <small>${o.table_code ? `Table ${escapeHtml(o.table_code)}` : 'Counter Pickup'} · ${escapeHtml(o.payment_method)}</small>
                    ${o.notes ? `<div style="font-size:0.76rem;color:var(--coffee);">Note: ${escapeHtml(o.notes)}</div>` : ''}
                  </td>
                  <td>
                    ${o.items
                      .map(
                        (it) => `
                      <div style="margin-bottom:5px;">
                        <strong>${it.quantity}× ${escapeHtml(it.item_name)}</strong>
                        <div style="font-size:0.75rem;color:var(--text-muted);">
                          ${escapeHtml(it.temperature)} · ${escapeHtml(it.cup_size)} · ${escapeHtml(it.milk_preference)}
                          ${it.surprise_gift ? ` · 🎁 ${escapeHtml(it.surprise_gift)}` : ''}
                        </div>
                      </div>
                    `
                      )
                      .join('')}
                  </td>
                  <td><strong>PKR ${Number(o.total_pkr).toLocaleString()}</strong></td>
                  <td><span class="badge ${o.status === 'Ready for Pickup' ? 'badge-gold' : ''}">${escapeHtml(o.status)}</span></td>
                  <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      ${['Order Received', 'Preparing', 'Ready for Pickup', 'Completed', 'Rejected']
                        .map(
                          (st) => `<button type="button" class="pill-btn btn-sm ${o.status === st ? 'active' : ''}" data-oid="${o.id}" data-ostatus="${st}">${st === 'Ready for Pickup' ? 'Ready!' : st}</button>`
                        )
                        .join('')}
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      body.querySelectorAll('[data-oid]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          try {
            const res = await apiRequest(`/api/admin/orders/${btn.dataset.oid}/status`, {
              method: 'PATCH',
              body: JSON.stringify({ status: btn.dataset.ostatus }),
            });
            showToast(
              `Order ${res.order.order_code} -> ${res.order.status}` +
                (res.stamp_awarded ? ' (1 Loyalty Stamp Awarded!)' : ''),
              'success'
            );
            await loadAdminData();
          } catch (err) {
            showToast(err.message, 'error');
          }
        })
      );
      return;
    }

    if (activeTab === 'analytics') {
      const dbBreakdown = analytics.data_breakdown;
      body.innerHTML = `
        <div class="card-box" style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <span class="badge badge-gold">${escapeHtml(analytics.ai_mode_label)}</span>
            <div style="font-size:0.84rem;color:var(--text-muted);margin-top:6px;">
              Computed directly from SQLite records:
              <strong>${dbBreakdown.real_orders}</strong> Live Customer Order(s) &amp;
              <strong>${dbBreakdown.demo_orders}</strong> Demo Sample Order(s).
            </div>
          </div>
          <div class="option-pills" style="margin-top:0;">
            ${[
              ['all', 'All Orders'],
              ['real', 'Live Orders Only'],
              ['demo', 'Demo Sample Data Only'],
            ]
              .map(
                ([s, lbl]) => `<button type="button" class="pill-btn ${analyticsScope === s ? 'active' : ''}" data-scope="${s}">${lbl}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="card-box" style="background:linear-gradient(135deg,#241710,#3D251B);color:var(--cream);margin-bottom:22px;">
          <span class="eyebrow">AI-Generated Business Insights</span>
          <h3 style="color:var(--cream);margin-bottom:10px;">Smart Café Recommendations</h3>
          <ul style="margin:0;padding-left:20px;">
            ${analytics.insights.map((ins) => `<li style="margin-bottom:7px;color:var(--beige);">${escapeHtml(ins)}</li>`).join('')}
          </ul>
        </div>

        <div class="two-col" style="margin-bottom:22px;">
          <div class="card-box">
            <h4>Most Popular Coffees</h4>
            ${renderBarList(analytics.top_coffees, 'name', 'count')}
          </div>
          <div class="card-box">
            <h4>Most Frequently Selected Flavors</h4>
            ${renderBarList(analytics.top_flavors, 'name', 'count')}
          </div>
        </div>

        <div class="two-col">
          <div class="card-box">
            <h4>Popular 2-in-1 Signature Cup Combinations</h4>
            ${renderBarList(analytics.top_combos, 'combo', 'count')}
            <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--beige);display:flex;gap:16px;font-size:0.86rem;">
              <span>☕ Hot Cups: <strong>${analytics.temperature_split.Hot}</strong></span>
              <span>🧊 Cold Cups: <strong>${analytics.temperature_split.Cold}</strong></span>
              <span>💳 Avg Order: <strong>PKR ${Number(kpis.avg_order_pkr).toLocaleString()}</strong></span>
            </div>
          </div>
          <div class="card-box">
            <h4>Peak Ordering Hours Distribution</h4>
            ${renderHourlyChart(analytics.hourly_series)}
          </div>
        </div>
      `;

      body.querySelectorAll('[data-scope]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          analyticsScope = btn.dataset.scope;
          analytics = await apiRequest(`/api/admin/analytics?scope=${encodeURIComponent(analyticsScope)}`);
          render();
        })
      );
      return;
    }

    if (activeTab === 'menu') {
      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
          <h3 style="margin:0;">Manage Digital Menu &amp; PKR Prices</h3>
          <button type="button" class="btn-primary btn-sm" id="btn-add-product">+ Add New Coffee</button>
        </div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Coffee</th>
                <th>Category</th>
                <th>Price (PKR)</th>
                <th>Hot / Cold</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${state.products
                .map(
                  (p) => `
                <tr>
                  <td><strong>${escapeHtml(p.name)}</strong></td>
                  <td>${escapeHtml(p.category_name)}</td>
                  <td>PKR ${Number(p.price_pkr).toLocaleString()}</td>
                  <td>${p.hot_available ? 'Hot' : ''}${p.hot_available && p.cold_available ? ' / ' : ''}${p.cold_available ? 'Cold' : ''}</td>
                  <td>
                    <span class="badge ${p.is_available ? 'badge-gold' : 'badge-danger'}">
                      ${p.is_available ? 'Available' : 'Sold Out'}
                    </span>
                  </td>
                  <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="pill-btn btn-sm" data-edit-prod="${p.id}">Edit</button>
                      <button type="button" class="pill-btn btn-sm" data-toggle-prod="${p.id}">
                        ${p.is_available ? 'Mark Sold Out' : 'Enable'}
                      </button>
                      <button type="button" class="pill-btn btn-sm" style="color:var(--danger);" data-del-prod="${p.id}">Delete</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      body.querySelector('#btn-add-product').onclick = () => openProductEditorModal(null);
      body.querySelectorAll('[data-edit-prod]').forEach((b) =>
        b.addEventListener('click', () => {
          const p = state.products.find((item) => item.id === Number(b.dataset.editProd));
          if (p) openProductEditorModal(p);
        })
      );
      body.querySelectorAll('[data-toggle-prod]').forEach((b) =>
        b.addEventListener('click', async () => {
          const p = state.products.find((item) => item.id === Number(b.dataset.toggleProd));
          if (!p) return;
          await apiRequest(`/api/admin/products/${p.id}`, {
            method: 'PUT',
            body: JSON.stringify({ is_available: !p.is_available }),
          });
          await refreshBootstrap();
          render();
        })
      );
      body.querySelectorAll('[data-del-prod]').forEach((b) =>
        b.addEventListener('click', async () => {
          await apiRequest(`/api/admin/products/${b.dataset.delProd}`, { method: 'DELETE' });
          showToast('Menu item deleted.', 'success');
          await refreshBootstrap();
          render();
        })
      );
      return;
    }

    if (activeTab === 'tables') {
      const origin = window.location.origin;
      body.innerHTML = `
        <div class="card-box" style="margin-bottom:22px;">
          <h3 style="margin-bottom:10px;">Add New Café Table</h3>
          <form id="add-table-form" style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;">
            <div>
              <label class="form-label">Code (e.g. T06)</label>
              <input type="text" id="nt-code" class="form-control" required placeholder="T06" style="width:110px;" />
            </div>
            <div>
              <label class="form-label">Table Name</label>
              <input type="text" id="nt-name" class="form-control" required placeholder="Table 06" />
            </div>
            <div>
              <label class="form-label">Zone</label>
              <input type="text" id="nt-zone" class="form-control" required placeholder="Courtyard" />
            </div>
            <div>
              <label class="form-label">Seats</label>
              <input type="number" id="nt-seats" class="form-control" value="4" min="1" max="16" style="width:85px;" />
            </div>
            <button type="submit" class="btn-primary btn-sm">Generate Table &amp; QR</button>
          </form>
        </div>

        <div class="qr-grid">
          ${state.tables
            .map((t) => {
              const qrUrl = `/api/tables/${encodeURIComponent(t.table_code)}/qr.svg?base_url=${encodeURIComponent(origin)}`;
              const targetUrl = `${origin}/?table=${encodeURIComponent(t.table_code)}`;
              return `
                <div class="qr-card">
                  <img src="${qrUrl}" alt="QR Code for ${escapeHtml(t.table_name)}" />
                  <h4 style="margin:0 0 4px;">${escapeHtml(t.table_name)} (${escapeHtml(t.table_code)})</h4>
                  <small style="color:var(--text-muted);display:block;margin-bottom:8px;">${escapeHtml(t.zone)} · ${t.seats} seats</small>
                  <div style="font-size:0.7rem;word-break:break-all;color:var(--coffee);margin-bottom:10px;">${escapeHtml(targetUrl)}</div>
                  <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;">
                    <a href="${qrUrl}" download="QR-${escapeHtml(t.table_code)}.svg" class="btn-secondary btn-sm">Download SVG</a>
                    <button type="button" class="btn-outline-dark btn-sm" data-sim-table="${escapeHtml(t.table_code)}">Simulate Scan</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;

      body.querySelector('#add-table-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiRequest('/api/admin/tables', {
            method: 'POST',
            body: JSON.stringify({
              table_code: body.querySelector('#nt-code').value.trim(),
              table_name: body.querySelector('#nt-name').value.trim(),
              zone: body.querySelector('#nt-zone').value.trim(),
              seats: Number(body.querySelector('#nt-seats').value),
            }),
          });
          showToast('New table QR generated!', 'success');
          await refreshBootstrap();
          render();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      body.querySelectorAll('[data-sim-table]').forEach((b) =>
        b.addEventListener('click', () => {
          setActiveTable(b.dataset.simTable);
          showToast(`Table ${b.dataset.simTable} QR scanned! Opening digital menu...`, 'success');
          window.location.hash = '#/menu';
        })
      );
      return;
    }

    if (activeTab === 'loyalty') {
      const cards = overview.loyalty_cards || [];
      const rewards = overview.rewards || [];
      body.innerHTML = `
        <div class="two-col">
          <div class="card-box">
            <h3>Customer Loyalty Cards (${cards.length})</h3>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Customer</th><th>Card #</th><th>Stamps</th><th>Redeemed</th></tr></thead>
                <tbody>
                  ${cards
                    .map(
                      (c) => `
                    <tr>
                      <td><strong>${escapeHtml(c.full_name)}</strong><br/><small>${escapeHtml(c.email)}</small></td>
                      <td>${escapeHtml(c.card_number)}</td>
                      <td><strong>${c.stamps_count} / 8</strong></td>
                      <td>${c.rewards_redeemed}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card-box">
            <h3>Manage 8-Stamp Reward Options</h3>
            <form id="add-reward-form" style="margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid var(--beige);">
              <div class="two-col" style="gap:10px;margin-bottom:8px;">
                <input type="text" id="rw-title" class="form-control" required placeholder="Reward Title (e.g. Espresso Gift Tin)" />
                <input type="text" id="rw-cat" class="form-control" required placeholder="Category (Gift, Coffee, Perfume)" />
              </div>
              <div style="display:flex;gap:8px;">
                <input type="text" id="rw-desc" class="form-control" required placeholder="Reward description" />
                <button type="submit" class="btn-primary btn-sm">Add Reward</button>
              </div>
            </form>

            ${rewards
              .map(
                (r) => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--beige);">
                <div>
                  <strong>${escapeHtml(r.title)}</strong> (${r.stamps_required} stamps)
                  <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(r.description)}</div>
                </div>
                <button type="button" class="pill-btn btn-sm" style="color:var(--danger);" data-del-rw="${r.id}">Delete</button>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;

      body.querySelector('#add-reward-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiRequest('/api/admin/rewards', {
            method: 'POST',
            body: JSON.stringify({
              title: body.querySelector('#rw-title').value.trim(),
              category: body.querySelector('#rw-cat').value.trim(),
              description: body.querySelector('#rw-desc').value.trim(),
              stamps_required: 8,
            }),
          });
          showToast('Reward option added!', 'success');
          await refreshBootstrap();
          await loadAdminData();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      body.querySelectorAll('[data-del-rw]').forEach((b) =>
        b.addEventListener('click', async () => {
          try {
            await apiRequest(`/api/admin/rewards/${b.dataset.delRw}`, { method: 'DELETE' });
            await refreshBootstrap();
            await loadAdminData();
          } catch (err) {
            showToast(err.message, 'error');
          }
        })
      );
      return;
    }

    if (activeTab === 'settings') {
      const cfg = overview.settings || state.settings;
      body.innerHTML = `
        <div class="card-box" style="max-width:740px;">
          <h3>Manage Café Identity &amp; Pricing Settings</h3>
          <form id="settings-form">
            <div class="two-col" style="gap:12px;">
              <div class="form-group">
                <label class="form-label">Café Brand Name</label>
                <input type="text" id="set-name" class="form-control" value="${escapeHtml(cfg.cafe_name || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Tagline</label>
                <input type="text" id="set-tagline" class="form-control" value="${escapeHtml(cfg.tagline || '')}" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Address</label>
              <input type="text" id="set-addr" class="form-control" value="${escapeHtml(cfg.address || '')}" />
            </div>
            <div class="two-col" style="gap:12px;">
              <div class="form-group">
                <label class="form-label">Opening Hours</label>
                <input type="text" id="set-hours" class="form-control" value="${escapeHtml(cfg.opening_hours || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Phone</label>
                <input type="text" id="set-phone" class="form-control" value="${escapeHtml(cfg.phone || '')}" />
              </div>
            </div>
            <div class="two-col" style="gap:12px;">
              <div class="form-group">
                <label class="form-label">Signature Single Cup Base (PKR)</label>
                <input type="number" id="set-s1" class="form-control" value="${escapeHtml(cfg.signature_base_single_pkr || 650)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Signature 2-in-1 Cup Base (PKR)</label>
                <input type="number" id="set-s2" class="form-control" value="${escapeHtml(cfg.signature_base_double_pkr || 890)}" />
              </div>
            </div>
            <button type="submit" class="btn-primary">Save Café Settings</button>
          </form>
        </div>
      `;
      body.querySelector('#settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await apiRequest('/api/admin/settings', {
          method: 'PUT',
          body: JSON.stringify({
            cafe_name: body.querySelector('#set-name').value,
            tagline: body.querySelector('#set-tagline').value,
            address: body.querySelector('#set-addr').value,
            opening_hours: body.querySelector('#set-hours').value,
            phone: body.querySelector('#set-phone').value,
            signature_base_single_pkr: body.querySelector('#set-s1').value,
            signature_base_double_pkr: body.querySelector('#set-s2').value,
          }),
        });
        await refreshBootstrap();
        showToast('Café details updated across the entire site!', 'success');
        await loadAdminData();
      });
    }
  }

  function openProductEditorModal(product) {
    const isEdit = Boolean(product);
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="margin:0;">${isEdit ? 'Edit Coffee Item' : 'Add New Coffee Item'}</h3>
        <button class="btn-icon-close" id="pm-close">&times;</button>
      </div>
      <form id="prod-editor-form">
        <div class="two-col" style="gap:12px;">
          <div class="form-group">
            <label class="form-label">Coffee Name</label>
            <input type="text" id="pe-name" class="form-control" required value="${escapeHtml(product?.name || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select id="pe-cat" class="form-control">
              ${state.categories
                .map(
                  (c) => `<option value="${c.id}" ${product?.category_id === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
                )
                .join('')}
            </select>
          </div>
        </div>
        <div class="two-col" style="gap:12px;">
          <div class="form-group">
            <label class="form-label">Price (PKR)</label>
            <input type="number" id="pe-price" class="form-control" required min="100" value="${escapeHtml(product?.price_pkr || 680)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Flavor Profile</label>
            <select id="pe-flavor" class="form-control">
              ${['balanced', 'bold', 'sweet', 'creamy', 'chocolatey', 'spiced', 'fruity']
                .map((f) => `<option value="${f}" ${product?.flavor_profile === f ? 'selected' : ''}>${f}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea id="pe-desc" rows="2" class="form-control" required>${escapeHtml(product?.description || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Image Asset</label>
          <select id="pe-img" class="form-control">
            ${[
              '/static/images/latte-art.jpg',
              '/static/images/espresso-classic.jpg',
              '/static/images/iced-coffee.svg',
              '/static/images/mocha-chocolate.svg',
              '/static/images/hero-coffee.jpg',
              '/static/images/signature-2in1-cup.jpg',
            ]
              .map((img) => `<option value="${img}" ${product?.image_url === img ? 'selected' : ''}>${img.split('/').pop()}</option>`)
              .join('')}
          </select>
        </div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:16px;font-size:0.86rem;">
          <label><input type="checkbox" id="pe-hot" ${product?.hot_available ?? true ? 'checked' : ''} /> Hot Available</label>
          <label><input type="checkbox" id="pe-cold" ${product?.cold_available ?? true ? 'checked' : ''} /> Cold Available</label>
          <label><input type="checkbox" id="pe-best" ${product?.is_bestseller ? 'checked' : ''} /> Bestseller</label>
        </div>
        <button type="submit" class="btn-primary" style="width:100%;">${isEdit ? 'Save Changes' : 'Create Coffee Item'}</button>
      </form>
    `);
    document.getElementById('pm-close').onclick = closeModal;
    document.getElementById('prod-editor-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = {
        name: document.getElementById('pe-name').value.trim(),
        category_id: Number(document.getElementById('pe-cat').value),
        price_pkr: Number(document.getElementById('pe-price').value),
        flavor_profile: document.getElementById('pe-flavor').value,
        description: document.getElementById('pe-desc').value.trim(),
        image_url: document.getElementById('pe-img').value,
        hot_available: document.getElementById('pe-hot').checked,
        cold_available: document.getElementById('pe-cold').checked,
        is_bestseller: document.getElementById('pe-best').checked,
      };
      try {
        if (isEdit) {
          await apiRequest(`/api/admin/products/${product.id}`, { method: 'PUT', body: JSON.stringify(body) });
          showToast('Coffee item updated!', 'success');
        } else {
          await apiRequest('/api/admin/products', { method: 'POST', body: JSON.stringify(body) });
          showToast('New coffee added to digital menu!', 'success');
        }
        closeModal();
        await refreshBootstrap();
        await loadAdminData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  render();
  loadAdminData();
}
