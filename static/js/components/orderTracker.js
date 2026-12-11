// Live Order Status Tracking Page with SSE & Reliable Refresh

import { apiRequest, subscribeOrderEvents } from '../api.js';
import { escapeHtml, setActiveOrderCode, showToast, state } from '../state.js';

const STEPS = [
  { key: 'Order Received', icon: '1', desc: 'Sent to café queue' },
  { key: 'Preparing', icon: '2', desc: 'Barista crafting your cup' },
  { key: 'Ready for Pickup', icon: '3', desc: 'Collect from counter' },
  { key: 'Completed', icon: '4', desc: 'Enjoyed & loyalty stamped' },
];

export function renderOrderTrackerPage(root, queryParams, onReadyBanner) {
  let orderCode = (queryParams.get('code') || state.activeOrderCode || 'TCC-DEMO-1008').toUpperCase();
  let order = null;
  let errorMsg = '';
  let unsubSse = null;
  let pollTimer = null;

  function cleanup() {
    if (unsubSse) {
      unsubSse();
      unsubSse = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  async function fetchOrder(codeToLoad, silent = false) {
    try {
      const res = await apiRequest(`/api/orders/track/${encodeURIComponent(codeToLoad)}`);
      order = res.order;
      errorMsg = '';
      setActiveOrderCode(order.order_code);
      if (order.status === 'Ready for Pickup' && onReadyBanner) {
        onReadyBanner(order);
      }
    } catch (err) {
      order = null;
      errorMsg = err.message;
      if (!silent) showToast(err.message, 'error');
    }
    render();
  }

  function startLiveSync(code) {
    cleanup();
    unsubSse = subscribeOrderEvents(code, (updated) => {
      order = updated;
      if (order.status === 'Ready for Pickup' && onReadyBanner) {
        onReadyBanner(order);
      }
      render();
    });
    pollTimer = setInterval(() => {
      if (document.body.contains(root) && orderCode) {
        fetchOrder(orderCode, true);
      } else {
        cleanup();
      }
    }, 5000);
  }

  function render() {
    const stepIdx = order ? STEPS.findIndex((s) => s.key === order.status) : -1;
    const isRejected = order && order.status === 'Rejected';

    root.innerHTML = `
      <section class="section">
        <div class="container" style="max-width:860px;">
          <div class="section-header">
            <span class="eyebrow">Real-Time Barista Updates</span>
            <h2>Live Order Tracking</h2>
            <p>Watch your handcrafted coffee move from espresso pull to counter pickup in real time.</p>
          </div>

          <form id="track-lookup-form" class="card-box" style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:24px;">
            <input type="text" id="track-code-input" class="form-control" style="flex:1;min-width:210px;" placeholder="Enter Order ID (e.g. TCC-DEMO-1008)" value="${escapeHtml(orderCode)}" />
            <button type="submit" class="btn-primary">Track Order</button>
            <button type="button" class="btn-outline-dark" id="btn-refresh-track">Refresh</button>
          </form>

          ${
            errorMsg
              ? `<div class="card-box" style="border-color:var(--danger);color:var(--danger);">${escapeHtml(errorMsg)}</div>`
              : ''
          }

          ${
            order
              ? `
            <div class="card-box">
              ${
                order.status === 'Ready for Pickup'
                  ? `
                  <div style="background:linear-gradient(90deg,#B78350,#D9A76E);color:var(--espresso-deep);padding:16px 20px;border-radius:12px;margin-bottom:20px;font-weight:600;">
                    🔔 Your coffee is ready! Please collect your order from the counter.
                  </div>
                `
                  : ''
              }

              ${
                isRejected
                  ? `
                  <div style="background:#FEEBC8;color:#9B2C2C;padding:16px 20px;border-radius:12px;margin-bottom:20px;font-weight:600;">
                    This order was marked as Rejected by the café counter. Please check with the barista.
                  </div>
                `
                  : ''
              }

              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
                <div>
                  <span class="eyebrow" style="margin:0;">Order ${escapeHtml(order.order_code)}</span>
                  <h3 style="margin:4px 0 0;">${escapeHtml(order.customer_name)}</h3>
                  <small style="color:var(--text-muted);">
                    ${order.table_code ? `Table ${escapeHtml(order.table_code)}` : 'Counter Pickup'} · ${escapeHtml(order.payment_method)} · ${escapeHtml(order.created_at)}
                  </small>
                </div>
                <span class="badge badge-gold" style="font-size:0.86rem;padding:6px 14px;">${escapeHtml(order.status)}</span>
              </div>

              <div class="order-stepper">
                ${STEPS.map((s, idx) => {
                  const done = !isRejected && stepIdx > idx;
                  const current = !isRejected && stepIdx === idx;
                  return `
                    <div class="step-node ${done ? 'done' : ''} ${current ? 'current' : ''}">
                      <div class="step-dot">${done ? '✓' : s.icon}</div>
                      <strong style="display:block;font-size:0.88rem;">${escapeHtml(s.key)}</strong>
                      <small style="color:var(--text-muted);font-size:0.74rem;">${escapeHtml(s.desc)}</small>
                    </div>
                  `;
                }).join('')}
              </div>

              <h4 style="margin-bottom:10px;">Ordered Items</h4>
              <div style="border-top:1px solid var(--beige);padding-top:10px;">
                ${order.items
                  .map(
                    (it) => `
                  <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px dashed var(--beige);font-size:0.9rem;">
                    <div>
                      <strong>${it.quantity}× ${escapeHtml(it.item_name)}</strong>
                      <div style="font-size:0.78rem;color:var(--text-muted);">
                        ${escapeHtml(it.temperature)} · ${escapeHtml(it.cup_size)} · ${escapeHtml(it.sugar_level)} · ${escapeHtml(it.milk_preference)}
                        ${it.surprise_gift ? ` · 🎁 ${escapeHtml(it.surprise_gift)}` : ''}
                      </div>
                    </div>
                    <strong>PKR ${Number(it.line_total_pkr).toLocaleString()}</strong>
                  </div>
                `
                  )
                  .join('')}
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;font-size:1.05rem;">
                <span>Order Notes: <em style="color:var(--text-muted);">${escapeHtml(order.notes || 'None')}</em></span>
                <strong>Total: PKR ${Number(order.total_pkr).toLocaleString()}</strong>
              </div>
            </div>
          `
              : ''
          }
        </div>
      </section>
    `;

    root.querySelector('#track-lookup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      orderCode = root.querySelector('#track-code-input').value.trim().toUpperCase();
      if (orderCode) {
        fetchOrder(orderCode);
        startLiveSync(orderCode);
      }
    });
    root.querySelector('#btn-refresh-track').onclick = () => fetchOrder(orderCode);
  }

  render();
  if (orderCode) {
    fetchOrder(orderCode, true);
    startLiveSync(orderCode);
  }
  return cleanup;
}
