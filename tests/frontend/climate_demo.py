"""Print a self-contained, network-disabled climate card demo and browser test."""
from pathlib import Path

root = Path(__file__).resolve().parents[2]
card = (root / "custom_components/ha_gecko_kiosk/frontend/gecko-climate-card.js").read_text()
fixture = (root / "tests/frontend/climate.browser.js").read_text()
print("""<!doctype html>
<html lang="nl"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy"
      content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GeckoView · Klimaatdemo</title>
<style>
  body { margin:0; min-height:100dvh; display:grid; place-items:center; background:#101923;
    color:#f2f3f5; font:16px system-ui }
  main { width:min(384px,96vw) }
  gecko-climate-card { height:184px }
  nav { display:flex; gap:8px; margin:24px 0 }
  button { padding:14px; border:none; color:inherit; background:#263d55; border-radius:12px;
    font:inherit; cursor:pointer }
  p,output { color:#bfc7d1; line-height:1.55 }
</style>
<main>
<h1>Klimaatdemo</h1>
<p>Offline simulatie met fictieve waarden. Tik op Airco om de bediening te openen.</p>
<div id="mount"></div>
<nav><button id="offline">Offline simuleren</button><button id="run">Tests starten</button></nav>
<output aria-live="polite"></output>
</main>
<script type="module">""")
print(card, fixture, sep="\n")
print("""
const config = {type:"custom:gecko-climate-card", name:"Airco",
  entity:"climate.demo", vertical_entity:"select.demo_vertical"};
const mount = document.getElementById("mount");
const offline = document.getElementById("offline");
const run = document.getElementById("run");
const log = document.querySelector("output");
function reset() {
  const f = mountClimate(config);
  mount.replaceChildren(f.card);
  offline.textContent = "Offline simuleren";
  offline.onclick = () => {
    f.host.connected = !f.host.connected;
    offline.textContent = f.host.connected ? "Offline simuleren" : "Mock herstellen";
    f.sync();
  };
  return f;
}
reset();
run.onclick = async () => {
  run.disabled = offline.disabled = true;
  log.textContent = "Tests lopen, inclusief een time-out van acht seconden…";
  const f = reset();
  try {
    const result = await exerciseClimate(f);
    log.textContent = result.checks + " controles geslaagd · " + result.calls + " mockopdrachten";
  } catch (error) {
    log.textContent = "Test mislukt · " + error.message;
  } finally {
    reset();
    run.disabled = offline.disabled = false;
  }
};
</script></html>""")
