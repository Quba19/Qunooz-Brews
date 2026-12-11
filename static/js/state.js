// Global Reactive Application State, Cart Persistence, QR Table Detection & Live Notifications

import { apiRequest, setAuthToken } from './api.js';

const CART_KEY = 'tcc_cart_items';
const TABLE_KEY = 'tcc_active_table';
const TRACK_KEY = 'tcc_last_order_code';

export const SIZE_DELTAS_PKR = {
  Single: 0,
  Double: 120,
  Small: -60,
  Regular: 0,
  Large: 90,
};

export const MILK_DELTAS_PKR = {
  'Regular Milk': 0,
  'Skim Milk': 0,
  'No Milk': 0,
  'Oat Milk': 90,
  'Almond Milk': 90,
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export const state = {
  settings: {},
  user: null,
  favorites: [],
  categories: [],
  products: [],
  tables: [],
  rewards: [],
  feedback: [],
  cart: loadJson(CART_KEY, []),
  activeTable: localStorage.getItem(TABLE_KEY) || '',
  activeOrderCode: localStorage.getItem(TRACK_KEY) || '',
  dismissedReadyCode: '',
  signatureDraft: null,
  listeners: new Set(),
};

export function subscribe(fn) {
  state.listeners.add(fn);
  return () => state.listeners.delete(fn);
}

export function notify() {
  state.listeners.forEach((fn) => fn(state));
}

export function persistCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  notify();
}

export function setActiveTable(tableCode) {
  state.activeTable = (tableCode || '').toUpperCase();
  if (state.activeTable) {
    localStorage.setItem(TABLE_KEY, state.activeTable);
  } else {
    localStorage.removeItem(TABLE_KEY);
  }
  notify();
}

export function setActiveOrderCode(orderCode) {
  state.activeOrderCode = (orderCode || '').toUpperCase();
  if (state.activeOrderCode) {
    localStorage.setItem(TRACK_KEY, state.activeOrderCode);
  } else {
    localStorage.removeItem(TRACK_KEY);
  }
  notify();
}

export function detectTableFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const t = params.get('table');
  if (t) {
    setActiveTable(t.trim().toUpperCase());
  }
}

export function calculateItemUnitPrice(item) {
  const sizeDelta = SIZE_DELTAS_PKR[item.cup_size] ?? 0;
  const milkDelta = MILK_DELTAS_PKR[item.milk_preference] ?? 0;
  if (item.item_type === 'signature_2in1') {
    const baseSingle = Number(state.settings.signature_base_single_pkr || 650);
    const baseDouble = Number(state.settings.signature_base_double_pkr || 890);
    const base = item.cup_mode === 'double' ? baseDouble : baseSingle;
    return Math.max(350, base + sizeDelta + milkDelta);
  }
  const prod = state.products.find((p) => p.id === item.product_id);
  const base = prod ? Number(prod.price_pkr) : Number(item.base_price_pkr || 600);
  return Math.max(250, base + sizeDelta + milkDelta);
}

export function addToCart(item) {
  const unitPrice = calculateItemUnitPrice(item);
  const entry = {
    uid: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    product_id: item.product_id || null,
    item_type: item.item_type || 'standard',
    item_name: item.item_name,
    image_url: item.image_url || '/static/images/latte-art.jpg',
    cup_mode: item.cup_mode || 'single',
    primary_flavor: item.primary_flavor || item.item_name,
    secondary_flavor: item.secondary_flavor || '',
    temperature: item.temperature || 'Hot',
    cup_size: item.cup_size || 'Regular',
    sugar_level: item.sugar_level || 'Normal',
    milk_preference: item.milk_preference || 'Regular Milk',
    surprise_gift: item.surprise_gift || '',
    quantity: Math.max(1, Number(item.quantity || 1)),
    base_price_pkr: Number(item.base_price_pkr || unitPrice),
    unit_price_pkr: unitPrice,
  };
  state.cart.push(entry);
  persistCart();
  showToast(`${entry.item_name} added to your cart.`, 'success');
}

export function updateCartItem(uid, patch) {
  const idx = state.cart.findIndex((i) => i.uid === uid);
  if (idx === -1) return;
  const updated = { ...state.cart[idx], ...patch };
  updated.unit_price_pkr = calculateItemUnitPrice(updated);
  state.cart[idx] = updated;
  persistCart();
}

export function removeCartItem(uid) {
  state.cart = state.cart.filter((i) => i.uid !== uid);
  persistCart();
}

export function clearCart() {
  state.cart = [];
  persistCart();
}

export function getCartSubtotal() {
  return state.cart.reduce((sum, item) => sum + item.unit_price_pkr * item.quantity, 0);
}

export function getCartCount() {
  return state.cart.reduce((sum, item) => sum + item.quantity, 0);
}

export async function refreshBootstrap() {
  const data = await apiRequest('/api/bootstrap');
  state.settings = data.settings || {};
  state.user = data.user || null;
  state.favorites = data.favorites || [];
  state.categories = data.categories || [];
  state.products = data.products || [];
  state.tables = data.tables || [];
  state.rewards = data.rewards || [];
  state.feedback = data.feedback || [];
  notify();
  return data;
}

export async function loginDemo(role) {
  const data = await apiRequest('/api/auth/demo-login', {
    method: 'POST',
    body: JSON.stringify({ role }),
  });
  setAuthToken(data.token);
  await refreshBootstrap();
  showToast(`Signed in as ${data.user.full_name}`, 'success');
  return data.user;
}

export async function logoutUser() {
  await apiRequest('/api/auth/logout', { method: 'POST' });
  setAuthToken('');
  state.user = null;
  state.favorites = [];
  notify();
  showToast('Signed out cleanly.');
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
}

export function openModal(htmlContent) {
  const root = document.getElementById('modal-root');
  const dialog = document.getElementById('modal-dialog');
  if (!root || !dialog) return;
  dialog.innerHTML = htmlContent;
  root.hidden = false;
  document.body.style.overflow = 'hidden';
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.hidden = true;
  document.body.style.overflow = '';
}
