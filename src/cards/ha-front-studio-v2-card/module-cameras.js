// V2 Live Camera Hub module — 3 smart auto-groups (or manual override across all cameras),
// real <ha-camera-stream> live video with snapshot fallback, animated AI detection rings,
// and an iPhone-optimized swipeable/tabbed viewer + PC 3-up live grid.

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const DETECT_META = [
  { key: "smoke", label: "Røg", icon: "mdi:smoke-detector-alert", color: "#ef4444" },
  { key: "co", label: "CO", icon: "mdi:molecule-co", color: "#ef4444" },
  { key: "doorbell", label: "Dørklokke", icon: "mdi:doorbell-video", color: "#f97316" },
  { key: "person", label: "Person", icon: "mdi:walk", color: "#38bdf8" },
  { key: "vehicle", label: "Bil", icon: "mdi:car", color: "#a855f7" },
  { key: "animal", label: "Dyr", icon: "mdi:paw", color: "#22c55e" },
  { key: "package", label: "Pakke", icon: "mdi:package-variant", color: "#eab308" },
  { key: "motion", label: "Bevægelse", icon: "mdi:motion-sensor", color: "#60a5fa" },
];

function isDetActive(hass, det) {
  if (!det || !hass?.states) return false;
  if (typeof det === "string") {
    return hass.states[det]?.state === "on";
  }
  if (typeof det === "object" && det.entity_id) {
    const s = hass.states[det.entity_id];
    if (!s) return false;
    if (s.state === "on") return true;
    const lc = s.last_changed ? new Date(s.last_changed).getTime() : 0;
    if (det.event_type && s.attributes?.event_type === det.event_type && Date.now() - lc < 60000) return true;
  }
  return false;
}

export function resolveActiveCamera(hass, group, camMap, manualKey) {
  if (manualKey && camMap.has(manualKey)) return camMap.get(manualKey);
  const states = hass?.states || {};
  // 1. Selector entity (may hold entity_id or camera key)
  const selRaw = group.selector_entity ? String(states[group.selector_entity]?.state || "").trim() : "";
  if (selRaw && !["unknown", "unavailable", "none", ""].includes(selRaw.toLowerCase())) {
    if (camMap.has(selRaw)) return camMap.get(selRaw);
    for (const cam of camMap.values()) {
      if (cam.entity === selRaw || cam.name.toLowerCase() === selRaw.toLowerCase()) return cam;
    }
  }
  // 2. Fallback select entity
  const fbSel = group.fallback_select_entity ? String(states[group.fallback_select_entity]?.state || "").trim() : "";
  if (fbSel && !["unknown", "unavailable", "none", ""].includes(fbSel.toLowerCase())) {
    if (camMap.has(fbSel)) return camMap.get(fbSel);
    for (const cam of camMap.values()) {
      if (cam.name.toLowerCase() === fbSel.toLowerCase() || cam.key === fbSel.toLowerCase()) return cam;
    }
  }
  // 3. Configured fallback camera key
  if (group.fallback_camera && camMap.has(group.fallback_camera)) return camMap.get(group.fallback_camera);
  return camMap.values().next().value || null;
}

export function cameraDetections(hass, cam) {
  if (!cam?.detections) return [];
  const hits = [];
  for (const meta of DETECT_META) {
    if (isDetActive(hass, cam.detections[meta.key])) hits.push(meta);
  }
  return hits;
}

export class CameraHubV2Controller {
  constructor(rootEl, config, onNavigate) {
    this.root = rootEl;
    this.cfg = config || {};
    this.onNavigate = onNavigate;
    this.groups = Array.isArray(this.cfg.groups) ? this.cfg.groups : [];
    this.cameras = Array.isArray(this.cfg.cameras) ? this.cfg.cameras : [];
    this.camMap = new Map(this.cameras.map((c) => [c.key, c]));
    this.manualKeys = {}; // groupIndex -> camera key or null (auto)
    this.mobileGroupIdx = 0;
    this.pickerGroupIdx = null;
    this.streamEls = new Map(); // groupIndex -> { entity, el }
    this.hass = null;
    this.built = false;
  }

  mount() {
    if (this.built) return;
    this.built = true;

    const tabsHtml = this.groups
      .map(
        (g, idx) =>
          `<button class="cam-tab${idx === 0 ? " active" : ""}" type="button" data-g="${idx}">
            <span class="cam-tab-dot"></span>
            <span>${esc(g.name || `Kamera ${idx + 1}`)}</span>
          </button>`,
      )
      .join("");

    const cardsHtml = this.groups
      .map(
        (g, idx) => `
          <div class="cam-tile${idx === 0 ? " mob-active" : ""}" data-g="${idx}">
            <div class="cam-viewport" data-open-nav="1">
              <div class="cam-stream-host"></div>
              <img class="cam-snap" alt="" loading="lazy" />
              <div class="cam-grad"></div>
              <div class="cam-top-row">
                <span class="cam-live-pill"><i class="live-dot"></i>LIVE</span>
                <span class="cam-det-pill" hidden></span>
              </div>
              <div class="cam-bot-row">
                <div class="cam-meta">
                  <span class="cam-grp">${esc(g.name || "")}</span>
                  <strong class="cam-name">—</strong>
                </div>
                <button class="cam-switch-btn" type="button" data-pick="${idx}" title="Skift kamera" aria-label="Skift kamera">
                  <ha-icon icon="mdi:swap-horizontal"></ha-icon>
                </button>
              </div>
            </div>
            <div class="cam-picker" hidden></div>
          </div>`,
      )
      .join("");

    this.root.innerHTML = `
      <div class="cam-v2-wrap">
        <div class="cam-mob-tabs">${tabsHtml}</div>
        <div class="cam-grid">${cardsHtml}</div>
      </div>
    `;

    this.root.addEventListener("click", (e) => {
      const tab = e.target.closest(".cam-tab");
      if (tab) {
        this.mobileGroupIdx = Number(tab.dataset.g) || 0;
        this._syncMobileTabs();
        return;
      }
      const pickBtn = e.target.closest(".cam-switch-btn");
      if (pickBtn) {
        e.stopPropagation();
        const gi = Number(pickBtn.dataset.pick);
        this.pickerGroupIdx = this.pickerGroupIdx === gi ? null : gi;
        this._renderPickers();
        return;
      }
      const opt = e.target.closest(".cam-opt");
      if (opt) {
        e.stopPropagation();
        const gi = Number(opt.dataset.g);
        const key = opt.dataset.key;
        this.manualKeys[gi] = key === "__auto__" ? null : key;
        this.pickerGroupIdx = null;
        this._renderPickers();
        if (this.hass) this.update(this.hass);
        return;
      }
      const vp = e.target.closest("[data-open-nav]");
      if (vp && this.cfg.navigation_path) {
        this.onNavigate?.(this.cfg.navigation_path);
      }
    });
  }

