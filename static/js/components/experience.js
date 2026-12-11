// Dedicated Café Experience Page (Photography, Reading, Music & 2-in-1 Surprise Gift)

export function renderExperiencePage(root) {
  root.innerHTML = `
    <section class="section section-dark" style="padding:64px 0;">
      <div class="container" style="text-align:center;max-width:780px;">
        <span class="eyebrow">The Physical Sanctuary</span>
        <h1 style="color:var(--cream);font-size:clamp(2.1rem,4vw,3.3rem);margin-bottom:14px;">
          Coffee, Books, Vinyl Music &amp; Timeless Portraits in One Place.
        </h1>
        <p style="color:var(--beige);margin:0;">
          Every corner of THE COFFEE CORNER is thoughtfully styled with warm walnut, antique brass, soft Edison lighting, and smart QR table ordering so you never have to leave your moment.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="two-col" style="align-items:center;margin-bottom:56px;">
          <img src="/static/images/photo-corner.jpg" alt="Vintage Photography Corner" style="border-radius:18px;box-shadow:var(--shadow-deep);" />
          <div>
            <span class="eyebrow">Corner A · Table 02</span>
            <h2>Vintage Photography Corner</h2>
            <p style="color:var(--text-muted);">
              Step into a curated nostalgic alcove featuring an ornate antique gold-framed mirror, distressed leather trunks, retro film camera props, dried pampas botanicals, and warm tungsten lighting crafted for unforgettable portraits.
            </p>
            <a href="#/menu" class="btn-outline-dark">Order From Table 02</a>
          </div>
        </div>

        <div class="two-col" style="align-items:center;margin-bottom:56px;">
          <div>
            <span class="eyebrow">Corner B · Table 03</span>
            <h2>The Classic Reading Corner</h2>
            <p style="color:var(--text-muted);">
              Browse floor-to-ceiling mahogany bookshelves stocked with world literature, poetry, philosophy, and design journals. Sink into supple tan leather armchairs beneath warm brass reading lamps while scanning Table 03 QR for silent table-side ordering.
            </p>
            <a href="#/ai-assistant" class="btn-outline-dark">Ask AI Barista for a Reading Brew</a>
          </div>
          <img src="/static/images/reading-corner.svg" alt="Reading Corner" style="border-radius:18px;box-shadow:var(--shadow-deep);" />
        </div>

        <div class="two-col" style="align-items:center;margin-bottom:56px;">
          <img src="/static/images/music-corner.jpg" alt="Vinyl Music Corner" style="border-radius:18px;box-shadow:var(--shadow-deep);" />
          <div>
            <span class="eyebrow">Corner C · Table 04</span>
            <h2>The Vinyl Music Corner</h2>
            <p style="color:var(--text-muted);">
              Warm analog crackle from our walnut vinyl turntable spins soft jazz, acoustic folk, and lo-fi classics at a conversation-friendly volume — creating the quintessential rainy-day café mood.
            </p>
            <a href="#/menu" class="btn-outline-dark">Browse Seasonal Specials</a>
          </div>
        </div>

        <div class="two-col" style="align-items:center;">
          <div>
            <span class="eyebrow">Corner D · Our Signature Invention</span>
            <h2>The 2-in-1 Cup &amp; Surprise Gift Concept</h2>
            <p style="color:var(--text-muted);">
              Our patented-style dual-chamber stacked cup lets you enjoy two distinct coffee flavors in a single cup — hot or iced — accompanied by a charming surprise keepsake such as a brass coffee-bean keychain, artisanal Belgian chocolate, or vintage caramel candy.
            </p>
            <a href="#/signature-cup" class="btn-primary">Design Your 2-in-1 Signature Cup</a>
          </div>
          <img src="/static/images/signature-2in1-cup.jpg" alt="Signature 2-in-1 Coffee Cup and Surprise Gift" style="border-radius:18px;box-shadow:var(--shadow-deep);" />
        </div>
      </div>
    </section>
  `;
}
