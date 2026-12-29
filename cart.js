const CART_KEY = "bb-cart";
const readCart = () => { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } };
let cart = readCart(), cartShop = null;
const pid = p => p.code || p.name + "|" + (p.img || "");
const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} badge(); };
const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

document.head.appendChild(make("style", "", `
.cartfab{position:fixed;right:16px;bottom:16px;z-index:30}
.cartadd{margin-top:.4rem}
.citem{display:flex;gap:.7rem;padding:.7rem 0;border-bottom:1px solid var(--line)}
.citem img{width:64px;height:64px;object-fit:cover;border-radius:8px}
.citem select,.citem input{margin:.2rem .4rem .2rem 0;padding:.3rem;max-width:8rem}`));

const fab = make("button", "btn cartfab");
fab.type = "button"; fab.onclick = openCart;
document.body.appendChild(fab);
function badge() { fab.textContent = "🛒 Cart (" + cart.length + ")"; }
badge();

function cartButton(p, shop) {
  cartShop = shop;
  const b = make("button", "btn ghost cartadd", "Add to cart");
  b.type = "button";
  b.onclick = () => {
    if (!cart.some(c => c.id === pid(p))) cart.push({ id: pid(p), size: "", unit: "", qty: 0 });
    saveCart();
    b.textContent = "Added ✓";
  };
  return b;
}

