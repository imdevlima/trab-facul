/* Adega Premium – Loja online (cliente). Partilha os dados do painel via localStorage. */
(() => {
const { KEY, brl, esc, uid, fdate, norm, bottle, loadDB, saveDB } = window.Adega;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let db = loadDB();
const S = () => db.settings;
const cart = ls('adega-loja-cart', {});                 // { productId: qty }
const me = Object.assign({ name: '', phone: '', mode: 'entrega', method: 'PIX', change: '', coupon: '', adult: false, address: { street: '', number: '', comp: '', district: '', ref: '' } }, ls('adega-loja-user', {}));
me.adult = false;
let myOrders = ls('adega-loja-orders', []);
let cat = 'Tudo', q = '', panel = null, lastOrder = null;
const saveMe = () => lset('adega-loja-user', me);
const saveCart = () => lset('adega-loja-cart', cart);

const COUPONS = { BEMVINDO10: { label: '10% de desconto', pct: 10 }, FRETEGRATIS: { label: 'Entrega grátis', free: true } };
/* Ícones de linha */
const svg = d => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;
const I = {
  glass: svg('<path d="M7 3h10l-.6 6.2a4.4 4.4 0 0 1-8.8 0Z"/><path d="M12 13.6V20M8.5 21h7"/>'),
  bike: svg('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l3-7h5l4 7M9 10L8 7H6M13.5 10l1.5-3h2"/>'),
  store: svg('<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M10 20v-5h4v5"/>'),
  pin: svg('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  card: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>'),
  cash: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
  pix: svg('<path d="M12 3l9 9-9 9-9-9Z"/><path d="M8.5 12l3.5-3.5 3.5 3.5-3.5 3.5Z"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4Z"/>'),
  box: svg('<path d="M3 7.5L12 3l9 4.5v9L12 21l-9-4.5Z"/><path d="M3 7.5l9 4.5 9-4.5M12 12v9"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
};
const price = p => p.promo || p.price;
const prod = id => db.products.find(p => p.id === id);
const cats = () => [...new Set(db.products.map(p => p.cat))];
const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
const sub = () => Object.entries(cart).reduce((s, [id, n]) => s + (prod(id) ? price(prod(id)) * n : 0), 0);
function calc() {
  const s = sub(), cp = COUPONS[me.coupon];
  const discount = cp?.pct ? s * cp.pct / 100 : 0;
  const fee = me.mode === 'retirada' || cp?.free || !s ? 0 : S().deliveryFee;
  return { sub: s, discount, fee, total: s - discount + fee };
}
function toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 2800); }
function clampCart() { Object.keys(cart).forEach(id => { const p = prod(id); if (!p || p.stock <= 0) delete cart[id]; else if (cart[id] > p.stock) cart[id] = p.stock; }); saveCart(); }

/* ---------- Cabeçalho ---------- */
function renderHead() {
  $('#logo-name').textContent = S().company || 'Adega Premium';
  document.title = `${S().company} – Peça online`;
  $('#cart-cnt').textContent = count(); $('#cart-total').textContent = brl(calc().sub);
  $('#mode-chip').innerHTML = me.mode === 'entrega' ? `${I.bike} Entrega · ${esc(S().eta)} <small style="opacity:.7">▾</small>` : `${I.store} Retirada na loja <small style="opacity:.7">▾</small>`;
  $('#closed-banner').hidden = S().open;
  $('#foot-info').innerHTML = `${I.pin} ${esc(S().address)} · ${I.chat} WhatsApp ${esc(S().whatsapp)}`;
  $('#orders-pip').hidden = !myOrders.some(id => { const o = db.orders.find(x => x.id === id); return o && !['entregue', 'cancelado'].includes(o.status); });
  const list = ['Tudo', ...(db.products.some(p => p.promo) ? ['Ofertas'] : []), ...cats()];
  if (!list.includes(cat)) cat = 'Tudo';
  $('#chips').innerHTML = list.map(c => `<button class="chip ${c === cat ? 'on' : ''}" data-act="cat" data-v="${esc(c)}">${esc(c)}</button>`).join('');
}

/* ---------- Vitrine ---------- */
function card(p) {
  const out = p.stock <= 0, n = cart[p.id] || 0;
  const off = p.promo ? Math.round((1 - p.promo / p.price) * 100) : 0;
  return `<article class="pc ${out ? 'out' : ''}" data-act="open" data-id="${p.id}">
    ${out ? '<span class="badge dark">Esgotado</span>' : off ? `<span class="badge">-${off}%</span>` : p.stock <= p.min ? `<span class="badge low">Últimas ${p.stock}</span>` : ''}
    <div class="pc-img">${bottle(p)}</div><h3>${esc(p.name)}</h3><small>${esc(p.origin)} · ${esc(p.vol)}</small>
    <div class="pc-foot"><div class="price">${p.promo ? `<s>${brl(p.price)}</s>` : ''}<b class="${p.promo ? 'promo' : ''}">${brl(price(p))}</b></div>
    ${out ? '' : n ? `<div class="step"><button data-act="dec" data-id="${p.id}" aria-label="Menos">−</button><b>${n}</b><button data-act="inc" data-id="${p.id}" aria-label="Mais">+</button></div>` : `<button class="add" data-act="inc" data-id="${p.id}" aria-label="Adicionar">${'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'}</button>`}</div></article>`;
}
const section = (title, list, note = '') => list.length ? `<section class="sec"><div class="sec-h"><h2>${title}</h2><span>${note || list.length + ' produto(s)'}</span></div><div class="grid">${list.map(card).join('')}</div></section>` : '';
function renderShop() {
  const term = norm(q);
  let html = '';
  if (term) {
    const r = db.products.filter(p => norm(`${p.name} ${p.origin} ${p.cat} ${p.desc || ''}`).includes(term));
    html = r.length ? section(`Resultados para “${esc(q)}”`, r) : `<div class="empty"><b>Nada encontrado</b>Tente outro nome, uva ou categoria.</div>`;
  } else {
    const promos = db.products.filter(p => p.promo);
    if (cat === 'Tudo') {
      html = `<div class="hero"><div><h1>Sua adega favorita, <em>gelada</em> na porta de casa.</h1><p>Vinhos, espumantes e destilados selecionados. Entrega em ${esc(S().eta)} ou retire na loja.</p>
        <div class="tags"><span class="tag coupon">Cupom BEMVINDO10 · 10% off</span><span class="tag">Entrega ${S().deliveryFee ? brl(S().deliveryFee) : 'grátis'}</span><span class="tag">Pedido mín. ${brl(S().minOrder)}</span></div></div>
        <div class="hero-art">${db.products.filter(p => p.stock > 0).slice(0, 3).map(bottle).join('')}</div></div>`;
      html += section('Ofertas', promos, 'Preços especiais por tempo limitado');
      html += cats().map(c => section(esc(c), db.products.filter(p => p.cat === c))).join('');
    } else if (cat === 'Ofertas') html = section('Ofertas', promos);
    else html = section(`${CAT_ICON[cat] || ''} ${esc(cat)}`, db.products.filter(p => p.cat === cat));
  }
  $('#shop').innerHTML = html || '<div class="empty"><b>Sem produtos disponíveis</b></div>';
}
function rerender() { clampCart(); renderHead(); renderShop(); if (panel === 'cart' || panel === 'orders') renderPanel(); else if (panel === 'checkout') updateCheckoutTotals(); }

/* ---------- Carrinho / Checkout / Pedidos ---------- */
const X = '<button class="x" data-act="closePanel" aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
function openPanel(p) { panel = p; renderPanel(); $('#drawer').classList.add('on'); $('#overlay').classList.add('on'); }
function closePanel() { panel = null; $('#drawer').classList.remove('on'); $('#overlay').classList.remove('on'); }
function renderPanel() {
  const d = $('#drawer'); const scroll = $('.db', d)?.scrollTop || 0;
  d.innerHTML = panel === 'cart' ? cartHTML() : panel === 'checkout' ? checkoutHTML() : ordersHTML();
  const b = $('.db', d); if (b) b.scrollTop = scroll;
}
function cartHTML() {
  const ids = Object.keys(cart), t = calc(), missing = S().minOrder - t.sub;
  if (!ids.length) return `<div class="dh"><h2>Seu carrinho</h2>${X}</div><div class="db"><div class="ec"><div>${I.glass}</div><b>Carrinho vazio</b><p style="margin-top:6px">Adicione bebidas para fazer o seu pedido.</p></div></div>
    <div class="df"><button class="btn wine full" data-act="closePanel">Ver produtos</button></div>`;
  return `<div class="dh"><h2>Seu carrinho</h2>${X}</div><div class="db">
    ${ids.map(id => { const p = prod(id); return `<div class="li"><div class="li-img">${bottle(p)}</div><div class="li-i"><b>${esc(p.name)}</b><small>${brl(price(p))} un.</small></div>
      <div class="step"><button data-act="dec" data-id="${id}">−</button><b>${cart[id]}</b><button data-act="inc" data-id="${id}">+</button></div><b style="min-width:70px;text-align:right">${brl(price(p) * cart[id])}</b></div>`; }).join('')}
    <div class="coupon-row"><input class="in" id="coupon" placeholder="Cupom de desconto" value="${esc(me.coupon)}" style="text-transform:uppercase"><button class="btn ghost" data-act="coupon">Aplicar</button></div>
    ${me.coupon ? `<div class="hint ok">✓ ${esc(COUPONS[me.coupon].label)} aplicado</div>` : '<div class="hint">Experimente BEMVINDO10 ou FRETEGRATIS</div>'}
    ${me.mode === 'entrega' && missing > 0 ? `<div class="hint" style="margin-top:14px">Faltam <b>${brl(missing)}</b> para o pedido mínimo de entrega.<div class="bar"><i style="width:${Math.min(100, t.sub / S().minOrder * 100)}%"></i></div></div>` : ''}
  </div><div class="df">${totalsHTML(t)}<button class="btn wine full" data-act="checkout" ${me.mode === 'entrega' && missing > 0 ? 'disabled' : ''}>Continuar</button></div>`;
}
function totalsHTML(t) {
  return `<div class="row"><span>Subtotal</span><span>${brl(t.sub)}</span></div>${t.discount ? `<div class="row"><span>Desconto</span><span>- ${brl(t.discount)}</span></div>` : ''}
    <div class="row"><span>Entrega</span><span>${me.mode === 'retirada' ? 'Retirada' : t.fee ? brl(t.fee) : 'Grátis'}</span></div><div class="row t"><span>Total</span><b id="ck-total">${brl(t.total)}</b></div>`;
}
function checkoutHTML() {
  const a = me.address, ent = me.mode === 'entrega', t = calc();
  const opt = (v, ico, title, sm) => `<button type="button" class="opt ${me.method === v ? 'on' : ''}" data-act="method" data-v="${v}">${ico}<span>${title}<small>${sm}</small></span></button>`;
  return `<div class="dh"><h2><button class="x" data-act="cart" aria-label="Voltar">←</button> Finalizar pedido</h2>${X}</div><div class="db">
    <div class="seg"><button data-act="setMode" data-v="entrega" class="${ent ? 'on' : ''}">${I.bike} Entrega</button><button data-act="setMode" data-v="retirada" class="${!ent ? 'on' : ''}">${I.store} Retirada</button></div>
    <h4 class="sh" style="margin-top:0">Seus dados</h4>
    <div class="f"><label>Nome</label><input class="in" data-f="name" value="${esc(me.name)}" placeholder="Como devemos te chamar?" autocomplete="name"></div>
    <div class="f"><label>Telefone / WhatsApp</label><input class="in" data-f="phone" value="${esc(me.phone)}" placeholder="(11) 90000-0000" inputmode="tel" autocomplete="tel"></div>
    ${ent ? `<h4 class="sh">Endereço de entrega</h4>
      <div class="two a"><div class="f"><label>Rua</label><input class="in" data-a="street" value="${esc(a.street)}" autocomplete="street-address"></div><div class="f"><label>Nº</label><input class="in" data-a="number" value="${esc(a.number)}"></div></div>
      <div class="two"><div class="f"><label>Bairro</label><input class="in" data-a="district" value="${esc(a.district)}"></div><div class="f"><label>Complemento</label><input class="in" data-a="comp" value="${esc(a.comp)}" placeholder="Apto, bloco..."></div></div>
      <div class="f"><label>Ponto de referência</label><input class="in" data-a="ref" value="${esc(a.ref)}"></div>` :
      `<div class="oc" style="background:var(--soft);border:0"><b>${I.pin} Retire em:</b><br>${esc(S().address)}<br><small style="color:var(--mute)">Tenha um documento com foto em mãos.</small></div>`}
    <h4 class="sh">Pagamento ${ent ? 'na entrega' : 'na retirada'}</h4>
    <div class="opts">${opt('PIX', I.pix, 'PIX', 'Chave enviada pelo WhatsApp')}${opt('Cartão', I.card, 'Cartão', 'Crédito ou débito na maquininha')}${opt('Dinheiro', I.cash, 'Dinheiro', 'Informe se precisa de troco')}</div>
    ${me.method === 'Dinheiro' ? `<div class="f"><label>Troco para quanto? (opcional)</label><input class="in" data-f="change" type="number" min="0" step="1" value="${esc(me.change)}" placeholder="Ex.: 100"></div>` : ''}
    <label class="chk"><input type="checkbox" id="adult" ${me.adult ? 'checked' : ''}> Declaro ter 18 anos ou mais e estou ciente de que será exigido documento com foto na ${ent ? 'entrega' : 'retirada'}.</label>
  </div><div class="df" id="ck-foot">${totalsHTML(t)}<button class="btn wine full" data-act="place" ${S().open ? '' : 'disabled'}>${S().open ? 'Fazer pedido' : 'Loja fechada'}</button></div>`;
}
function updateCheckoutTotals() { const f = $('#ck-foot'); if (f) { const btn = $('button', f).outerHTML; f.innerHTML = totalsHTML(calc()) + btn; } }
const STEPS = ['Recebido', 'Preparando', null, 'Concluído'];
function ordersHTML() {
  const list = myOrders.map(id => db.orders.find(o => o.id === id)).filter(Boolean).reverse();
  return `<div class="dh"><h2>Meus pedidos</h2>${X}</div><div class="db">${list.length ? list.map(o => {
    const idx = { novo: 0, preparo: 1, rota: 2, pronto: 2, entregue: 3 }[o.status], can = o.status === 'novo';
    const label = { novo: 'Aguardando confirmação', preparo: 'Em preparo', rota: 'Saiu para entrega', pronto: 'Pronto para retirada', entregue: o.mode === 'retirada' ? 'Retirado' : 'Entregue', cancelado: 'Cancelado' }[o.status];
    return `<div class="oc" ${lastOrder === o.id ? 'style="border-color:var(--wine);box-shadow:0 0 0 3px #7b2a3d1a"' : ''}><div class="oc-h"><b>Pedido #${o.num}</b><span class="pill ${o.status === 'cancelado' ? 'bad' : o.status === 'entregue' || idx === 2 ? 'ok' : ''}">${label}</span></div>
      <small style="color:var(--mute)">${fdate(o.date)} · ${o.mode === 'retirada' ? `${I.store} Retirada` : `${I.bike} Entrega`}</small>
      ${o.status !== 'cancelado' ? `<div class="steps">${STEPS.map((s, i) => `<div class="st ${i <= idx ? 'd' : ''}"><i></i>${s || (o.mode === 'retirada' ? 'Pronto' : 'A caminho')}</div>`).join('')}</div>${idx < 3 ? `<div class="hint">${I.clock} Previsão: ${esc(S().eta)}</div>` : ''}` : ''}
      <ul class="oc-items">${o.items.map(i => { const p = prod(i.id); return `<li>${p ? bottle(p) : ''}<span>${i.qty}× ${esc(i.name)}</span></li>`; }).join('')}</ul>
      <div class="row t" style="font-size:16px"><span>Total · ${esc(o.method)}</span><b>${brl(o.total)}</b></div>
      ${can ? `<button class="btn danger sm" style="margin-top:10px" data-act="cancelOrder" data-id="${o.id}">Cancelar pedido</button>` : ''}</div>`; }).join('') :
    '<div class="ec"><div>${I.box}</div><b>Nenhum pedido ainda</b><p style="margin-top:6px">Os seus pedidos aparecem aqui com o acompanhamento em tempo real.</p></div>'}</div>
    <div class="df"><a class="btn ghost full" href="https://wa.me/55${S().whatsapp.replace(/\D/g, '')}" target="_blank" rel="noopener">${I.chat} Falar com a adega</a></div>`;
}

/* ---------- Pedido ---------- */
function placeOrder() {
  db = loadDB(); clampCart();
  const t = calc(), ent = me.mode === 'entrega', a = me.address;
  const fail = m => (toast(m, true), false);
  if (!S().open) return fail('A adega está fechada no momento');
  if (!count()) return fail('O carrinho está vazio');
  if (ent && t.sub < S().minOrder) return fail(`Pedido mínimo: ${brl(S().minOrder)}`);
  if (!me.name.trim()) return fail('Informe o seu nome');
  if (me.phone.replace(/\D/g, '').length < 10) return fail('Informe um telefone válido com DDD');
  if (ent && (!a.street.trim() || !a.number.trim() || !a.district.trim())) return fail('Preencha rua, número e bairro');
  if (me.method === 'Dinheiro' && me.change && parseFloat(me.change) < t.total) return fail('O troco deve ser maior que o total do pedido');
  if (!me.adult) return fail('Confirme que tem 18 anos ou mais');
  const items = Object.entries(cart).map(([id, qty]) => { const p = prod(id); return { id, name: p.name, price: price(p), qty }; });
  for (const i of items) { if (prod(i.id).stock < i.qty) return fail(`Stock insuficiente: ${i.name}`); }
  items.forEach(i => { prod(i.id).stock -= i.qty; });
  const digits = me.phone.replace(/\D/g, '');
  let cust = db.customers.find(c => c.phone.replace(/\D/g, '') === digits);
  if (!cust) { cust = { id: uid(), name: me.name.trim(), phone: me.phone.trim(), email: '', doc: '', notes: 'Cliente da loja online' }; db.customers.push(cust); }
  const now = new Date().toISOString();
  const order = { id: uid(), num: S().nextOrder++, date: now, customer: { name: me.name.trim(), phone: me.phone.trim() }, customerId: cust.id, mode: me.mode,
    address: ent ? { ...a } : null, items, subtotal: t.sub, discount: t.discount, fee: t.fee, total: t.total, method: me.method, change: me.method === 'Dinheiro' && me.change ? parseFloat(me.change) : 0,
    coupon: me.coupon || '', status: 'novo', history: [{ s: 'novo', t: now }] };
  db.orders.push(order); saveDB(db);
  myOrders.push(order.id); lset('adega-loja-orders', myOrders); lastOrder = order.id;
  Object.keys(cart).forEach(k => delete cart[k]); saveCart(); me.coupon = ''; me.adult = false; saveMe();
  renderHead(); renderShop(); openPanel('orders'); toast(`Pedido #${order.num} enviado!`);
}

/* ---------- Detalhe do produto ---------- */
let pdQty = 1;
function openProduct(id) {
  const p = prod(id); if (!p) return; pdQty = Math.max(1, Math.min(cart[id] || 1, p.stock || 1));
  const off = p.promo ? Math.round((1 - p.promo / p.price) * 100) : 0;
  $('#dlg-body').innerHTML = `<div class="pd"><div class="pd-img">${off ? `<span class="badge">-${off}%</span>` : ''}${bottle(p)}</div>
    <div class="pd-b"><button class="x" data-act="closeDlg" aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <h2>${esc(p.name)}</h2><div class="meta"><span>${esc(p.cat)}</span><span>${I.pin} ${esc(p.origin)}</span><span>${esc(p.vol)}</span></div>
      <p>${esc(p.desc || 'Selecionado pela nossa equipa de sommeliers.')}</p>
      <div class="price" style="margin-top:4px">${p.promo ? `<s>${brl(p.price)}</s>` : ''}<b class="${p.promo ? 'promo' : ''}" style="font-size:28px">${brl(price(p))}</b></div>
      ${p.stock <= 0 ? '<div class="hint bad">Produto esgotado</div>' : p.stock <= p.min ? `<div class="hint bad">Restam apenas ${p.stock} unidades</div>` : ''}
      ${p.stock > 0 ? `<div class="pd-buy"><div class="qty"><button data-act="pdDec">−</button><b id="pd-q">${pdQty}</b><button data-act="pdInc" data-id="${id}">+</button></div><button class="btn wine" data-act="pdAdd" data-id="${id}" id="pd-add">Adicionar · ${brl(price(p) * pdQty)}</button></div>` : ''}</div></div>`;
  const d = $('#dlg'); if (!d.open) d.showModal();
}
function pdUpdate(id) { $('#pd-q').textContent = pdQty; $('#pd-add').textContent = `Adicionar · ${brl(price(prod(id)) * pdQty)}`; }

function modeDialog() {
  $('#dlg-body').innerHTML = `<div class="mode-dlg"><h2>Como você quer receber?</h2><p>Você pode mudar a qualquer momento.</p>
    <div class="opts"><button class="opt ${me.mode === 'entrega' ? 'on' : ''}" data-act="pickMode" data-v="entrega">${I.bike}<span>Entrega em casa<small>${esc(S().eta)} · taxa ${S().deliveryFee ? brl(S().deliveryFee) : 'grátis'} · mín. ${brl(S().minOrder)}</small></span></button>
    <button class="opt ${me.mode === 'retirada' ? 'on' : ''}" data-act="pickMode" data-v="retirada">${I.store}<span>Retirar na loja<small>${esc(S().address)}</small></span></button></div></div>`;
  const d = $('#dlg'); if (!d.open) d.showModal();
}

/* ---------- Eventos ---------- */
const add = (id, n) => {
  const p = prod(id); if (!p) return;
  if (!S().open && n > 0) return toast('A adega está fechada no momento', true);
  const v = (cart[id] || 0) + n;
  if (v > p.stock) return toast(`Só temos ${p.stock} un. de ${p.name}`, true);
  if (v <= 0) delete cart[id]; else cart[id] = v;
  saveCart(); rerender();
};
const A = {
  cat(d) { cat = d.v; q = ''; $('#q').value = ''; renderHead(); renderShop(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  open(d) { openProduct(d.id); },
  inc(d) { add(d.id, 1); }, dec(d) { add(d.id, -1); },
  cart() { openPanel('cart'); },
  orders() { lastOrder = null; openPanel('orders'); },
  closePanel, closeDlg() { $('#dlg').close(); },
  mode() { modeDialog(); },
  pickMode(d) { me.mode = d.v; saveMe(); $('#dlg').close(); rerender(); },
  setMode(d) { me.mode = d.v; saveMe(); renderHead(); renderPanel(); },
  method(d) { me.method = d.v; saveMe(); renderPanel(); },
  coupon() {
    const c = $('#coupon').value.trim().toUpperCase();
    if (!c) { me.coupon = ''; } else if (COUPONS[c]) { me.coupon = c; toast('Cupom aplicado!'); } else { return toast('Cupom inválido', true); }
    saveMe(); renderHead(); renderPanel();
  },
  checkout() { panel = 'checkout'; renderPanel(); },
  place() { placeOrder(); },
  cancelOrder(d) {
    if (!confirm('Cancelar este pedido?')) return;
    db = loadDB(); const o = db.orders.find(x => x.id === d.id);
    if (!o || o.status !== 'novo') { toast('Este pedido já está em preparo e não pode ser cancelado', true); return rerender(); }
    o.items.forEach(i => { const p = prod(i.id); if (p) p.stock += i.qty; });
    o.status = 'cancelado'; o.history.push({ s: 'cancelado', t: new Date().toISOString() }); saveDB(db); toast('Pedido cancelado'); rerender();
  },
  pdInc(d) { const p = prod(d.id); if (pdQty < p.stock) pdQty++; else toast(`Só temos ${p.stock} un.`, true); pdUpdate(d.id); },
  pdDec() { pdQty = Math.max(1, pdQty - 1); const id = $('#pd-add').dataset.id; pdUpdate(id); },
  pdAdd(d) { const p = prod(d.id); if (!S().open) return toast('A adega está fechada no momento', true); cart[d.id] = Math.min(p.stock, (cart[d.id] || 0) + pdQty); saveCart(); $('#dlg').close(); rerender(); toast(`${p.name} adicionado`); },
  ageYes() { try { localStorage.setItem('adega-18', '1'); } catch {} $('#gate').hidden = true; },
  ageNo() { $('#gate-no').hidden = false; },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el) { e.stopPropagation(); A[el.dataset.act]?.(el.dataset); return; }
  if (e.target.id === 'dlg') $('#dlg').close();
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'q') { q = el.value; renderShop(); return; }
  if (el.dataset.f) { me[el.dataset.f] = el.value; saveMe(); if (el.dataset.f === 'change') return; }
  if (el.dataset.a) { me.address[el.dataset.a] = el.value; saveMe(); }
});
document.addEventListener('change', e => { if (e.target.id === 'adult') me.adult = e.target.checked; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); if (e.key === 'Enter' && e.target.id === 'coupon') A.coupon(); });
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { db = loadDB(); rerender(); } });

/* ---------- Início ---------- */
$('#gate').hidden = !!ls('adega-18', false);
rerender();
})();
