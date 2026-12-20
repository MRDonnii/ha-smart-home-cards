const VERSION = "0.2.0";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[ch]);
}

function formatPrice(value, decimals = 2) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("da-DK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatShortDate(iso) {
  if (!iso || typeof iso !== "string") return "";
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return iso;
  return `${match[3]}.${match[2]}`;
}

function safeUrl(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : "";
}

class HATilbudsjaegerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HATilbudsjaegerCard.getStubConfig();
    this._hass = undefined;
    this._sig = "";
    this._selectedWatch = "__all__";
    this._onlyGoodDeals = false;
    this._refreshing = false;
    this._addedKeys = new Set();
    this._renderedOffers = [];
  }

  static getStubConfig() {
    return {
      title: "Tilbudsjæger",
      entity: "sensor.tilbudsjaeger_oversigt",
      todo_entity: "",
      only_good_deals: false,
      max_offers: 12,
    };
  }

  static getConfigElement() {
    return document.createElement("ha-tilbudsjaeger-card-editor");
  }

  setConfig(config) {
    this._config = {
      ...HATilbudsjaegerCard.getStubConfig(),
      ...(config || {}),
    };
    this._onlyGoodDeals = Boolean(this._config.only_good_deals);
    this._sig = "";
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const stateObj = hass?.states?.[this._config.entity];
    const sig = JSON.stringify([
      stateObj?.state,
      stateObj?.last_updated,
      stateObj?.attributes?.last_updated,
      stateObj?.attributes?.good_deals_count,
      stateObj?.attributes?.total_offers,
      stateObj?.attributes?.watches?.length,
    ]);
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  async _refresh() {
    if (!this._hass || this._refreshing) return;
    this._refreshing = true;
    this._render();
    try {
      await this._hass.callService("tilbudsjaeger", "refresh", {});
    } catch (_) {
      // Ignorér hvis service fejler eller ikke er klar
    } finally {
      window.setTimeout(() => {
        this._refreshing = false;
        this._render();
      }, 900);
    }
  }

  async _addToTodo(index) {
    const entry = this._renderedOffers[index];
    if (!this._hass || !entry) return;
    const { offer, watch, key } = entry;
    const payload = {
      product: offer.product || watch?.name || "Tilbud",
      chain: offer.chain || "",
      price: offer.price,
      unit_price: offer.unit_price,
      unit: offer.unit || watch?.unit || "",
      end_date: offer.end_date || "",
    };
    if (this._config.todo_entity) {
      payload.todo_entity = this._config.todo_entity;
    }
    try {
      await this._hass.callService("tilbudsjaeger", "add_to_todo", payload);
      this._addedKeys.add(key);
      this._render();
      window.setTimeout(() => {
        this._addedKeys.delete(key);
        this._render();
      }, 2400);
    } catch (_) {
      // Ignorér hvis service fejler eller ikke er klar
    }
  }

  _moreInfo() {
    if (!this._config.entity) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId: this._config.entity },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _renderPriceContext(watch) {
    if (!watch) return "";
    const parts = [];
    const unitDisplay = watch.unit_display || `kr/${watch.unit || "kg"}`;
    if (watch.max_unit_price != null && Number.isFinite(Number(watch.max_unit_price))) {
      parts.push(
        `<span class="ctx-pill target"><ha-icon icon="mdi:bullseye-arrow"></ha-icon>Målpris ≤ ${esc(formatPrice(watch.max_unit_price))} ${esc(unitDisplay)}</span>`,
      );
    }
    if (watch.normal_price && Number.isFinite(Number(watch.normal_price.unit_price))) {
      const chain = watch.normal_price.chain ? ` (${watch.normal_price.chain})` : "";
      parts.push(
        `<span class="ctx-pill"><ha-icon icon="mdi:scale-balance"></ha-icon>Normalpris ${esc(formatPrice(watch.normal_price.unit_price))} ${esc(unitDisplay)}${esc(chain)}</span>`,
      );
    }
    if (watch.lowest_seen_price != null && Number.isFinite(Number(watch.lowest_seen_price))) {
      parts.push(
        `<span class="ctx-pill best"><ha-icon icon="mdi:trophy-outline"></ha-icon>Lavest set ${esc(formatPrice(watch.lowest_seen_price))} ${esc(unitDisplay)}</span>`,
      );
    }
    if (!parts.length) return "";
    return `<div class="context-bar">${parts.join("")}</div>`;
  }

  _renderOfferRow(offer, watch, index, key) {
    const unitDisplay = watch?.unit_display || `kr/${offer.unit || watch?.unit || "kg"}`;
    const isGood = Boolean(offer.is_good_deal);
    const isUpcoming = Boolean(offer.is_upcoming);
    const isAdded = this._addedKeys.has(key);
    const dateLabel = isUpcoming
      ? (offer.start_date ? `fra ${formatShortDate(offer.start_date)}` : "Kommende")
      : (offer.end_date ? `til ${formatShortDate(offer.end_date)}` : "");
    const link = safeUrl(offer.url);

    const contextBits = [];
    if (this._selectedWatch === "__all__" && watch?.name) {
      contextBits.push(watch.name);
    }
    if (offer.package_text) {
      contextBits.push(offer.package_text);
    }
    if (Number.isFinite(Number(offer.price))) {
      contextBits.push(`${formatPrice(offer.price)} kr.`);
    }

    const hintBits = [];
    if (watch?.max_unit_price != null && Number.isFinite(Number(watch.max_unit_price))) {
      hintBits.push(`Mål ≤ ${formatPrice(watch.max_unit_price)}`);
    }
    if (watch?.normal_price && Number.isFinite(Number(watch.normal_price.unit_price))) {
      hintBits.push(`Normal ${formatPrice(watch.normal_price.unit_price)}`);
    }
    if (watch?.lowest_seen_price != null && Number.isFinite(Number(watch.lowest_seen_price))) {
      hintBits.push(`Bund ${formatPrice(watch.lowest_seen_price)}`);
    }

    const mainContent = `
      <div class="offer-top">
        <span class="chain">${esc(offer.chain || "Ukendt kæde")}</span>
        ${isGood ? `<span class="mini-badge good">Godt tilbud</span>` : ""}
        ${isUpcoming ? `<span class="mini-badge upcoming">Kommende</span>` : ""}
        ${dateLabel ? `<span class="date">${esc(dateLabel)}</span>` : ""}
      </div>
      <div class="product">${esc(offer.product || watch?.name || "Tilbud")}</div>
      <div class="meta">
        <span>${esc(contextBits.join(" · "))}</span>
        ${hintBits.length ? `<span class="price-hints">${esc(hintBits.join(" · "))}</span>` : ""}
      </div>
    `;

    return `<div class="offer-row ${isGood ? "good" : ""}">
      <div class="price-pill ${isGood ? "good" : ""}">
        <strong>${esc(formatPrice(offer.unit_price))}</strong>
        <span>${esc(unitDisplay)}</span>
      </div>
      ${link
        ? `<a class="offer-main offer-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${mainContent}</a>`
        : `<div class="offer-main">${mainContent}</div>`}
      <div class="row-actions">
        <button class="cart-btn ${isAdded ? "added" : ""}" data-add-idx="${index}" title="Tilføj til indkøbsliste">
          <ha-icon icon="${isAdded ? "mdi:check" : "mdi:cart-plus"}"></ha-icon>
          <span>${isAdded ? "Tilføjet ✓" : "+ Kurv"}</span>
        </button>
        ${link ? `<a class="ext" href="${esc(link)}" target="_blank" rel="noopener noreferrer" title="Åbn tilbud"><ha-icon icon="mdi:open-in-new"></ha-icon></a>` : ""}
      </div>
    </div>`;
  }

  _render() {
    if (!this.shadowRoot) return;
    const stateObj = this._hass?.states?.[this._config.entity];
    const attrs = stateObj?.attributes || {};
    const watches = Array.isArray(attrs.watches) ? attrs.watches : [];
    const goodDealsCount = Number(attrs.good_deals_count ?? stateObj?.state ?? 0) || 0;
    const localChains = Array.isArray(attrs.local_chains) ? attrs.local_chains : [];
    const radiusKm = attrs.radius_km != null ? Number(attrs.radius_km) : null;

    if (
      this._selectedWatch !== "__all__" &&
      !watches.some((w) => w.id === this._selectedWatch)
    ) {
      this._selectedWatch = "__all__";
    }

    const activeWatch =
      this._selectedWatch === "__all__"
        ? null
        : watches.find((w) => w.id === this._selectedWatch) || null;

    const rows = [];
    const targetWatches = activeWatch ? [activeWatch] : watches;
    for (const watch of targetWatches) {
      const offers = Array.isArray(watch.offers) ? watch.offers : [];
      for (const offer of offers) {
        if (this._onlyGoodDeals && !offer.is_good_deal) continue;
        rows.push({ offer, watch });
      }
    }

    rows.sort((a, b) => {
      if (Boolean(b.offer.is_good_deal) !== Boolean(a.offer.is_good_deal)) {
        return Number(Boolean(b.offer.is_good_deal)) - Number(Boolean(a.offer.is_good_deal));
      }
      return (Number(a.offer.unit_price) || 999999) - (Number(b.offer.unit_price) || 999999);
    });

    const maxOffers = Number(this._config.max_offers);
    const visibleRows =
      Number.isFinite(maxOffers) && maxOffers > 0 ? rows.slice(0, maxOffers) : rows;
    this._renderedOffers = visibleRows.map(({ offer, watch }, idx) => ({
      offer,
      watch,
      key: `${watch?.id || ""}|${offer.chain || ""}|${offer.product || ""}|${offer.price ?? ""}|${idx}`,
    }));

    const chainsTitle = localChains.length ? localChains.join(", ") : "Ingen lokale kæder fundet";
    const radiusText =
      localChains.length || radiusKm != null
        ? `${localChains.length} kæder${radiusKm != null ? ` · ${radiusKm} km` : ""}`
        : "";

    this.shadowRoot.innerHTML = `<style>
      :host {
        display: block;
        --accent: var(--dashboard-accent, var(--primary-color, #38bdf8));
        --good: var(--dashboard-success, var(--success-color, #22c55e));
        --warn: var(--dashboard-warning, var(--warning-color, #f59e0b));
        --muted: var(--secondary-text-color, #8b99aa);
        --surface: var(--dashboard-card-bg, var(--ha-card-background, var(--card-background-color, #111820)));
        --edge: var(--dashboard-border-neutral, var(--divider-color, rgba(127, 145, 165, .22)));
      }
      * { box-sizing: border-box; }
      button { font: inherit; color: inherit; }
      ha-card {
        overflow: hidden;
        padding: 16px;
        border: 1px solid var(--edge);
        border-left: calc(var(--dashboard-left-accent-width, 1) * 4px) solid var(--good);
        border-radius: 20px;
        background:
          radial-gradient(circle at 92% -10%, color-mix(in srgb, var(--good) 12%, transparent), transparent 34%),
          var(--surface);
        color: var(--primary-text-color);
        box-shadow: var(--ha-card-box-shadow);
      }
      .topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .title-wrap {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        cursor: pointer;
      }
      .title-icon {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 11px;
        background: color-mix(in srgb, var(--good) 16%, transparent);
        color: var(--good);
        flex: 0 0 auto;
      }
      .title-icon ha-icon { --mdc-icon-size: 19px; }
      .title-text {
        font-size: 16px;
        font-weight: 800;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .deal-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 800;
        background: color-mix(in srgb, var(--good) 18%, transparent);
        color: var(--good);
        white-space: nowrap;
      }
      .deal-badge.zero {
        background: color-mix(in srgb, var(--muted) 16%, transparent);
        color: var(--muted);
      }
      .top-actions {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
      }
      .pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border: 1px solid var(--edge);
        border-radius: 999px;
        background: rgba(255, 255, 255, .035);
        color: var(--muted);
        font-size: 11px;
        font-weight: 700;
      }
      .pill ha-icon { --mdc-icon-size: 14px; color: var(--accent); }
      .icon-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--edge));
        border-radius: 999px;
        background: color-mix(in srgb, var(--accent) 12%, transparent);
        color: var(--accent);
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
      }
      .icon-btn:hover { filter: brightness(1.1); }
      .icon-btn ha-icon { --mdc-icon-size: 15px; }
      .icon-btn.spinning ha-icon { animation: spin 1s linear infinite; }
      .controls {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
        flex-wrap: wrap;
      }
      .tabs {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        padding-bottom: 2px;
        flex: 1 1 200px;
        scrollbar-width: thin;
      }
      .tab {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 6px 11px;
        border: 1px solid var(--edge);
        border-radius: 999px;
        background: rgba(255, 255, 255, .03);
        color: var(--muted);
        font-size: 11.5px;
        font-weight: 700;
        white-space: nowrap;
        cursor: pointer;
      }
      .tab ha-icon { --mdc-icon-size: 14px; }
      .tab.active {
        border-color: color-mix(in srgb, var(--accent) 45%, var(--edge));
        background: color-mix(in srgb, var(--accent) 16%, transparent);
        color: var(--primary-text-color);
      }
      .tab .dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--good);
      }
      .tab .cnt {
        font-size: 10px;
        opacity: .75;
      }
      .filter-toggle {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 11px;
        border: 1px solid var(--edge);
        border-radius: 999px;
        background: rgba(255, 255, 255, .03);
        color: var(--muted);
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      }
      .filter-toggle ha-icon { --mdc-icon-size: 14px; }
      .filter-toggle.on {
        border-color: color-mix(in srgb, var(--good) 45%, var(--edge));
        background: color-mix(in srgb, var(--good) 16%, transparent);
        color: var(--good);
      }
      .context-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 10px;
      }
      .ctx-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 9px;
        border: 1px solid var(--edge);
        border-radius: 9px;
        background: rgba(255, 255, 255, .03);
        color: var(--muted);
        font-size: 10.5px;
        font-weight: 700;
      }
      .ctx-pill ha-icon { --mdc-icon-size: 13px; }
      .ctx-pill.target { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 28%, var(--edge)); }
      .ctx-pill.best { color: var(--good); border-color: color-mix(in srgb, var(--good) 28%, var(--edge)); }
      .list {
        display: grid;
        gap: 8px;
      }
      .offer-row {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 11px;
        padding: 10px 12px;
        border: 1px solid var(--edge);
        border-left: calc(var(--dashboard-left-accent-width, 1) * 3px) solid var(--accent);
        border-radius: 14px;
        background: rgba(255, 255, 255, .025);
        color: inherit;
        text-decoration: none;
        transition: border-color .15s ease, background .15s ease;
      }
      .offer-row.good {
        border-left-color: var(--good);
        border-color: color-mix(in srgb, var(--good) 28%, var(--edge));
        background: linear-gradient(135deg, color-mix(in srgb, var(--good) 9%, transparent), transparent 60%);
      }
      .offer-row:hover {
        border-color: color-mix(in srgb, var(--accent) 45%, var(--edge));
      }
      .offer-link {
        color: inherit;
        text-decoration: none;
      }
      .row-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex: 0 0 auto;
      }
      .cart-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 5px 9px;
        border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--edge));
        border-radius: 9px;
        background: color-mix(in srgb, var(--accent) 10%, transparent);
        color: var(--accent);
        font-size: 10.5px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
        transition: background .15s ease, border-color .15s ease, color .15s ease;
      }
      .cart-btn:hover { filter: brightness(1.12); }
      .cart-btn ha-icon { --mdc-icon-size: 14px; }
      .cart-btn.added {
        border-color: color-mix(in srgb, var(--good) 45%, var(--edge));
        background: color-mix(in srgb, var(--good) 18%, transparent);
        color: var(--good);
      }
      .price-pill {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-width: 78px;
        padding: 6px 8px;
        border-radius: 11px;
        background: color-mix(in srgb, var(--accent) 13%, transparent);
        color: var(--accent);
        text-align: center;
      }
      .price-pill.good {
        background: color-mix(in srgb, var(--good) 18%, transparent);
        color: var(--good);
      }
      .price-pill strong {
        font-size: 14px;
        line-height: 1.1;
        font-weight: 900;
      }
      .price-pill span {
        font-size: 9.5px;
        font-weight: 700;
        opacity: .85;
      }
      .offer-main {
        min-width: 0;
        display: grid;
        gap: 2px;
      }
      .offer-top {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        font-size: 11px;
      }
      .chain {
        font-weight: 800;
        color: var(--primary-text-color);
      }
      .mini-badge {
        padding: 1px 6px;
        border-radius: 999px;
        font-size: 9.5px;
        font-weight: 800;
      }
      .mini-badge.good {
        background: color-mix(in srgb, var(--good) 18%, transparent);
        color: var(--good);
      }
      .mini-badge.upcoming {
        background: color-mix(in srgb, var(--warn) 18%, transparent);
        color: var(--warn);
      }
      .date {
        color: var(--muted);
        font-size: 10.5px;
        margin-left: auto;
      }
      .product {
        font-size: 13px;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 11px;
        color: var(--muted);
      }
      .price-hints {
        font-size: 10px;
        opacity: .88;
      }
      .ext {
        color: var(--muted);
        display: grid;
        place-items: center;
        padding: 4px;
        border-radius: 8px;
        text-decoration: none;
      }
      .ext:hover { color: var(--accent); }
      .ext ha-icon { --mdc-icon-size: 16px; }
      .empty {
        padding: 22px 12px;
        text-align: center;
        color: var(--muted);
        font-size: 12.5px;
        border: 1px dashed var(--edge);
        border-radius: 14px;
      }
      .more-note {
        margin-top: 8px;
        text-align: center;
        font-size: 11px;
        color: var(--muted);
      }
      @keyframes spin { to { transform: rotate(360deg); } }
      @media (max-width: 520px) {
        ha-card { padding: 13px; }
        .offer-row { gap: 9px; padding: 9px 10px; grid-template-columns: auto minmax(0, 1fr); }
        .row-actions { grid-column: 1 / -1; justify-content: flex-end; }
        .price-pill { min-width: 68px; }
      }
    </style>
    <ha-card>
      <div class="topbar">
        <div class="title-wrap" data-more>
          <span class="title-icon"><ha-icon icon="mdi:tag-multiple"></ha-icon></span>
          <span class="title-text">${esc(this._config.title || "Tilbudsjæger")}</span>
          <span class="deal-badge ${goodDealsCount === 0 ? "zero" : ""}">${goodDealsCount} gode</span>
        </div>
        <div class="top-actions">
          ${radiusText ? `<span class="pill" title="${esc(chainsTitle)}"><ha-icon icon="mdi:store-marker"></ha-icon>${esc(radiusText)}</span>` : ""}
          <button class="icon-btn ${this._refreshing ? "spinning" : ""}" data-refresh title="Opdater tilbud nu">
            <ha-icon icon="mdi:refresh"></ha-icon><span>Opdater</span>
          </button>
        </div>
      </div>

      ${!stateObj ? `<div class="empty">Entitet ikke fundet: <code>${esc(this._config.entity)}</code></div>` : `
        <div class="controls">
          <div class="tabs">
            <button class="tab ${this._selectedWatch === "__all__" ? "active" : ""}" data-watch="__all__">
              <ha-icon icon="mdi:view-grid-outline"></ha-icon>
              <span>Alle</span>
              <span class="cnt">(${watches.reduce((sum, w) => sum + (w.offers?.length || 0), 0)})</span>
            </button>
            ${watches.map((w) => `
              <button class="tab ${this._selectedWatch === w.id ? "active" : ""}" data-watch="${esc(w.id)}">
                ${w.good_deal ? `<i class="dot"></i>` : ""}
                <ha-icon icon="${esc(w.icon || "mdi:tag-outline")}"></ha-icon>
                <span>${esc(w.name || w.id)}</span>
                <span class="cnt">(${w.offers?.length || 0})</span>
              </button>
            `).join("")}
          </div>
          <button class="filter-toggle ${this._onlyGoodDeals ? "on" : ""}" data-good-toggle>
            <ha-icon icon="${this._onlyGoodDeals ? "mdi:check-circle" : "mdi:filter-outline"}"></ha-icon>
            <span>Kun gode tilbud</span>
          </button>
        </div>

        ${this._renderPriceContext(activeWatch)}

        <div class="list">
          ${this._renderedOffers.length
            ? this._renderedOffers.map((item, idx) => this._renderOfferRow(item.offer, item.watch, idx, item.key)).join("")
            : `<div class="empty">${this._onlyGoodDeals ? "Ingen gode tilbud matcher filteret lige nu." : "Ingen aktuelle tilbud fundet."}</div>`}
        </div>
        ${rows.length > visibleRows.length ? `<div class="more-note">Viser ${visibleRows.length} af ${rows.length} tilbud</div>` : ""}
      `}
    </ha-card>`;

    this.shadowRoot.querySelector("[data-more]")?.addEventListener("click", () => this._moreInfo());
    this.shadowRoot.querySelector("[data-refresh]")?.addEventListener("click", () => this._refresh());
    this.shadowRoot.querySelector("[data-good-toggle]")?.addEventListener("click", () => {
      this._onlyGoodDeals = !this._onlyGoodDeals;
      this._render();
    });
    this.shadowRoot.querySelectorAll("[data-watch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._selectedWatch = btn.dataset.watch;
        this._render();
      });
    });
    this.shadowRoot.querySelectorAll("[data-add-idx]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this._addToTodo(Number(btn.dataset.addIdx));
      });
    });
  }

  getCardSize() {
    return 6;
  }
}

class HATilbudsjaegerCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = HATilbudsjaegerCard.getStubConfig();
    this._hass = undefined;
    this._built = false;
  }

  setConfig(config) {
    this._config = { ...HATilbudsjaegerCard.getStubConfig(), ...(config || {}) };
    if (!this._built) this._build();
    this._sync();
  }

  set hass(hass) {
    this._hass = hass;
    this.shadowRoot?.querySelectorAll("ha-entity-picker").forEach((el) => {
      el.hass = hass;
    });
  }

  _emit() {
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: structuredClone(this._config) },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _build() {
    if (!this.shadowRoot) return;
    this._built = true;
    this.shadowRoot.innerHTML = `<style>
      * { box-sizing: border-box; }
      .editor { display: grid; gap: 12px; padding: 8px 0; color: var(--primary-text-color); }
      .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      label { display: grid; gap: 5px; font-size: 12px; color: var(--secondary-text-color); }
      input[type="text"], input[type="number"] {
        width: 100%; min-height: 40px; padding: 8px 10px;
        border: 1px solid var(--divider-color); border-radius: 9px;
        background: var(--input-fill-color, rgba(0, 0, 0, .06));
        color: var(--primary-text-color); font: inherit;
      }
      .check { display: flex; align-items: center; gap: 8px; cursor: pointer; color: var(--primary-text-color); }
      .check input { width: 18px; height: 18px; }
      ha-entity-picker { display: block; }
      @media (max-width: 560px) { .row { grid-template-columns: 1fr; } }
    </style>
    <div class="editor">
      <div class="row">
        <label><span>Titel</span><input type="text" data-key="title" /></label>
        <label><span>Maks antal tilbud (0 = alle)</span><input type="number" min="0" max="100" data-key="max_offers" /></label>
      </div>
      <label><span>Oversigts-entitet</span><ha-entity-picker data-entity-key="entity" allow-custom-entity></ha-entity-picker></label>
      <label><span>Indkøbsliste (valgfri todo-entitet)</span><ha-entity-picker data-entity-key="todo_entity" allow-custom-entity></ha-entity-picker></label>
      <label class="check"><input type="checkbox" data-bool-key="only_good_deals" /><span>Start med "Kun gode tilbud" aktiv</span></label>
    </div>`;

    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      input.addEventListener("change", () => {
        const key = input.dataset.key;
        this._config[key] = input.type === "number" ? Number(input.value) : input.value;
        this._emit();
      });
    });
    this.shadowRoot.querySelectorAll("[data-bool-key]").forEach((input) => {
      input.addEventListener("change", () => {
        this._config[input.dataset.boolKey] = input.checked;
        this._emit();
      });
    });
    this.shadowRoot.querySelectorAll("[data-entity-key]").forEach((picker) => {
      picker.hass = this._hass;
      picker.addEventListener("value-changed", (ev) => {
        const val = ev.detail?.value ?? "";
        if (this._config[picker.dataset.entityKey] !== val) {
          this._config[picker.dataset.entityKey] = val;
          this._emit();
        }
      });
    });
  }

  _sync() {
    if (!this.shadowRoot) return;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((input) => {
      const val = this._config[input.dataset.key] ?? "";
      if (document.activeElement !== input) input.value = val;
    });
    this.shadowRoot.querySelectorAll("[data-bool-key]").forEach((input) => {
      input.checked = Boolean(this._config[input.dataset.boolKey]);
    });
    this.shadowRoot.querySelectorAll("[data-entity-key]").forEach((picker) => {
      picker.hass = this._hass;
      picker.value = this._config[picker.dataset.entityKey] || "";
    });
  }
}

if (!customElements.get("ha-tilbudsjaeger-card")) {
  customElements.define("ha-tilbudsjaeger-card", HATilbudsjaegerCard);
}
if (!customElements.get("ha-tilbudsjaeger-card-editor")) {
  customElements.define("ha-tilbudsjaeger-card-editor", HATilbudsjaegerCardEditor);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "ha-tilbudsjaeger-card",
  name: "HA Tilbudsjæger Card",
  description: "Oversigt over dagligvaretilbud, enhedspriser og gode tilbud fra Tilbudsjæger",
  preview: true,
});
console.info(
  `%c HA-TILBUDSJAEGER-CARD %c v${VERSION} `,
  "color:#06150e;background:#22c55e;font-weight:800",
  "color:#22c55e;background:#102030",
);
