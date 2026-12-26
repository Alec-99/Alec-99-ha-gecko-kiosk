// Optional Lovelace resource. State comes exclusively from hass.
const MODES = [
  ["heat", "Verwarmen", "M12 2c1 6-7 8-7 13a7 7 0 0 0 14 0c0-3-1-5-3-7 0 2-1 3-2 4 1-4 0-7-2-10Z"],
  ["cool", "Koelen", "M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4M17 19l-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1"],
  ["dry", "Drogen", "M12 2C10 6 5 11 5 15a7 7 0 1 0 14 0c0-4-5-9-7-13ZM9 15q0 3 3 3"],
  ["fan_only", "Ventileren", "M2 8h11a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3"],
  ["off", "Uit", "M12 2v9M7 5a9 9 0 1 0 10 0"],
];
const FANS = ["Automatic", "1", "2", "3", "4", "5"];
const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const air = icon("M4 4h16q2 0 2 2v5q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Zm2 6h12M7 16q0 4-3 4m8-4v5m5-5q0 4 3 4");
const stepper = `<div class="steps">
  <button data-step="-1" aria-label="Temperatuur verlagen">−</button>
  <span class="target"></span>
  <button data-step="1" aria-label="Temperatuur verhogen">+</button>
</div>`;
const template = document.createElement("template");
template.innerHTML = `<style>
  :host { display:block; height:100%; min-height:120px; container-type:size; --surface:#202124; --well:#2a2b2e; --ink:#f2f3f5;
    --muted:#bbc0c8; --accent:#c4cbd3; --tint:#353a42; color:var(--ink);
    font: 15px/1.3 Roboto, system-ui, sans-serif; font-variant-numeric:tabular-nums }
  :host([mode=heat]) { --accent:#ffbd88; --tint:#503526 }
  :host([mode=cool]) { --accent:#9bcaff; --tint:#263d55 }
  :host([mode=dry]) { --accent:#86e2d4; --tint:#1f433f }
  :host([mode=fan_only]) { --accent:#86e3aa; --tint:#234738 }
  * { box-sizing:border-box }
  button,select { color:inherit; font:inherit; cursor:pointer; padding:0; border:0;
    background:var(--well); border-radius:14px; min-height:46px; touch-action:manipulation }
  button:focus-visible,select:focus-visible { outline:2px solid var(--accent); outline-offset:2px }
  :disabled { opacity:.42; cursor:default }
  button:active:enabled { filter:brightness(1.35) }
  svg { width:24px; height:24px; fill:none; stroke:currentColor; stroke-width:1.75;
    stroke-linejoin:round; stroke-linecap:round; flex:none }
  .tile, dialog { color:var(--ink); background:var(--surface); border:1px solid #3f4043;
    border-radius:var(--ha-card-border-radius,16px); padding:12px; color-scheme:dark }
  .tile { display:grid; height:100%; gap:6px; grid-template-rows:1fr auto auto }
  @container (height < 168px) {
    .tile { grid-template-rows:1fr 1fr; gap:4px; padding:8px }
    .tile .preset { display:none }
  }
  .row, .steps, .title { display:flex; align-items:center; gap:12px; min-width:0 }
  .row, .steps { justify-content:space-between }
  .title { flex:1; text-align:left; background:none }
  .symbol, .close { display:grid; place-items:center; border-radius:50%; width:46px; height:46px;
    flex:none; background:var(--tint); color:var(--accent) }
  .close { background:var(--well); color:var(--ink) }
  .text, label { min-width:0 }
  .text { flex:1 }
  .text > *, .preset span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
  .name { font-size:17px; font-weight:550 }
  small, label, .hint, .caption { color:var(--muted); font-size:14px }
  .steps { background:var(--well); border-radius:25px; font-size:20px; font-weight:550 }
  .steps button { width:46px; border-radius:50%; color:var(--accent); font-size:28px; line-height:1 }
  .preset { padding:0 12px; background:none; min-height:44px }
  .preset span { flex:1; text-align:right; color:var(--accent) }
  dialog { width:min(660px,96vw); max-width:none; max-height:96dvh; padding:24px;
    border-radius:28px; overscroll-behavior:contain; box-shadow:0 16px 70px #0006 }
  dialog::backdrop { background:#080b10b8 }
  dialog .name { font-size:23px }
  .temps { display:grid; grid-template-columns: 2fr 3fr; align-items:center; text-align:center;
    padding:20px 0; border-radius:22px; background:var(--well); margin-top:20px }
  .temps > div + div { border-left:1px solid #ffffff24 }
  .temps .steps { justify-content:space-evenly; gap:4px; background:none }
  .temps .current, .temps .target { display:block; font-size:clamp(28px,6vw,46px);
    line-height:1.45; letter-spacing:-1.6px; font-weight:500; white-space:nowrap }
  .temps .target { color:var(--accent) }
  .temps button { background:var(--tint); width:54px; min-height:54px }
  .caption { display:block; margin:18px 0 8px }
  .choices, .menus { display:grid; gap:8px; grid-template-columns:repeat(5,minmax(0,1fr)) }
  .choices button { display:flex; flex-direction:column; align-items:center; justify-content:center;
    min-height:76px; gap:6px; font-size:14px }
  .choices [aria-pressed=true] { color:var(--accent); background:var(--tint); opacity:1;
    box-shadow:inset 0 0 0 1.5px currentColor; font-weight:600 }
  .fans { grid-template-columns:1.5fr repeat(5,1fr) }
  .fans button { min-height:50px; font-size:17px }
  .menus { grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px }
  select { padding:0 12px; width:100%; min-height:52px; font-size:17px; color:var(--ink);
    text-overflow:ellipsis }
  .hint { margin:14px 0 0; text-align:center }
  .hint:empty { display:none }
  .warn { color:#ffcb98 }
  @media(max-width:550px) {
    dialog { padding:14px }
    .choices { gap:4px; grid-template-columns:repeat(3,1fr) }
    .fans { grid-template-columns:1.6fr repeat(5,1fr) }
    .temps { grid-template-columns:1fr; gap:10px; padding:12px 0 }
    .temps > div + div { border:none }
    .temps .current { font-size:22px }
    .fans button { font-size:14px }
    .choices:not(.fans) button { min-height:62px }
    .menus { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px }
    .menus select { font-size:15px; padding:0 6px }
  }
  @media(max-height:650px) { dialog { padding:14px } .temps { padding:8px 0; margin-top:10px }
    .caption { margin-top:10px } }
</style>
<div class="tile">
  <button class="title" aria-haspopup="dialog"><span class="symbol">${air}</span>
    <span class="text"><b class="name"></b><small class="status"></small></span>
    <span><small>Nu </small><span class="current"></span></span>${icon("m9 6 6 6-6 6")}</button>
  ${stepper}
  <button class="preset row" aria-haspopup="dialog"><small>Preset</small><span></span>${icon("m6 9 6 6 6-6")}</button>
</div>
<dialog aria-labelledby="heading">
  <div class="row"><div class="title"><span class="symbol">${air}</span>
    <div class="text"><b class="name" id="heading"></b><small class="status" role="status"></small></div></div>
    <button class="close" aria-label="Sluiten" autofocus>${icon("M6 6l12 12M6 18 18 6")}</button></div>
  <div class="temps">
    <div><small>Nu</small><span class="current"></span></div>
    <div><small>Ingesteld</small>${stepper}</div>
  </div>
  <span class="caption">Modus</span>
  <div class="choices" role="group" aria-label="Modus">${MODES.map(([value,label,path]) =>
    `<button data-mode="${value}">${icon(path)}${label}</button>`).join("")}</div>
  <span class="caption">Ventilator</span>
  <div class="choices fans" role="group" aria-label="Ventilator">${FANS.map(value =>
    `<button data-fan="${value}" aria-label="${value}">${value === "Automatic" ? "Auto" : value}</button>`).join("")}</div>
  <div class="menus">
    <label><span class="caption">Preset</span><select id="preset"></select></label>
    <label><span class="caption">Blaas-richting</span><select id="vertical"></select></label>
  </div>
  <div class="hint" role="status"></div>
</dialog>`;