async function openCart() {
  if (!cartShop) return;
  const all = (await loadProducts()).products;
  const shop = cartShop, cur = shop.currency || "";
  const ovl = make("div", "ovl"), box = make("div", "obox");
  ovl.appendChild(box);
  const close = () => { ovl.remove(); document.body.style.overflow = ""; };
  ovl.onclick = e => { if (e.target === ovl) close(); };
  const x = make("button", "oclose", "×"); x.type = "button"; x.onclick = close;
  const rows = make("div"), sum = make("div", "osum"), err = make("p", "oerr");
  box.append(x, make("h2", "", "Your cart"), rows);

  const field = (label, input) => {
    const w = make("label", "of");
    w.append(make("span", "", label), input);
    box.appendChild(w);
    return input;
  };
  const name = field("Your name", make("input"));
  const phone = field("WhatsApp number", make("input"));
  phone.type = "tel"; phone.placeholder = "01XXXXXXXXX";
  const zone = field("District", make("select"));
  const fees = { in: Number(shop.deliveryInside ?? 120), out: Number(shop.deliveryOutside ?? 150) };
  zone.append(new Option("Choose district", ""),
    new Option("Inside Sylhet (" + cur + fees.in + ")", "in"),
    new Option("Outside Sylhet (" + cur + fees.out + ")", "out"));
  const addr = field("Delivery address", make("textarea"));
  const note = field("Note (optional)", make("input"));
  const send = make("button", "btn osend", "Continue to payment");
  send.type = "button";
  box.append(sum);
  if (shop.paymentNote) box.append(make("p", "opay", shop.paymentNote));
  box.append(err, send);

  const low = o => Number(o.salePrice) > 0 && Number(o.salePrice) < Number(o.price) ? Number(o.salePrice) : Number(o.price);
  let lines = [];

  function draw() {
    rows.innerHTML = ""; lines = [];
    cart = cart.filter(c => all.some(p => pid(p) === c.id && !p.soldOut));
    saveCart();
    if (!cart.length) rows.append(make("p", "", "Your cart is empty."));
    cart.forEach(c => {
      const p = all.find(q => pid(q) === c.id);
      const units = (p.units || []).filter(u => u && u.unit && Number(u.price) > 0);
      const sized = (p.sizePrices || []).filter(s => s && s.size && Number(s.price) > 0);
      const sizes = sized.length ? sized.map(s => s.size) : (p.sizes || []).filter(Boolean);
      const unit = units.find(u => u.unit === c.unit) || units[0];
      const sp = sized.find(s => s.size === c.size);
      const price = sp ? low(sp) : sized.length ? Math.min(...sized.map(low)) : low(unit || p);
      const min = Number(unit && unit.min) || 1, step = Number(unit && unit.step) || 1;
      if (!(c.qty >= min)) c.qty = min;

      const row = make("div", "citem"), info = make("div");
      if (p.img) { const im = make("img"); im.src = p.img; row.append(im); }
      info.append(make("strong", "", p.name), make("div", "", cur + price + (unit ? " per " + unit.unit : "")));
      const select = (values, value, first, set) => {
        const s = make("select");
        if (first) s.append(new Option(first, ""));
        values.forEach(v => s.append(new Option(v, v)));
        s.value = value;
        s.onchange = () => { set(s.value); draw(); };
        info.append(s);
      };
      if (sizes.length) select(sizes, c.size, "Choose size", v => c.size = v);
      if (units.length > 1 && !sized.length) select(units.map(u => u.unit), unit.unit, "", v => { c.unit = v; c.qty = 0; });
      const q = make("input"); q.type = "number"; q.min = min; q.step = step; q.value = c.qty;
      q.setAttribute("aria-label", "Quantity");
      q.onchange = () => { c.qty = Number(q.value); draw(); };
      const del = make("button", "", "Remove"); del.type = "button";
      del.onclick = () => { cart = cart.filter(o => o !== c); draw(); };
      info.append(q, del);
      row.append(info); rows.append(row);
      lines.push({ p, size: c.size, needSize: sizes.length > 0, qty: c.qty, unit: unit ? unit.unit : "", total: Math.round(price * c.qty * 100) / 100 });
    });
    saveCart(); total();
  }

  function total() {
    const sub = lines.reduce((s, l) => s + l.total, 0), fee = fees[zone.value];
    sum.textContent = fee === undefined
      ? "Total: " + cur + sub + " + delivery"
      : "Total: " + cur + (sub + fee) + " (delivery " + cur + fee + ")";
  }
  zone.onchange = total;

 send.onclick = () => {
    const ph = phone.value.replace(/[\s-]/g, "");
    let m = "";
    if (!lines.length) m = "Your cart is empty.";
    else if (lines.reduce((s, l) => s + l.total, 0) < 150) m = "Minimum order is TK 150 (without delivery charge). Please add more products.";
    else if (lines.some(l => l.needSize && !l.size)) m = "Please choose a size.";
    else if (!name.value.trim()) m = "Please write your name.";
    else if (!/^(\+?88)?01\d{9}$/.test(ph)) m = "Please write a valid WhatsApp number.";
    else if (!zone.value) m = "Please choose your district.";
    else if (!addr.value.trim()) m = "Please write your delivery address.";
    err.textContent = m;
    if (m) return;
    sessionStorage.setItem("bb-draft", JSON.stringify({
      items: lines.map(l => ({ name: l.p.name, code: l.p.code || "", size: l.size, qty: l.qty, unit: l.unit, total: l.total })),
      name: name.value.trim(), phone: ph, zone: zone.value, address: addr.value.trim(), note: note.value.trim(),
      sub: lines.reduce((s, l) => s + l.total, 0), fee: fees[zone.value]
    }));
    location.href = "order.html#pay";
  };

  document.body.appendChild(ovl);
  document.body.style.overflow = "hidden";
  draw();
}

const wt = document.getElementById("waTop");
if (wt) {
  const icon = d => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  const group = make("div"); group.style.cssText = "display:flex;gap:.4rem";
  const c = make("button", "btn sm"), o = make("a", "btn sm");
  wt.before(group); group.append(wt, c, o);
  wt.innerHTML = icon("M3 21l1.7-5A9 9 0 1 1 8 19.3zM9 9c0 3 3 6 6 6");
  c.innerHTML = icon("M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01");
  o.innerHTML = icon("M4 8l8-5 8 5v8l-8 5-8-5zM4 8l8 5 8-5M12 13v8");
  wt.setAttribute("aria-label", "WhatsApp help"); c.setAttribute("aria-label", "Cart"); o.setAttribute("aria-label", "My orders");
  c.type = "button"; c.onclick = openCart; o.href = "order.html#orders";
}
