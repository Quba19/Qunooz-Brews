// Home Landing Page (All Required Sections)

import { escapeHtml, state } from '../state.js';
import { renderAiAssistantWidget } from './aiAssistant.js';
import { bindProductCardEvents, renderProductCard } from './menu.js';
import { renderSignatureCupBuilder } from './signatureCup.js';

export function renderHomePage(root, { openQrSimulator, openCart }) {
  const bestsellers = state.products.filter((p) => p.is_bestseller && p.is_available).slice(0, 4);
  const reviews = state.feedback.slice(0, 3);
  const cafeName = state.settings.cafe_name || 'Qunooz-Brews';

  root.innerHTML = `
    <!-- 1. Hero Section -->
    <section class="hero">
      <div class="hero-bg"></div>
      <div class="container hero-grid">
        <div class="hero-copy anim-reveal">
          <span class="eyebrow">${escapeHtml(cafeName)} · Smart Vintage Coffeehouse</span>
          <h1>A Different Kind of Coffee Experience.</h1>
          <p class="hero-lead">
            Where heritage mahogany warmth, vinyl acoustics, and classic books meet our iconic
            <strong>2-in-1 Dual-Flavor Coffee Cup</strong>, table-specific QR ordering, and an AI Coffee Assistant tailored to your palate.
          </p>
          <div class="hero-cta">
            <a href="#/menu" class="btn-primary">Explore Our Menu</a>
            <a href="#/story" class="btn-outline-cream">Taste Autumn Story</a>
            <button type="button" class="btn-outline-cream" id="hero-order-now">Order Now</button>
            <button type="button" class="btn-outline-cream" id="hero-qr-sim">Scan Table QR</button>
          </div>
          <div class="hero-metrics">
            <div><strong>2-in-1</strong><span>Stacked Flavor Cup</span></div>
            <div><strong>12</strong><span>Curated Brew Categories</span></div>
            <div><strong>8 Stamps</strong><span>Vintage Gift Rewards</span></div>
          </div>
        </div>

        <div class="hero-feature-card anim-reveal" data-delay="140">
          <img src="/static/images/signature-2in1-cup.jpg" alt="Signature 2-in-1 Coffee Cup with Surprise Gift" />
          <span class="eyebrow">Signature Invention</span>
          <h3 style="color:var(--cream);margin-bottom:6px;">Two Flavors. One Stacked Cup.</h3>
          <p style="color:var(--beige);font-size:0.86rem;margin-bottom:14px;">
            Pair bold espresso with velvety Spanish latte in one dual-chamber cup — complete with a complimentary surprise keepsake.
          </p>
          <a href="#/signature-cup" class="btn-primary btn-sm" style="width:100%;">Customize Your 2-in-1 Cup</a>
        </div>
      </div>
    </section>

    <!-- 2. Discover Our Signature Cup -->
    <section class="section" id="home-signature-section">
      <div class="container">
        <div id="home-signature-mount"></div>
      </div>
    </section>

    <!-- 3. Bestselling Coffees -->
    <section class="section section-beige">
      <div class="container">
        <div class="section-header">
          <span class="eyebrow">Roasted Daily · Priced in PKR</span>
          <h2>Bestselling Coffees</h2>
          <p>Handcrafted guest favorites from our 12-category digital menu.</p>
        </div>
        <div class="cards-grid anim-stagger" id="home-bestsellers-grid">
          ${bestsellers.map(renderProductCard).join('')}
        </div>
        <div style="text-align:center;margin-top:30px;">
          <a href="#/menu" class="btn-secondary">View Full 12-Category Menu</a>
        </div>
      </div>
    </section>

    <!-- 4. Our Special Experience Preview -->
    <section class="section">
      <div class="container">
        <div class="section-header">
          <span class="eyebrow">More Than Just Coffee</span>
          <h2>Our Special Café Experience</h2>
          <p>Step into four sensory corners designed for unhurried conversation, creativity, and comfort.</p>
        </div>
        <div class="experience-grid anim-stagger">
          <article class="corner-card">
            <img src="/static/images/photo-corner.jpg" alt="Vintage Photography Corner" loading="lazy" />
            <div class="corner-card-body">
              <h3>Vintage Photography Corner</h3>
              <p style="font-size:0.86rem;color:var(--text-muted);">
                Antique brass mirrors, warm Edison fairy lights, retro film cameras, and timeless props for portraits.
              </p>
            </div>
          </article>
          <article class="corner-card">
            <img src="/static/images/reading-corner.svg" alt="Classic Reading Corner" loading="lazy" />
            <div class="corner-card-body">
              <h3>Classic Reading Corner</h3>
              <p style="font-size:0.86rem;color:var(--text-muted);">
                Floor-to-ceiling mahogany bookshelves curated with literature, poetry, and sunlit leather armchairs.
              </p>
            </div>
          </article>
          <article class="corner-card">
            <img src="/static/images/music-corner.jpg" alt="Vinyl Music Corner" loading="lazy" />
            <div class="corner-card-body">
              <h3>Vinyl Music Corner</h3>
              <p style="font-size:0.86rem;color:var(--text-muted);">
                Warm analog vinyl records and soft acoustic melodies creating a calm escape from the city rush.
              </p>
            </div>
          </article>
        </div>
        <div style="text-align:center;margin-top:28px;">
          <a href="#/experience" class="btn-outline-dark">Explore the Full Café Experience</a>
        </div>
      </div>
    </section>

    <!-- 5. AI Coffee Assistant Section -->
    <section class="section section-beige">
      <div class="container">
        <div id="home-ai-mount"></div>
      </div>
    </section>

    <!-- 6. Loyalty Rewards Preview -->
    <section class="section">
      <div class="container">
        <div class="two-col" style="align-items:center;">
          <div>
            <span class="eyebrow">Digital Loyalty Program</span>
            <h2 style="font-size:2.3rem;margin-bottom:12px;">Collect 8 Coffee Stamps. Unlock Vintage Rewards.</h2>
            <p style="color:var(--text-muted);">
              Every completed purchase automatically stamps your digital vintage loyalty card — no paper cards to lose and duplicate-stamp protection built right in.
            </p>
            <div class="option-pills" style="margin:18px 0 24px;">
              ${state.rewards
                .map((r) => `<span class="meta-tag" style="padding:7px 12px;font-weight:500;">🎁 ${escapeHtml(r.title)}</span>`)
                .join('')}
            </div>
            <a href="#/loyalty" class="btn-primary">Open My Loyalty Card</a>
          </div>
          <div class="loyalty-card-visual">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="eyebrow" style="margin:0;">Vintage Member Card</span>
              <span class="badge badge-gold">8 Stamps = 1 Gift</span>
            </div>
            <h3 style="color:var(--cream);margin:8px 0 4px;">${escapeHtml(cafeName)}</h3>
            <p style="color:var(--beige);font-size:0.82rem;margin:0;">Demo Customer Ayesha starts with 7/8 stamps — complete 1 order to unlock!</p>
            <div class="stamp-grid">
              ${Array.from({ length: 8 }, (_, idx) => `<div class="stamp-slot ${idx < 7 ? 'earned' : ''}">${idx < 7 ? '☕<br/><small>#' + (idx + 1) + '</small>' : 'Slot ' + (idx + 1)}</div>`).join('')}
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 7. Customer Reviews & Contact Preview -->
    <section class="section section-dark">
      <div class="container">
        <div class="section-header">
          <span class="eyebrow">Guest Voices</span>
          <h2>Loved by Coffee &amp; Book Lovers</h2>
          <p>Real guest impressions from our vintage corners and 2-in-1 Signature Cup tastings.</p>
        </div>
        <div class="experience-grid anim-stagger">
          ${reviews
            .map(
              (fb) => `
            <div style="background:rgba(245,235,221,0.07);border:1px solid rgba(183,131,80,0.3);border-radius:16px;padding:22px;">
              <div style="color:var(--caramel);margin-bottom:8px;">${'★'.repeat(fb.rating)}${'☆'.repeat(5 - fb.rating)}</div>
              <p style="color:var(--cream);font-size:0.92rem;margin-top:0;">"${escapeHtml(fb.comment)}"</p>
              <div style="font-size:0.8rem;color:var(--beige);">
                — <strong>${escapeHtml(fb.customer_name)}</strong> · ${escapeHtml(fb.favorite_corner || 'Café Guest')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
        <div style="text-align:center;margin-top:32px;display:flex;gap:14px;justify-content:center;flex-wrap:wrap;">
          <a href="#/contact" class="btn-primary">Leave Feedback &amp; Visit Us</a>
          <a href="#/track" class="btn-outline-cream">Track an Active Order</a>
        </div>
      </div>
    </section>
  `;

  renderSignatureCupBuilder(root.querySelector('#home-signature-mount'), { compactHeading: true });
  renderAiAssistantWidget(root.querySelector('#home-ai-mount'));
  bindProductCardEvents(root.querySelector('#home-bestsellers-grid'));

  root.querySelector('#hero-order-now').onclick = () => {
    if (state.cart.length > 0) openCart();
    else window.location.hash = '#/menu';
  };
  root.querySelector('#hero-qr-sim').onclick = openQrSimulator;
}
