/* Order popup. Used by index.html (through script.js) and by product.html.
   Products can have optional "units" (piece, dozen, gram, kg...) with their own price,
   and optional "sizePrices" (a different price for each size).
   Products without these work exactly as before (Price x quantity). */
function openOrder(p, shop) {
  const cur = shop.currency || "";
  const num = (v, d) => (v === undefined || v === null || v === "") ? d : Number(v);
  const feeIn = num(shop.deliveryInside, 120);
  const feeOut = num(shop.deliveryOutside, 150);
  const round = (n, d) => { const k = Math.pow(10, d); return Math.round(n * k) / k; };
  const fmt = n => String(round(n, 2));   // money
  const fq = n => String(round(n, 3));    // quantity
  const pos = (v, d) => { const n = num(v, d); return n > 0 ? n : d; };
  const priceOf = o => {
    const pr = num(o.price, 0), s = num(o.salePrice, 0);
    return s > 0 && s < pr ? s : pr;
  };
  const sizes = (p.sizes || []).filter(Boolean);

  // selling units (optional)
  const units = (p.units || [])
    .filter(u => u && u.unit && u.price !== undefined && u.price !== null && u.price !== "")
    .map(u => ({ name: u.unit, price: priceOf(u), min: pos(u.min, 1), step: pos(u.step, 1) }));
  const hasUnit = units.length > 0;
  const opts = hasUnit ? units : [{ name: "", price: priceOf(p), min: 1, step: 1 }];
  let cu = opts[0]; // current unit
  const plural = { piece: "pieces", set: "sets", pair: "pairs", meter: "meters", yard: "yards", inch: "inches" };
  const uname = n => cu.name ? (n === 1 ? cu.name : (plural[cu.name] || cu.name)) : "";
  const qtext = n => fq(n) + (cu.name ? " " + uname(n) : "");
  const MAX = 9999;
  // decimals are allowed only if the unit's minimum or step is a decimal (like kg with step 0.5)
  const decOK = () => !Number.isInteger(cu.min) || !Number.isInteger(cu.step);
  const clean = v => {
    v = decOK() ? round(v, 3) : Math.round(v);
    if (!(v >= cu.min)) v = cu.min;
    return v > MAX ? MAX : v;
  };

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const field = (label, input) => {
    const w = el("label", "of");
    w.append(el("span", "", label), input);
    return w;
  };

  let qty = cu.min, zone = "";
  const ovl = el("div", "ovl");
  const box = el("div", "obox");
  ovl.appendChild(box);
  const onKey = e => { if (e.key === "Escape") close(); };
  const close = () => {
    ovl.remove();
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onKey);
  };

  const x = el("button", "oclose", "×");
  x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = close;
  box.append(x, el("h2", "", "Your order"));

  // product row
  const row = el("div", "oprod");
  const pic = el("div", "opic");
  if (p.img) { const im = el("img"); im.src = p.img; im.alt = ""; pic.appendChild(im); }
  else pic.textContent = p.emoji || "🎀";
  const pt = el("div");
  const pl = el("div");
  pt.append(el("strong", "", p.name), pl);
  row.append(pic, pt);
  box.appendChild(row);

  // size (with its own price if "Sizes with different prices" is filled)
  let sizeSel = null;
  const sized = (p.sizePrices || []).filter(s => s && s.size && Number(s.price) > 0);
  const list = sized.length ? sized.map(s => s.size) : sizes;
  if (list.length) {
    sizeSel = el("select");
    sizeSel.append(new Option("Choose size", ""));
    list.forEach((name, i) => sizeSel.append(new Option(
      sized.length ? name + " (" + cur + fmt(priceOf(sized[i])) + ")" : name, name)));
    box.appendChild(field("Size", sizeSel));
  }
  if (sized.length) {
    opts.splice(1); // size prices use only one selling unit
    const lowest = Math.min(...sized.map(priceOf));
    cu.price = lowest;
    sizeSel.onchange = () => {
      const s = sized[sizeSel.selectedIndex - 1];
      cu.price = s ? priceOf(s) : lowest;
      update();
    };
  }

  // choose unit (only if this product has more than one selling unit)
  if (opts.length > 1) {
    const uw = el("div", "of");
    uw.appendChild(el("span", "", "Buy by"));
    const urow = el("div", "zones");
    opts.forEach((o, i) => {
      const l = el("label", "zone");
      const r = el("input"); r.type = "radio"; r.name = "buyunit"; r.checked = i === 0;
      r.onchange = () => { cu = o; setQty(o.min); };
      l.append(r, document.createTextNode(" " + o.name + " (" + cur + fmt(o.price) + ")"));
      urow.appendChild(l);
    });
    uw.appendChild(urow);
    box.appendChild(uw);
  }

  // quantity: - [ typed number ] + unit
  const qIn = el("input", "qin");
  qIn.type = "text"; qIn.inputMode = "decimal"; qIn.autocomplete = "off";
  qIn.setAttribute("aria-label", "Quantity");
  qIn.value = fq(qty);
  const qu = el("span", "qunit");
  qu.style.marginLeft = "8px";
  const minus = el("button", "", "−"), plus = el("button", "", "+");
  minus.type = "button"; plus.type = "button";
  minus.onclick = () => setQty(qty - cu.step);
  plus.onclick = () => setQty(qty + cu.step);
  qIn.addEventListener("input", () => {
    const v = parseFloat(qIn.value.replace(",", "."));
    qty = isFinite(v) && v > 0 ? Math.min(v, MAX) : 0;
    update();
  });
  qIn.addEventListener("change", () => setQty(parseFloat(qIn.value.replace(",", "."))));
  qIn.addEventListener("focus", () => qIn.select());
  const qrow = el("div", "qty");
  qrow.append(minus, qIn, plus, qu);
  const qw = el("div", "of");
  qw.append(el("span", "", "Quantity"), qrow);
  box.appendChild(qw);

  // name and mobile
  const nameIn = el("input"); nameIn.type = "text"; nameIn.autocomplete = "name";
  const phoneIn = el("input"); phoneIn.type = "tel"; phoneIn.inputMode = "numeric";
  phoneIn.placeholder = "01XXXXXXXXX"; phoneIn.autocomplete = "tel";
  box.append(field("Your name", nameIn), field("Mobile number", phoneIn));

  // district
  const zw = el("div", "of");
  zw.appendChild(el("span", "", "District"));
  const zrow = el("div", "zones");
  [["in", "Inside Sylhet"], ["out", "Outside Sylhet"]].forEach(([v, t]) => {
    const l = el("label", "zone");
    const r = el("input"); r.type = "radio"; r.name = "zone"; r.value = v;
    r.onchange = () => { zone = v; update(); };
    l.append(r, document.createTextNode(" " + t));
    zrow.appendChild(l);
  });
  zw.append(zrow, el("small", "", "Delivery charge: inside Sylhet " + cur + feeIn + ", outside Sylhet " + cur + feeOut));
  box.appendChild(zw);

  // address and note
  const addr = el("textarea"); addr.rows = 3; addr.placeholder = "Area, road, house no, landmark";
  const note = el("input"); note.type = "text"; note.placeholder = "Colour, gift wrap, or anything else";
  box.append(field("Delivery address", addr), field("Note (optional)", note));

  // total
  const sum = el("div", "osum");
  box.appendChild(sum);

  function setQty(v) {
    qty = clean(v);
    qIn.value = fq(qty);
    update();
  }

  function update() {
    qu.textContent = cu.name ? uname(qty) : "";
    pl.textContent = hasUnit ? cur + fmt(cu.price) + " per " + cu.name : cur + fmt(cu.price);
    const fee = zone === "in" ? feeIn : zone === "out" ? feeOut : null;
    const sub = round(cu.price * qty, 2);
    sum.innerHTML = "";
    const line = (a, b, strong) => {
      const d = el("div", strong ? "tot" : "");
      d.append(el("span", "", a), el("span", "", b));
      sum.appendChild(d);
    };
    line(cur + fmt(cu.price) + " × " + qtext(qty), cur + fmt(sub));
    line("Delivery", fee === null ? "Choose district" : cur + fee);
    line("Total", fee === null ? cur + fmt(sub) + " + delivery" : cur + fmt(sub + fee), true);
  }

  if (shop.paymentNote) box.appendChild(el("p", "opay", shop.paymentNote));

  const err = el("p", "oerr"); err.hidden = true;
  const send = el("button", "btn osend", "Send order on WhatsApp");
  send.type = "button";
  box.append(err, send);

  send.onclick = () => {
    const phone = phoneIn.value.replace(/[\s-]/g, "");
    let m = "";
    if (!(qty >= cu.min)) m = "The smallest order is " + qtext(cu.min) + ".";
    else if (sizeSel && !sizeSel.value) m = "Please choose a size.";
    else if (!nameIn.value.trim()) m = "Please write your name.";
    else if (!/^(\+?88)?01\d{9}$/.test(phone)) m = "Please write a valid mobile number, like 01712345678.";
    else if (!zone) m = "Please choose Inside Sylhet or Outside Sylhet.";
    else if (!addr.value.trim()) m = "Please write your delivery address.";
    if (m) { err.textContent = m; err.hidden = false; return; }

    const fee = zone === "in" ? feeIn : feeOut;
    const sub = round(cu.price * qty, 2);
    const link = new URL("product.html?p=" + encodeURIComponent(p.code || p.name), location.href).href;
    const L = ["Hi! I’d like to place an order.", "", "Product: " + p.name];
    if (sizeSel) L.push("Size: " + sizeSel.value);
    L.push(
      "Quantity: " + qtext(qty),
      "Price: " + cur + fmt(cu.price) + (cu.name ? " per " + cu.name : " each"),
      "Delivery: " + cur + fee + (zone === "in" ? " (Inside Sylhet)" : " (Outside Sylhet)"),
      "Total: " + cur + fmt(sub + fee),
      "",
      "Name: " + nameIn.value.trim(),
      "Mobile: " + phone,
      "Address: " + addr.value.trim()
    );
    if (note.value.trim()) L.push("Note: " + note.value.trim());
    L.push("", "Product link: " + link);
    const number = String(shop.whatsapp || "").replace(/\D/g, "");
    window.open("https://wa.me/" + number + "?text=" + encodeURIComponent(L.join("\n")), "_blank");
    close();
  };

  ovl.addEventListener("click", e => { if (e.target === ovl) close(); });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(ovl);
  document.body.style.overflow = "hidden";
  update();
}
const PRODUCT_FILES = [
  ["bangles", "Bangles"],
  ["hair-bands", "Hair bands"],
  ["hair-clips", "Hair Clips"],
  ["girls-overcoat", "Girls Overcoat"],
  ["kundon", "Kundon"],
  ["flowers-bouquet", "Flowers Bouquet"],
  ["other", ""]
];

function loadProducts() {
  return Promise.all(PRODUCT_FILES.map(([file, cat]) =>
    fetch("content/products/" + file + ".json")
      .then(r => { if (!r.ok) throw new Error(file); return r.json(); })
      .then(d => (d.products || []).map(p => Object.assign({}, p, { cat: p.cat || cat })))
  )).then(lists => ({ products: [].concat(...lists) }));
}