  _syncMobileTabs() {
    this.root.querySelectorAll(".cam-tab").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.g) === this.mobileGroupIdx);
    });
    this.root.querySelectorAll(".cam-tile").forEach((el) => {
      el.classList.toggle("mob-active", Number(el.dataset.g) === this.mobileGroupIdx);
    });
  }

  _renderPickers() {
    this.root.querySelectorAll(".cam-tile").forEach((tile) => {
      const gi = Number(tile.dataset.g);
      const picker = tile.querySelector(".cam-picker");
      if (!picker) return;
      if (this.pickerGroupIdx !== gi) {
        picker.hidden = true;
        return;
      }
      const grp = this.groups[gi] || {};
      const keys = Array.isArray(grp.camera_keys) && grp.camera_keys.length ? grp.camera_keys : this.cameras.map((c) => c.key);
      const cur = this.manualKeys[gi] || "__auto__";
      picker.hidden = false;
      picker.innerHTML = [
        `<button class="cam-opt${cur === "__auto__" ? " active" : ""}" type="button" data-g="${gi}" data-key="__auto__">Auto</button>`,
        ...keys
          .map((k) => this.camMap.get(k))
          .filter(Boolean)
          .map(
            (c) =>
              `<button class="cam-opt${cur === c.key ? " active" : ""}" type="button" data-g="${gi}" data-key="${esc(c.key)}">${esc(c.name)}</button>`,
          ),
      ].join("");
    });
  }

  update(hass) {
    this.hass = hass;
    if (!this.built) this.mount();
    const canStream = typeof customElements !== "undefined" && Boolean(customElements.get("ha-camera-stream"));

    this.groups.forEach((grp, gi) => {
      const tile = this.root.querySelector(`.cam-tile[data-g="${gi}"]`);
      const tab = this.root.querySelector(`.cam-tab[data-g="${gi}"]`);
      if (!tile) return;

      const cam = resolveActiveCamera(hass, grp, this.camMap, this.manualKeys[gi]);
      if (!cam) return;

      const stateObj = hass?.states?.[cam.entity];
      const nameEl = tile.querySelector(".cam-name");
      const label = `${cam.name}${this.manualKeys[gi] ? " · Låst" : ""}`;
      if (nameEl && nameEl.textContent !== label) nameEl.textContent = label;

      // Detection glow & badge
      const dets = cameraDetections(hass, cam);
      const topDet = dets[0] || null;
      tile.classList.toggle("has-det", Boolean(topDet));
      if (topDet) tile.style.setProperty("--det-col", topDet.color);
      tab?.classList.toggle("has-det", Boolean(topDet));

      const detPill = tile.querySelector(".cam-det-pill");
      if (detPill) {
        if (topDet) {
          detPill.hidden = false;
          const html = `<ha-icon icon="${esc(topDet.icon)}"></ha-icon><span>${esc(topDet.label)}</span>`;
          if (detPill.dataset.sig !== html) {
            detPill.dataset.sig = html;
            detPill.innerHTML = html;
          }
        } else {
          detPill.hidden = true;
        }
      }

      // Live stream via native <ha-camera-stream> or snapshot image fallback
      const host = tile.querySelector(".cam-stream-host");
      const snap = tile.querySelector(".cam-snap");
      const pic = stateObj?.attributes?.entity_picture || "";
      if (snap) {
        if (pic && snap.getAttribute("src") !== pic) snap.setAttribute("src", pic);
        snap.style.transform = cam.fit_scale ? `scale(${cam.fit_scale})` : "";
      }

      if (canStream && host && stateObj) {
        let entry = this.streamEls.get(gi);
        if (!entry || entry.entity !== cam.entity) {
          host.innerHTML = "";
          const streamEl = document.createElement("ha-camera-stream");
          streamEl.muted = true;
          streamEl.controls = false;
          streamEl.allowExoPlayer = false;
          streamEl.style.cssText = `width:100%;height:100%;display:block;object-fit:cover;${cam.fit_scale ? `transform:scale(${cam.fit_scale});` : ""}`;
          host.appendChild(streamEl);
          entry = { entity: cam.entity, el: streamEl };
          this.streamEls.set(gi, entry);
        }
        entry.el.hass = hass;
        entry.el.stateObj = stateObj;
      }
    });
  }
}
