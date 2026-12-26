// Standalone browser fixture. No network, HA SDK or imports.
// Call mountClimate(config) on a blank document after loading the card module.
function mountClimate(config) {
  const calls = [];
  const services = { climate:{}, select:{} };
  const registry = new Map();
  const {entity, vertical_entity:vertical} = config;
  const climate = {
    state:"off", attributes:{
      hvac_modes:["heat","cool","dry","fan_only","off","auto","heat_cool"],
      current_temperature:20, temperature:21, target_temp_step:0.5, min_temp:16, max_temp:30,
      fan_mode:"Automatic", fan_modes:["Automatic","1","2","3","4","5","Silent"],
      preset_mode:"Quiet", preset_modes:["Quiet","Eco","Boost"],
      swing_modes:["off","horizontal"], supported_features:57,
    }
  };
  const direction = {state:"Midden",attributes:{options:["Hoog","Midden","Laag","Automatisch"]}};
  const states = {[entity]:climate, [vertical]:direction};
  const card = document.createElement(config.type.replace(/^custom:/,""));
  card.setConfig(config);
  const root = card.shadowRoot;
  const $ = selector => root.querySelector(selector);
  const host = {
    connected:true, services, states, connection:{connected:true}, config:{unit_system:{temperature:"°C"}},
    async callService(domain, name, data) {
      const key = domain + "." + name;
      calls.push({key,data});
      if (!registry.has(key)) throw Error("No mock service");
      return registry.get(key)(data);
    }
  };
  const sync = () => {
    card.hass = {...host, services:{...host.services}, states:{...states}};
  };
  const register = (domain, name, field, id) => {
    services[domain][name] = {};
    registry.set(domain+"."+name, data => {
      if (data.entity_id !== id || !Object.hasOwn(data,field) || Object.keys(data).length !== 2)
        throw Error("Wrong target or field");
      const next = structuredClone(states[id]);
      if (field === "option" || field === "hvac_mode") next.state = data[field];
      else next.attributes[field] = data[field];
      states[id] = next;
      sync();
    });
  };
  for (const field of ["temperature","hvac_mode","fan_mode","preset_mode"])
    register("climate", "set_"+field, field, entity);
  register("select","select_option","option",vertical);
  sync();
  document.body.append(card);
  return {host,card,root,$,sync,registry,calls,entity,vertical,states};
}

