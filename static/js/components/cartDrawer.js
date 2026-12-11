// Shopping Cart Slide-Over Drawer, Checkout & Confirmation Screen

import { apiRequest } from '../api.js';
import {
  clearCart,
  closeModal,
  escapeHtml,
  getCartSubtotal,
  openModal,
  removeCartItem,
  setActiveOrderCode,
  setActiveTable,
  showToast,
  state,
  updateCartItem,
} from '../state.js';
import { openCustomizeModal } from './menu.js';

export function renderCartDrawer(onOrderPlaced) {
  const itemsEl = document.getElementById('cart-items-container');
  const footerEl = document.getElementById('cart-footer');
  const pillEl = document.getElementById('cart-table-pill');
  if (!itemsEl || !footerEl || !pillEl) return;

  const activeTableObj = state.tables.find((t) => t.table_code === state.activeTable);
  pillEl.textContent = state.activeTable
    ? `Seated Order · ${activeTableObj ? activeTableObj.table_name : state.activeTable} (${state.activeTable})`
    : 'Counter Pickup / Takeaway (No Table Selected)';

  if (!state.cart.length) {
    itemsEl.innerHTML = `
      <div style="text-align:center;padding:48px 18px;color:var(--text-muted);">
        <div style="font-size:2.4rem;margin-bottom:10px;">☕</div>
        <h4 style="margin-bottom:6px;">Your cup tray is empty</h4>
        <p style="font-size:0.86rem;">Explore our 12 coffee categories or design a custom 2-in-1 Signature Cup.</p>
      </div>
    `;
    footerEl.innerHTML = `
      <a href="#/menu" class="btn-secondary" style="width:100%;" onclick="document.getElementById('cart-drawer').classList.remove('open')">
        Browse Coffee Menu
      </a>
    `;
    return;
  }

  itemsEl.innerHTML = state.cart
    .map(
      (item) => `
    <div class="cart-item">
      <div style="display:flex;justify-content:space-between;align-items:start;gap:10px;">
        <div>
          <strong style="font-size:0.95rem;">${escapeHtml(item.item_name)}</strong>
          <div style="font-size:0.78rem;color:var(--text-muted);margin-top:3px;">
            ${escapeHtml(item.temperature)} · ${escapeHtml(item.cup_size)} · ${escapeHtml(item.sugar_level)} · ${escapeHtml(item.milk_preference)}
            ${item.surprise_gift ? `<br/>🎁 Gift: ${escapeHtml(item.surprise_gift)}` : ''}
          </div>
        </div>
        <button type="button" class="btn-icon-close" data-remove-uid="${item.uid}" title="Remove">&times;</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="pill-btn btn-sm" data-dec-uid="${item.uid}">-</button>
          <strong>${item.quantity}</strong>
          <button type="button" class="pill-btn btn-sm" data-inc-uid="${item.uid}">+</button>
          ${
            item.item_type === 'standard'
              ? `<button type="button" class="pill-btn btn-sm" data-edit-uid="${item.uid}">Edit</button>`
              : ''
          }
        </div>
        <strong>PKR ${(item.unit_price_pkr * item.quantity).toLocaleString()}</strong>
      </div>
    </div>
  `
    )
    .join('');

  const subtotal = getCartSubtotal();
  footerEl.innerHTML = `
    <form id="checkout-form">
      <div class="two-col" style="gap:10px;margin-bottom:10px;">
        <div>
          <label class="form-label" style="margin-bottom:3px;">Customer Name</label>
          <input type="text" id="co-name" class="form-control" required placeholder="Your name" value="${escapeHtml(state.user?.full_name || '')}" />
        </div>
        <div>
          <label class="form-label" style="margin-bottom:3px;">Table Number</label>
          <select id="co-table" class="form-control">
            <option value="">Counter Pickup</option>
            ${state.tables
              .map(
                (t) => `<option value="${escapeHtml(t.table_code)}" ${state.activeTable === t.table_code ? 'selected' : ''}>${escapeHtml(t.table_name)} (${escapeHtml(t.table_code)})</option>`
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="two-col" style="gap:10px;margin-bottom:10px;">
        <div>
          <label class="form-label" style="margin-bottom:3px;">Payment Method</label>
          <select id="co-payment" class="form-control">
            <option value="Pay at Counter">Pay at Counter</option>
            <option value="Cash on Pickup">Cash on Pickup</option>
          </select>
        </div>
        <div>
          <label class="form-label" style="margin-bottom:3px;">Order Notes</label>
          <input type="text" id="co-notes" class="form-control" placeholder="Extra hot, light ice..." />
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin:10px 0;">
        <span style="font-size:0.88rem;color:var(--text-muted);">Subtotal (${state.cart.reduce((s, i) => s + i.quantity, 0)} items)</span>
        <strong style="font-size:1.25rem;font-family:'Playfair Display',serif;">Total: PKR ${subtotal.toLocaleString()}</strong>
      </div>

      <button type="submit" class="btn-primary" style="width:100%;" id="btn-place-order">
        Confirm &amp; Place Order
      </button>
    </form>
  `;

  itemsEl.querySelectorAll('[data-remove-uid]').forEach((b) =>
    b.addEventListener('click', () => removeCartItem(b.dataset.removeUid))
  );
  itemsEl.querySelectorAll('[data-dec-uid]').forEach((b) =>
    b.addEventListener('click', () => {
      const item = state.cart.find((i) => i.uid === b.dataset.decUid);
      if (!item) return;
      if (item.quantity > 1) updateCartItem(item.uid, { quantity: item.quantity - 1 });
      else removeCartItem(item.uid);
    })
  );
  itemsEl.querySelectorAll('[data-inc-uid]').forEach((b) =>
    b.addEventListener('click', () => {
      const item = state.cart.find((i) => i.uid === b.dataset.incUid);
      if (item && item.quantity < 20) updateCartItem(item.uid, { quantity: item.quantity + 1 });
    })
  );
  itemsEl.querySelectorAll('[data-edit-uid]').forEach((b) =>
    b.addEventListener('click', () => {
      const item = state.cart.find((i) => i.uid === b.dataset.editUid);
      const prod = item && state.products.find((p) => p.id === item.product_id);
      if (prod) openCustomizeModal(prod, item);
    })
  );

  footerEl.querySelector('#co-table').addEventListener('change', (e) => {
    setActiveTable(e.target.value);
  });

  footerEl.querySelector('#checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = footerEl.querySelector('#btn-place-order');
    btn.disabled = true;
    btn.textContent = 'Submitting Order...';
    try {
      const body = {
        customer_name: footerEl.querySelector('#co-name').value.trim(),
        table_code: footerEl.querySelector('#co-table').value,
        payment_method: footerEl.querySelector('#co-payment').value,
        notes: footerEl.querySelector('#co-notes').value.trim(),
        items: state.cart,
      };
      const res = await apiRequest('/api/orders', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      const order = res.order;
      clearCart();
      setActiveOrderCode(order.order_code);
      document.getElementById('cart-drawer').classList.remove('open');
      showOrderConfirmationModal(order);
      if (onOrderPlaced) onOrderPlaced(order);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Confirm & Place Order';
    }
  });
}