const options = list => Array.isArray(list) ? list.filter(v => typeof v === "string" && v.trim()) : [];
const temperature = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 2 });
const available = state => !!state && !["unknown", "unavailable"].includes(state.state)
  && state.attributes?.restored !== true;

class GeckoClimateCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:"open"}).append(template.content.cloneNode(true));
    const root = this.shadowRoot;
    this.dialog = root.querySelector("dialog");
    root.querySelectorAll("[aria-haspopup]").forEach(b => b.onclick = () => this.dialog.showModal());
    root.querySelector(".close").onclick = () => this.dialog.close();
    this.dialog.onclick = e => {
      if (e.target !== this.dialog) return;
      const r = this.dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        this.dialog.close();
    };
    root.querySelectorAll("[data-step],[data-mode],[data-fan]").forEach(b => {
      b.onclick = () => this.send(b);
    });
    root.querySelectorAll("select").forEach(s => s.onchange = () => this.send(s));
  }

  getCardSize() { return 3; }
  getGridOptions() { return {columns:12, rows:3, min_rows:2}; }

  setConfig(config) {
    if (typeof config?.entity !== "string" || typeof config.vertical_entity !== "string" ||
        !/^climate\.[a-z0-9_]+$/.test(config.entity) ||
        !/^select\.[a-z0-9_]+$/.test(config.vertical_entity))
      throw new Error("Geef een climate.entity en een verticale select.entity op.");
    if (config.entity !== this.config?.entity || config.vertical_entity !== this.config?.vertical_entity) {
      if (this.dialog.open) this.dialog.close();
      clearTimeout(this.pending?.timer);
      this.pending = this.failure = null;
    }
    this.config = {...config};
    this.render();
  }

  set hass(value) {
    const old = this.ha;
    this.ha = value;
    // HA delivers a new object for unrelated sensor updates. Keep the dialog stable.
    if (this.config && old !== value && old && value &&
        value.states?.[this.config.entity] === old.states?.[this.config.entity] &&
        value.states?.[this.config.vertical_entity] === old.states?.[this.config.vertical_entity] &&
        this.lastOnline === this.online() && old.services === value.services &&
        old.config === value.config && !this.pending && !this.failure) return;
    this.render();
  }

  connectedCallback() { this.render(); }
  disconnectedCallback() { if (this.dialog.open) this.dialog.close(); }

  online() {
    const h = this.ha;
    return (h?.connected ?? h?.connection?.connected) === true &&
      h?.connection?.connected !== false && typeof h?.callService === "function";
  }

  model() {
    const {entity, vertical_entity} = this.config;
    const h = this.ha;
    const c = h?.states?.[entity], v = h?.states?.[vertical_entity];
    const a = c?.attributes || {};
    const online = this.online();
    const mode = MODES.find(([id]) => id === c?.state);
    const modes = options(a.hvac_modes);
    const ready = online && available(c) && mode && modes.includes(c.state);
    const validVertical = available(v) && options(v.attributes?.options).includes(v.state);
    return {c, v, a, online, mode, modes, ready, validVertical};
  }

  // Re-evaluate the exact operation on tap, including advertised capabilities.
  operation(control, m) {
    if (!m.ready || this.pending || this.failure) return;
    const {a, modes, validVertical, v} = m;
    const {step, mode, fan} = control.dataset;
    const {entity, vertical_entity} = this.config;
    const service = (name, field, value, current, supported, feature = 0) => {
      if (supported && current !== value && (!feature || (a.supported_features & feature)) &&
          this.ha.services?.climate?.[name])
        return {domain:"climate", name, entity, field, value};
    };
    if (mode) return service("set_hvac_mode", "hvac_mode", mode, m.c.state,
      MODES.some(([id]) => id === mode) && modes.includes(mode));
    if (fan) return service("set_fan_mode", "fan_mode", fan, a.fan_mode,
      FANS.includes(fan) && options(a.fan_modes).includes(fan), 8);
    if (step) {
      const {temperature:t, min_temp:min, max_temp:max, target_temp_step:delta} = a;
      if (![t,min,max,delta].every(Number.isFinite) || delta <= 0 || min > t || max < t ||
          !["1","-1"].includes(step)) return;
      const next = Number((t + Number(step)*delta).toFixed(2));
      return service("set_temperature", "temperature", next, t, next >= min && next <= max, 1);
    }
    if (control.id === "preset") return service("set_preset_mode", "preset_mode",
      control.value, a.preset_mode, options(a.preset_modes).includes(control.value), 16);
    if (control.id === "vertical" && validVertical && control.value !== v.state &&
        options(v.attributes.options).includes(control.value) && this.ha.services?.select?.select_option)
      return {domain:"select", name:"select_option", entity:vertical_entity, field:"option", value:control.value};
  }

  async send(control) {
    const op = this.operation(control, this.model());
    if (!op || !this.isConnected) return this.render();
    this.pending = op;
    op.timer = setTimeout(() => this.fail(op), 8000);
    this.render();
    try {
      await this.ha.callService(op.domain, op.name, {entity_id:op.entity, [op.field]:op.value});
      if (this.pending !== op) return;
      op.sent = true;
      this.render();
    } catch { this.fail(op); }
  }

  fail(op) {
    if (this.pending !== op) return;
    clearTimeout(op.timer);
    this.pending = null;
    const state = this.ha?.states?.[op.entity];
    this.failure = {entity:op.entity, revision:state?.last_updated ?? state};
    this.render();
  }

  render() {
    if (!this.config) return;
    const m = this.model();
    const {a, c, v, mode, ready, online, validVertical} = m;
    this.lastOnline = online;
    const op = this.pending;
    if (op) {
      if (!ready || (op.domain === "select" && !validVertical)) return this.fail(op);
      const current = op.domain === "select" ? v.state : op.field === "hvac_mode" ? c.state : a[op.field];
      if (op.sent && current === op.value) {
        clearTimeout(op.timer);
        this.pending = null;
      }
    }
    if (ready && this.failure) {
      const fresh = this.ha.states[this.failure.entity];
      if ((fresh?.last_updated ?? fresh) !== this.failure.revision &&
          (this.failure.entity === this.config.entity || validVertical)) this.failure = null;
    }

    const root = this.shadowRoot;
    const fill = (selector, text) => root.querySelectorAll(selector).forEach(el => {
      if (el.textContent !== text) el.textContent = text;
    });
    const unit = this.ha?.config?.unit_system?.temperature || "°C";
    const format = n => ready && Number.isFinite(n) ? temperature.format(n) + " " + unit : "—";
    const warning = !online ? "Offline" : !ready ? "Niet beschikbaar" :
      this.failure ? "Niet bevestigd · wacht op status" : "";
    const status = warning || (this.pending ? "Wacht op bevestiging…" :
      [mode[1], FANS.includes(a.fan_mode) ? a.fan_mode : null].filter(Boolean).join(" · "));
    // Accent follows confirmed available HA state, never an optimistic tap or stale offline state.
    const displayMode = ready ? mode[0] : "unavailable";
    if (this.getAttribute("mode") !== displayMode) this.setAttribute("mode", displayMode);
    fill(".name", this.config.name || a.friendly_name || "Klimaat");
    fill(".status", status);
    fill(".target", format(a.temperature));
    fill(".current", format(a.current_temperature));
    fill(".preset span", ready && typeof a.preset_mode === "string" ? a.preset_mode : "—");
    fill(".hint", ready && !validVertical ? "Blaas-richting niet beschikbaar" : "");
    root.querySelectorAll(".status,.hint").forEach(el => el.classList.toggle("warn", !!warning));
    root.querySelectorAll("[data-step],[data-mode],[data-fan]").forEach(b => {
      const selected = !!ready && (b.dataset.mode === c.state ||
        (b.dataset.fan && b.dataset.fan === a.fan_mode));
      if (!b.dataset.step) b.setAttribute("aria-pressed", String(!!selected));
      b.disabled = !this.operation(b, m);
    });
    const menu = (id, values, current, supported) => {
      const s = root.getElementById(id);
      const choices = ready ? options(values) : [];
      const value = choices.includes(current) ? current : "";
      if (!value) choices.unshift("");
      if (s.length !== choices.length || choices.some((item,i) => item !== s.options[i].value))
        s.replaceChildren(...choices.map(item => new Option(item || "—", item)));
      s.value = value;
      s.disabled = !ready || !supported || !choices.some(item => item && item !== value)
        || !!this.pending || !!this.failure;
    };
    menu("preset", a.preset_modes, a.preset_mode,
      (a.supported_features & 16) && this.ha?.services?.climate?.set_preset_mode);
    menu("vertical", validVertical ? v.attributes.options : [], v?.state,
      this.ha?.services?.select?.select_option);
  }
}

if (!customElements.get("gecko-climate-card"))
  customElements.define("gecko-climate-card", GeckoClimateCard);
