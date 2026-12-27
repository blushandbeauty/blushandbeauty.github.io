const SB_URL = "https://nvaffpuwvpbtxfdkoxgu.supabase.co";
const SB_KEY = "sb_publishable_hzNk32ty90rUdq-EgfxW2Q_bhCGw0t5";

const rpc = (fn, body) => fetch(SB_URL + "/rest/v1/rpc/" + fn, {
  method: "POST",
  headers: { apikey: SB_KEY, "Content-Type": "application/json" },
  body: JSON.stringify(body || {})
}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });

let allRatings;
function starsFor(p) {
  const el = document.createElement("div");
  el.style.color = "var(--rose)";
  el.style.marginTop = "14px";
  allRatings = allRatings || rpc("get_ratings").catch(() => []);
  allRatings.then(list => {
    const r = list.find(x => x.code === p.code);
    if (!r) return;
    const n = Math.round(r.average);
    el.textContent = "★".repeat(n) + "☆".repeat(5 - n) + " " + r.average + " (" + r.total + ")";
  });
  return el;
}