function showOrderConfirmationModal(order) {
  openModal(`
    <div style="text-align:center;">
      <div style="font-size:2.6rem;margin-bottom:8px;">☕✨</div>
      <span class="eyebrow">Order Confirmed</span>
      <h2 style="margin-bottom:6px;">Thank You, ${escapeHtml(order.customer_name)}!</h2>
      <p style="color:var(--text-muted);margin-top:0;">
        Your order has been sent straight to our barista station.
      </p>
      <div style="background:#EFE3D1;border:1px solid var(--caramel);border-radius:14px;padding:16px;margin:18px 0;">
        <small style="color:var(--text-muted);display:block;">Unique Order ID</small>
        <strong style="font-size:1.55rem;letter-spacing:0.06em;">${escapeHtml(order.order_code)}</strong>
        <div style="margin-top:8px;font-size:0.86rem;">
          ${order.table_code ? `Table: <strong>${escapeHtml(order.table_code)}</strong> · ` : 'Counter Pickup · '}
          Payment: <strong>${escapeHtml(order.payment_method)}</strong> ·
          Total: <strong>PKR ${Number(order.total_pkr).toLocaleString()}</strong>
        </div>
      </div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button type="button" class="btn-primary" id="conf-track-btn">Track Live Order Status</button>
        <button type="button" class="btn-outline-dark" id="conf-close-btn">Continue Browsing</button>
      </div>
    </div>
  `);
  document.getElementById('conf-track-btn').onclick = () => {
    closeModal();
    window.location.hash = `#/track?code=${encodeURIComponent(order.order_code)}`;
  };
  document.getElementById('conf-close-btn').onclick = closeModal;
}