async function exerciseClimate(f) {
  const {host,card,root,$,sync,registry,calls,entity,vertical,states} = f;
  let checks = 0;
  const check = (v,msg) => { if (!v) throw Error(msg); checks++; };
  const change = (s,value) => {
    $(s).value = value;
    $(s).dispatchEvent(new Event("change"));
  };
  const flush = () => new Promise(resolve => setTimeout(resolve,0));
  const inc = 'dialog [data-step="1"]';
  const down = '.tile [data-step="-1"]';
  const assertCall = async (target,key,field,value) => {
    const n = calls.length;
    target();
    await flush();
    check(calls.length === n+1 && calls[n].key === key && calls[n].data[field] === value &&
      calls[n].data.entity_id === (field === "option" ? vertical : entity), "call "+key+" "+value);
    check(!card.pending && !card.failure, "confirmation "+key);
  };
  const palette = {heat:"#ffbd88",cool:"#9bcaff",dry:"#86e2d4",fan_only:"#86e3aa",off:"#c4cbd3",unavailable:"#c4cbd3"};
  const checkPalette = mode => check(card.getAttribute("mode") === mode &&
    getComputedStyle(card).getPropertyValue("--accent").trim() === palette[mode] &&
    (mode === "unavailable" || $('[data-mode="'+mode+'"]').getAttribute("aria-pressed") === "true"), "accent "+mode);
  const inactive = () => root.querySelectorAll("select:enabled,[data-step]:enabled,[data-mode]:enabled,[data-fan]:enabled").length === 0;
  check(!root.querySelector("dialog").open,"starts closed");
  $(".title").click();
  check($("dialog").open && $(".current").textContent === "20 °C" && $(".target").textContent === "21 °C","open");
  check(Array.from(root.querySelectorAll("[data-mode]"),b=>b.dataset.mode).join() === "heat,cool,dry,fan_only,off","modes");
  check(Array.from(root.querySelectorAll("[data-fan]"),b=>b.dataset.fan).join() === "Automatic,1,2,3,4,5","fans");
  checkPalette("off");
  for (const id of ["heat","cool","dry","fan_only","off"]) {
    await assertCall(() => $('[data-mode="'+id+'"]').click(),"climate.set_hvac_mode","hvac_mode",id);
    checkPalette(id);
  }
  for (const value of ["1","2","3","4","5","Automatic"])
    await assertCall(() => $('[data-fan="'+value+'"]').click(),"climate.set_fan_mode","fan_mode",value);
  await assertCall(() => $(inc).click(),"climate.set_temperature","temperature",21.5);
  check($(".target").textContent === "21,5 °C","fraction");
  await assertCall(() => change("#preset","Eco"),"climate.set_preset_mode","preset_mode","Eco");
  await assertCall(() => change("#vertical","Laag"),"select.select_option","option","Laag");
  $(".close").click();
  await assertCall(() => $(down).click(),"climate.set_temperature","temperature",21);
  $(".preset").click();
  check($("dialog").open,"second entry");
  const a = states[entity].attributes;
  const oldY=$(inc).getBoundingClientRect().y;
  card.hass={...card.ha,states:{...card.ha.states,other:{state:"1"}}};
  check($(inc).getBoundingClientRect().y===oldY && $("dialog").open,"unrelated update");
  const oldConnection=host.connection;
  oldConnection.connected=false;
  card.hass={...card.ha}; check(inactive(),"shared socket state");
  oldConnection.connected=true; sync();
  const original=states[entity]; delete states[entity]; sync();
  check(inactive(),"missing entity");
  states[entity]=original; sync();
  const saved=states[vertical]; delete states[vertical]; sync();
  check($("#vertical").disabled && !$(inc).disabled,"missing select");
  states[vertical]=saved; sync();
  a.preset_modes = ["Eco","<b>test</b>"]; sync();
  check($("#preset").options[1].textContent === "<b>test</b>" && !$("#preset b"),"safe text");
  const baseline = calls.length;
  a.temperature = 30; sync(); $(inc).click(); check($(inc).disabled,"max");
  a.temperature = 16; sync(); $(down).click(); check($(down).disabled,"min");
  a.temperature = null; sync(); check($(inc).disabled && $(".target").textContent === "—","no zero");
  a.temperature = 21; a.target_temp_step = null; sync(); check($(inc).disabled,"step missing");
  a.target_temp_step = 0.5; a.supported_features = 0; sync();
  check($(inc).disabled && $("#preset").disabled && $("[data-fan='3']").disabled,"capabilities");
  a.supported_features = 57; a.fan_modes = ["Automatic"]; a.hvac_modes = ["off","heat"]; sync();
  check($("[data-mode='cool']").disabled && $("[data-fan='5']").disabled,"advertised subset");
  states[vertical].state="unavailable"; sync(); change("#vertical","Hoog");
  check($("#vertical").disabled && !$(inc).disabled,"separate unavailable");
  states[vertical].state="Laag";
  host.connected=false; sync(); $(inc).click(); check(inactive() && $(".current").textContent==="—","offline");
  checkPalette("unavailable");
  host.connected=true; host.connection.connected=false; sync(); check(inactive(),"socket down");
  host.connection.connected=true;
  for (const state of ["unavailable","unknown","auto","heat_cool"]) {
    states[entity].state=state; sync(); $(inc).click(); check(inactive(),"invalid "+state);
  }
  states[entity].state="off"; delete host.services.climate.set_temperature; sync();
  check($(inc).disabled && calls.length === baseline,"no writes");
  host.services.climate.set_temperature={}; sync();
  const key="climate.set_temperature", normal=registry.get(key);
  registry.set(key,()=>{});
  $(inc).click(); await flush(); $(inc).click();
  check(inactive() && calls.length === baseline+1 && $(".target").textContent==="21 °C","pending lock");
  states[entity].attributes.current_temperature=19; sync(); check(inactive(),"unrelated status");
  normal({entity_id:entity,temperature:21.5}); check(!inactive(),"confirmed");
  states[entity].last_updated="2026-01-01T10:00:00Z";
  registry.set(key,async()=>{throw Error("rejected")});
  $(inc).click(); await flush();
  check(inactive() && $(".status").textContent.includes("Niet bevestigd"),"failure closed");
  sync(); check(inactive(),"unrelated HA tick");
  states[entity]=structuredClone(states[entity]); sync(); check(inactive(),"old revision");
  states[entity].last_updated="2026-01-01T10:00:01Z"; sync(); check(!inactive(),"fresh state");
  registry.set(key,()=>new Promise(()=>{})); $(inc).click();
  host.connected=false; sync(); host.connected=true; sync(); check(inactive(),"stale reconnect");
  states[entity].last_updated="2026-01-01T10:00:02Z"; sync(); check(!inactive(),"fresh reconnect");
  $(inc).click(); await new Promise(resolve=>setTimeout(resolve,8100));
  check(inactive() && card.failure && !card.pending,"timeout");
  card.remove(); check(!$("dialog").open,"unmount");
  return {checks, calls:calls.length};
}
