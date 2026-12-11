// Contact, Café Location, Customer Feedback Form & FAQ Page

import { apiRequest } from '../api.js';
import { escapeHtml, refreshBootstrap, showToast, state } from '../state.js';

export function renderContactPage(root) {
  let selectedRating = 5;

  function render() {
    root.innerHTML = `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <span class="eyebrow">Visit &amp; Share Your Thoughts</span>
            <h2>Contact &amp; Guest Feedback</h2>
            <p>Find our vintage coffeehouse, check opening hours, or leave a star-rated review.</p>
          </div>

          <div class="two-col" style="margin-bottom:44px;">
            <div class="card-box">
              <span class="eyebrow">Our Location</span>
              <h3>${escapeHtml(state.settings.cafe_name || 'THE COFFEE CORNER')}</h3>
              <p><strong>Address:</strong> ${escapeHtml(state.settings.address || '24-B Heritage Arcade, Gulberg III, Lahore')}</p>
              <p><strong>Opening Hours:</strong> ${escapeHtml(state.settings.opening_hours || '8:00 AM - 11:30 PM')}</p>
              <p><strong>Phone:</strong> ${escapeHtml(state.settings.phone || '+92 300 555 0194')}</p>
              <p><strong>Email:</strong> ${escapeHtml(state.settings.email || 'hello@thecoffeecorner.pk')}</p>
              <p><strong>Instagram:</strong> ${escapeHtml(state.settings.instagram || '@thecoffeecorner.pk')}</p>

              <div style="background:#EFE3D1;border:1px dashed var(--caramel);border-radius:12px;padding:16px;margin-top:16px;">
                <strong>Vintage Café Zones Ready for You:</strong>
                <ul style="margin:8px 0 0;padding-left:18px;font-size:0.86rem;">
                  <li>Table 01 — Window &amp; Brass Espresso Bar</li>
                  <li>Table 02 — Vintage Photography Corner</li>
                  <li>Table 03 — Classic Mahogany Reading Corner</li>
                  <li>Table 04 — Vinyl Music Corner</li>
                  <li>Table 05 — Heritage Courtyard Lounge</li>
                </ul>
              </div>
            </div>

            <div class="card-box">
              <span class="eyebrow">Rate Your Experience</span>
              <h3>Customer Feedback Form</h3>
              <form id="feedback-form">
                <div class="form-group">
                  <label class="form-label">Your Name</label>
                  <input type="text" id="fb-name" class="form-control" required value="${escapeHtml(state.user?.full_name || '')}" placeholder="Enter your name" />
                </div>

                <div class="form-group">
                  <span class="form-label">Star Rating</span>
                  <div class="option-pills">
                    ${[5, 4, 3, 2, 1]
                      .map(
                        (r) => `<button type="button" class="pill-btn ${selectedRating === r ? 'active' : ''}" data-star="${r}">${'★'.repeat(r)} (${r})</button>`
                      )
                      .join('')}
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label">Favorite Experience</label>
                  <select id="fb-corner" class="form-control">
                    <option value="Signature 2-in-1 Cup">Signature 2-in-1 Cup</option>
                    <option value="AI Coffee Assistant">AI Coffee Assistant</option>
                    <option value="Vintage Photography Corner">Vintage Photography Corner</option>
                    <option value="Reading Corner">Reading Corner</option>
                    <option value="Vinyl Music Corner">Vinyl Music Corner</option>
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label">Your Review</label>
                  <textarea id="fb-comment" rows="3" class="form-control" required placeholder="Tell us about your coffee or table experience..."></textarea>
                </div>

                <button type="submit" class="btn-primary" style="width:100%;">Submit Review</button>
              </form>
            </div>
          </div>

          <div class="two-col">
            <div class="card-box">
              <span class="eyebrow">Recent Guest Reviews</span>
              <h3>Community Impressions</h3>
              ${state.feedback
                .map(
                  (fb) => `
                <div style="padding:12px 0;border-bottom:1px solid var(--beige);">
                  <div style="display:flex;justify-content:space-between;">
                    <strong>${escapeHtml(fb.customer_name)}</strong>
                    <span style="color:var(--caramel);">${'★'.repeat(fb.rating)}${'☆'.repeat(5 - fb.rating)}</span>
                  </div>
                  <p style="margin:6px 0;font-size:0.88rem;color:var(--text-muted);">${escapeHtml(fb.comment)}</p>
                  <small style="color:var(--coffee);">Favorite: ${escapeHtml(fb.favorite_corner || 'Coffee')}</small>
                </div>
              `
                )
                .join('')}
            </div>

            <div class="card-box">
              <span class="eyebrow">Frequently Asked</span>
              <h3>Café &amp; Smart Ordering FAQ</h3>
              <details class="faq-item" open>
                <summary>How does the Signature 2-in-1 Coffee Cup work?</summary>
                <p style="font-size:0.86rem;color:var(--text-muted);">
                  Our custom stacked dual-chamber cup holds two separate coffee flavors (for example Royal Spanish Latte and Belgian Dark Mocha) without mixing them prematurely, and includes a complimentary keepsake gift!
                </p>
              </details>
              <details class="faq-item">
                <summary>How do Table QR codes work?</summary>
                <p style="font-size:0.86rem;color:var(--text-muted);">
                  Scanning a table's QR code opens the menu with your Table ID (such as T01–T05) automatically attached to your cart and order.
                </p>
              </details>
              <details class="faq-item">
                <summary>How do I earn Digital Loyalty Stamps?</summary>
                <p style="font-size:0.86rem;color:var(--text-muted);">
                  Sign in before placing an order. Once the barista marks your order as Completed, 1 stamp is automatically added to your 8-stamp card.
                </p>
              </details>
              <details class="faq-item">
                <summary>Does the AI Coffee Assistant need an internet API key?</summary>
                <p style="font-size:0.86rem;color:var(--text-muted);">
                  When GEMINI_API_KEY is configured on the backend, Google Gemini powers personalized tasting notes. Without a key, our Rule-Based Smart AI Demo Mode runs seamlessly offline.
                </p>
              </details>
            </div>
          </div>
        </div>
      </section>
    `;

    root.querySelectorAll('[data-star]').forEach((b) =>
      b.addEventListener('click', () => {
        selectedRating = Number(b.dataset.star);
        render();
      })
    );

    root.querySelector('#feedback-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiRequest('/api/feedback', {
          method: 'POST',
          body: JSON.stringify({
            customer_name: root.querySelector('#fb-name').value.trim(),
            rating: selectedRating,
            favorite_corner: root.querySelector('#fb-corner').value,
            comment: root.querySelector('#fb-comment').value.trim(),
          }),
        });
        showToast('Thank you for your feedback!', 'success');
        await refreshBootstrap();
        render();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  render();
}
