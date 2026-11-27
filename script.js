/* Adega Premium – ERP/PDV (frontend only, dados guardados no localStorage) */
(() => {
const { KEY, brl, esc, uid, fdate, initials, norm, bottle, seed, nfeKey, loadDB, saveDB } = window.Adega;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const IC = {
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.5 11h10L20 7H6.5"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  ban: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/></svg>',
};

let db = loadDB();
const save = () => saveDB(db);
save();
const S = () => db.settings;

/* ---------- UI helpers ---------- */
function toast(msg, err) {
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), 2800);
}
let modalSubmit = null;
function openModal(title, body, { ok = 'Salvar', onSubmit, hideCancel, okClass = 'btn-wine' } = {}) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = body;
  $('#modal-foot').innerHTML = (hideCancel ? '' : '<button type="button" class="btn btn-ghost" data-act="closeModal">Cancelar</button>') +
    (onSubmit !== undefined || ok ? `<button type="submit" class="btn ${okClass}">${ok}</button>` : '');
  modalSubmit = onSubmit || null;
  const m = $('#modal'); if (!m.open) m.showModal();
  setTimeout(() => $('#modal-body input:not([type=hidden]), #modal-body select')?.focus(), 30);
}
const closeModal = () => { const m = $('#modal'); if (m.open) m.close(); };
function confirmBox(msg, onYes, label = 'Confirmar') {
  openModal('Confirmação', `<p>${msg}</p>`, { ok: label, okClass: 'btn-danger', onSubmit: () => { onYes(); } });
}
$('#modal-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!modalSubmit) return closeModal();
  const data = Object.fromEntries(new FormData(e.target));
  if (modalSubmit(data) !== false) closeModal();
});
const field = (label, name, val = '', attrs = '') => `<div class="field"><label class="lbl">${label}</label><input class="input" name="${name}" value="${esc(val)}" ${attrs}></div>`;

const lowStock = () => db.products.filter(p => p.stock <= p.min);
const cats = () => [...new Set(db.products.map(p => p.cat))];
const activeSales = () => db.sales.filter(s => s.status === 'autorizada');

/* ---------- Carrinho ---------- */
const cart = { items: [], customer: '', method: 'PIX', discount: 0, received: '' };
const cartSubtotal = () => cart.items.reduce((s, i) => s + i.price * i.qty, 0);
const cartTotal = () => Math.max(0, cartSubtotal() * (1 - Math.min(100, Math.max(0, cart.discount)) / 100));
const cartCount = () => cart.items.reduce((s, i) => s + i.qty, 0);
function resetCart() { Object.assign(cart, { items: [], customer: '', method: 'PIX', discount: 0, received: '' }); }
function addToCart(id) {
  const p = db.products.find(x => x.id === id); if (!p) return;
  const it = cart.items.find(i => i.id === id);
  const q = it ? it.qty : 0;
  if (q + 1 > p.stock) return toast(p.stock ? `Só existem ${p.stock} un. de "${p.name}" em stock` : `"${p.name}" está esgotado`, true);
  if (it) it.qty++; else cart.items.push({ id, name: p.name, price: p.promo || p.price, qty: 1, meta: `${p.origin} · ${p.vol}` });
  renderCart();
}

/* ---------- Views ---------- */
const views = {
  pdv: { title: 'Frente de Caixa (PDV)', sub: 'Registo rápido de vendas e faturação.', render: viewPdv },
  dashboard: { title: 'Dashboard', sub: 'Visão geral do desempenho da adega.', render: viewDash },
  pedidos: { title: 'Pedidos Delivery', sub: 'Pedidos recebidos pela loja online.', render: viewOrders },
  inventario: { title: 'Inventário', sub: 'Gestão de produtos e níveis de stock.', render: viewInv },
  clientes: { title: 'Clientes CRM', sub: 'Relacionamento e histórico de compras.', render: viewCrm },
  fiscal: { title: 'Fiscal & NFe', sub: 'Notas emitidas, cancelamentos e exportação.', render: viewFiscal },
  config: { title: 'Configurações', sub: 'Dados da empresa, utilizador e cópia de segurança.', render: viewConfig },
};
let route = 'pdv', pdvCat = 'Todos os Itens', pdvQuery = '';

function go() {
  route = location.hash.slice(1); if (!views[route]) route = 'pdv';
  $$('.nav-item').forEach(a => a.classList.toggle('active', a.dataset.route === route));
  $('#topbar-title').textContent = views[route].title;
  $('#topbar-sub').textContent = views[route].sub;
  closePanels();
  views[route].render();
  $('#view').scrollTop = 0;
  updateBell();
}
const refresh = () => { views[route].render(); updateBell(); };

/* PDV */
function viewPdv() {
  $('#view').innerHTML = `
  <div class="pdv">
    <section class="card catalog">
      <div class="catalog-top">
        <div class="tabs" id="tabs"></div>
        <div class="search">${IC.search}<input class="input" id="pdv-search" placeholder="Pesquisar produto, origem..." value="${esc(pdvQuery)}"></div>
      </div>
      <div class="grid" id="grid"></div>
    </section>
    <aside class="card cart" id="cart">
      <div class="cart-head">
        <div class="cart-head-row"><h3>Carrinho Atual</h3>
          <div style="display:flex;gap:6px"><button class="mini" data-act="clearCart" title="Limpar carrinho">${IC.trash}</button><button class="mini fab-close" data-act="toggleCart" title="Fechar" style="display:none">✕</button></div></div>
        <select class="select" id="cart-customer"></select>
      </div>
      <div class="cart-items" id="cart-items"></div>
      <div class="cart-foot">
        <div class="two"><div><label class="lbl">Método de pagamento</label>
          <select class="select" id="cart-method">${['PIX', 'Cartão de Crédito', 'Cartão de Débito', 'Dinheiro'].map(m => `<option>${m}</option>`).join('')}</select></div>
          <div><label class="lbl">Desconto (%)</label><input class="input" id="cart-discount" type="number" min="0" max="100" step="1" placeholder="0"></div></div>
        <div id="cash-box" hidden><label class="lbl">Valor recebido</label><input class="input" id="cart-received" type="number" min="0" step="0.01" placeholder="0,00"></div>
        <div id="cart-totals"></div>
        <button class="btn btn-wine" id="finish" data-act="finishSale" style="height:48px">${IC.doc} Concluir Venda</button>
      </div>
    </aside>
  </div>
  <button class="fab" data-act="toggleCart">${IC.cart}<span id="fab-total">Carrinho</span><span class="cnt" id="fab-cnt">0</span></button>`;
  $('#cart-customer').innerHTML = '<option value="">Consumidor Final (Balcão)</option>' + db.customers.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('#cart-customer').value = cart.customer; $('#cart-method').value = cart.method;
  $('#cart-discount').value = cart.discount || '';
  $('#cart-received').value = cart.received;
  $('#cart-customer').onchange = e => cart.customer = e.target.value;
  $('#cart-method').onchange = e => { cart.method = e.target.value; renderCart(); };
  $('#cart-discount').oninput = e => { cart.discount = parseFloat(e.target.value) || 0; renderCart(true); };
  $('#cart-received').oninput = e => { cart.received = e.target.value; renderCart(true); };
  $('#pdv-search').oninput = e => { pdvQuery = e.target.value; renderGrid(); };
  renderTabs(); renderGrid(); renderCart();
}
function renderTabs() {
  const list = ['Todos os Itens', ...cats()];
  if (!list.includes(pdvCat)) pdvCat = 'Todos os Itens';
  $('#tabs').innerHTML = list.map(c => `<button class="tab ${c === pdvCat ? 'on' : ''}" data-act="cat" data-v="${esc(c)}">${esc(c)}</button>`).join('');
}
function renderGrid() {
  const q = norm(pdvQuery);
  const list = db.products.filter(p => (pdvCat === 'Todos os Itens' || p.cat === pdvCat) && (!q || norm(`${p.name} ${p.origin} ${p.cat}`).includes(q)));
  $('#grid').innerHTML = list.length ? list.map(p => `
    <button class="prod ${p.stock <= 0 ? 'out' : ''}" data-act="add" data-id="${p.id}">
      ${p.stock <= 0 ? '<span class="stock-tag out">Esgotado</span>' : p.stock <= p.min ? `<span class="stock-tag">Restam ${p.stock}</span>` : ''}
      <div class="prod-img">${bottle(p)}</div>
      <div class="prod-name">${esc(p.name)}</div>
      <div class="prod-meta">${esc(p.origin)} · ${esc(p.vol)}</div>
      <div class="prod-foot"><span class="price">${brl(p.promo || p.price)}${p.promo ? ` <s class="muted" style="font-size:11px;font-weight:400">${brl(p.price)}</s>` : ''}</span><span class="add">${IC.plus}</span></div>
    </button>`).join('') : '<div class="empty">Nenhum produto encontrado.</div>';
}
function renderCart(totalsOnly) {
  const sub = cartSubtotal(), tot = cartTotal(), disc = sub - tot;
  const cash = cart.method === 'Dinheiro';
  $('#cash-box').hidden = !cash;
  const rec = parseFloat(cart.received) || 0;
  $('#cart-totals').innerHTML = `
    <div class="row"><span>Subtotal</span><span>${brl(sub)}</span></div>
    ${disc > 0 ? `<div class="row"><span>Desconto</span><span>- ${brl(disc)}</span></div>` : ''}
    ${cash && rec > 0 ? `<div class="row"><span>Troco</span><span>${rec >= tot ? brl(rec - tot) : 'valor insuficiente'}</span></div>` : ''}
    <div class="row total"><span>Total a Pagar</span><span class="big">${brl(tot)}</span></div>`;
  $('#finish').disabled = !cart.items.length;
  $('#fab-cnt').textContent = cartCount();
  $('#fab-total').textContent = cart.items.length ? brl(tot) : 'Carrinho';
  if (totalsOnly === true) return;
  $('#cart-items').innerHTML = cart.items.length ? cart.items.map(i => `
    <div class="line"><div class="line-info"><div class="line-name">${esc(i.name)}</div><div class="line-sub">${brl(i.price)} · ${esc(i.meta || '')}</div></div>
      <div class="qty"><button data-act="dec" data-id="${i.id}" aria-label="Menos">−</button><span>${i.qty}</span><button data-act="inc" data-id="${i.id}" aria-label="Mais">+</button></div>
      <div class="line-total">${brl(i.price * i.qty)}</div></div>`).join('') :
    `<div class="cart-empty"><div class="circ">${IC.cart}</div><b>Carrinho Vazio</b>Selecione produtos na vitrine ao lado.</div>`;
}
function finishSale() {
  if (!cart.items.length) return;
  for (const i of cart.items) { const p = db.products.find(x => x.id === i.id); if (!p || p.stock < i.qty) return toast(`Stock insuficiente: ${i.name}`, true); }
  const tot = cartTotal();
  if (cart.method === 'Dinheiro' && cart.received !== '' && parseFloat(cart.received) < tot) return toast('Valor recebido é inferior ao total', true);
  const cust = db.customers.find(c => c.id === cart.customer);
  const sub = cartSubtotal();
  const sale = { id: uid(), num: S().nextNfe++, date: new Date().toISOString(), customerId: cust?.id || '', customerName: cust?.name || 'Consumidor Final',
    items: cart.items.map(({ id, name, price, qty }) => ({ id, name, price, qty })), subtotal: sub, discount: sub - tot, total: tot, method: cart.method, status: 'autorizada', key: nfeKey() };
  cart.items.forEach(i => { db.products.find(x => x.id === i.id).stock -= i.qty; });
  db.sales.unshift(sale); save();
  resetCart(); closePanels(); renderTabs(); renderGrid(); renderCart(); updateBell(); $('#cart-customer').value = ''; $('#cart-method').value = 'PIX'; $('#cart-discount').value = ''; $('#cart-received').value = '';
  toast(`Venda concluída · NFe nº ${sale.num}`);
  openModal(`NFe nº ${sale.num}`, receiptHTML(sale), { ok: 'Imprimir', onSubmit: () => { printReceipt(); return false; } });
}
function receiptHTML(s) {
  return `<div class="receipt"><div style="text-align:center"><b>${esc(S().company)}</b><br>CNPJ ${esc(S().cnpj)}<br>NFe nº ${s.num} · ${fdate(s.date)}${s.status === 'cancelada' ? '<br><b>*** CANCELADA ***</b>' : ''}</div><hr>
  Cliente: ${esc(s.customerName)}<hr>
  ${s.items.map(i => `<div class="r"><span>${i.qty}× ${esc(i.name)}</span><span>${brl(i.price * i.qty)}</span></div>`).join('')}<hr>
  <div class="r"><span>Subtotal</span><span>${brl(s.subtotal)}</span></div>
  ${s.discount > 0 ? `<div class="r"><span>Desconto</span><span>- ${brl(s.discount)}</span></div>` : ''}
  ${s.fee > 0 ? `<div class="r"><span>Taxa de entrega</span><span>${brl(s.fee)}</span></div>` : ''}
  <div class="r"><b>TOTAL</b><b>${brl(s.total)}</b></div>
  <div class="r"><span>Pagamento</span><span>${esc(s.method)}</span></div>
  <div class="r"><span>Impostos aprox. (${S().tax}%)</span><span>${brl(s.total * S().tax / 100)}</span></div><hr>
  <div style="word-break:break-all;font-size:10px">Chave: ${s.key}</div></div>`;
}
function printReceipt() {
  const w = window.open('', '_blank', 'width=420,height=640'); if (!w) return toast('Permita pop-ups para imprimir', true);
  w.document.write(`<html><head><title>NFe</title><style>body{font-family:monospace;padding:16px}.r{display:flex;justify-content:space-between;gap:10px}hr{border:0;border-top:1px dashed #999}</style></head><body>${$('.receipt').outerHTML}</body></html>`);
  w.document.close(); w.focus(); w.print();
}

/* Dashboard */
function viewDash() {
  const act = activeSales(), today = new Date().toDateString();
  const td = act.filter(s => new Date(s.date).toDateString() === today);
  const rev = td.reduce((s, x) => s + x.total, 0);
  const all = act.reduce((s, x) => s + x.total, 0);
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const v = act.filter(s => new Date(s.date).toDateString() === d.toDateString()).reduce((a, s) => a + s.total, 0); return { l: d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''), v }; });
  const max = Math.max(...days.map(d => d.v), 1);
  const top = {}; act.forEach(s => s.items.forEach(i => { top[i.name] = (top[i.name] || 0) + i.qty; }));
  const ranking = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5), rmax = ranking[0]?.[1] || 1;
  const value = db.products.reduce((s, p) => s + p.price * p.stock, 0);
  $('#view').innerHTML = `
  <div class="kpis">
    <div class="card kpi"><div class="k">Faturação de hoje</div><div class="v">${brl(rev)}</div><div class="s">${td.length} venda(s) hoje</div></div>
    <div class="card kpi"><div class="k">Ticket médio</div><div class="v">${brl(act.length ? all / act.length : 0)}</div><div class="s">${act.length} vendas no total</div></div>
    <div class="card kpi"><div class="k">Valor em stock</div><div class="v">${brl(value)}</div><div class="s">${db.products.reduce((s, p) => s + p.stock, 0)} unidades</div></div>
    <a href="#inventario" class="card kpi" style="text-decoration:none;color:inherit"><div class="k">Stock baixo</div><div class="v" style="color:${lowStock().length ? 'var(--bad)' : 'var(--ok)'}">${lowStock().length}</div><div class="s">produto(s) a repor</div></a>
  </div>
  <div class="dash">
    <div class="card card-pad"><h3>Vendas — últimos 7 dias</h3><div class="chart">${days.map(d => `<div class="bar-col" title="${brl(d.v)}"><span class="bar-val">${d.v ? brl(d.v) : ''}</span><div class="bar" style="height:${(d.v / max) * 78}%"></div><span class="bar-day">${esc(d.l)}</span></div>`).join('')}</div></div>
    <div class="card card-pad"><h3>Mais vendidos</h3><div class="rank">${ranking.map(([n, q], i) => `<div class="rank-i"><span class="rank-n">${i + 1}</span><div class="grow"><b>${esc(n)}</b><div class="meter"><i style="width:${q / rmax * 100}%"></i></div></div><span class="muted">${q} un.</span></div>`).join('') || '<p class="muted">Sem vendas ainda.</p>'}</div></div>
  </div>
  <div class="card table-wrap"><div class="card-pad" style="padding-bottom:6px"><h3 style="margin:0">Últimas vendas</h3></div>
    ${salesTable(db.sales.slice(0, 6), false)}</div>`;
}

/* Inventário */
let invQ = '', invCat = '';
function viewInv() {
  $('#view').innerHTML = `<div class="page-head">
    <div class="search">${IC.search}<input class="input" id="inv-q" placeholder="Pesquisar produto..." value="${esc(invQ)}"></div>
    <select class="select" id="inv-cat" style="width:auto"><option value="">Todas as categorias</option>${cats().map(c => `<option ${c === invCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <span class="grow"></span><button class="btn btn-wine" data-act="editProd" data-id="">${IC.plus} Novo Produto</button></div>
    <div class="card table-wrap" id="inv-table"></div>`;
  $('#inv-q').oninput = e => { invQ = e.target.value; invTable(); };
  $('#inv-cat').onchange = e => { invCat = e.target.value; invTable(); };
  invTable();
}
function invTable() {
  const q = norm(invQ);
  const list = db.products.filter(p => (!invCat || p.cat === invCat) && (!q || norm(`${p.name} ${p.origin}`).includes(q)));
  $('#inv-table').innerHTML = list.length ? `<table class="rt"><thead><tr><th>Produto</th><th>Categoria</th><th class="num">Preço</th><th class="num">Stock</th><th>Estado</th><th></th></tr></thead><tbody>
    ${list.map(p => `<tr><td class="first"><div class="thumb"><div class="t">${bottle(p)}</div><div><b>${esc(p.name)}</b><div class="muted" style="font-size:12px">${esc(p.origin)} · ${esc(p.vol)}</div></div></div></td>
      <td data-l="Categoria">${esc(p.cat)}</td><td class="num" data-l="Preço">${brl(p.price)}</td>
      <td class="num" data-l="Stock"><b>${p.stock}</b> <span class="muted">/ mín. ${p.min}</span></td>
      <td data-l="Estado">${p.stock <= 0 ? '<span class="badge b-bad">Esgotado</span>' : p.stock <= p.min ? '<span class="badge b-warn">Stock baixo</span>' : '<span class="badge b-ok">Em stock</span>'}</td>
      <td class="act"><div class="actions"><button class="sq" data-act="stock" data-id="${p.id}" data-d="-1" title="−1">−</button><button class="sq" data-act="stock" data-id="${p.id}" data-d="1" title="+1">+</button>
      <button class="sq" data-act="editProd" data-id="${p.id}" title="Editar">${IC.edit}</button><button class="sq red" data-act="delProd" data-id="${p.id}" title="Eliminar">${IC.trash}</button></div></td></tr>`).join('')}</tbody></table>` : '<div class="empty" style="padding:50px;text-align:center;color:var(--mute)">Nenhum produto encontrado.</div>';
}
function editProd(id) {
  const p = db.products.find(x => x.id === id) || { name: '', cat: 'Vinhos Tintos', origin: '', vol: '750ml', price: '', stock: 0, min: S().minStock, color: '#5b1426' };
  const catList = [...new Set(['Vinhos Tintos', 'Espumantes', 'Destilados', 'Kits & Presentes', ...cats()])];
  openModal(id ? 'Editar Produto' : 'Novo Produto', `
    ${field('Nome', 'name', p.name, 'required')}
    <div class="two"><div class="field"><label class="lbl">Categoria</label><select class="select" name="cat">${catList.map(c => `<option ${c === p.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>${field('Origem', 'origin', p.origin)}</div>
    <div class="two">${field('Volume', 'vol', p.vol)}${field('Preço (R$)', 'price', p.price, 'type="number" step="0.01" min="0" required')}</div>
    ${field('Preço promocional (R$) — opcional', 'promo', p.promo || '', 'type="number" step="0.01" min="0"')}
    <div class="field"><label class="lbl">Descrição (aparece na loja)</label><textarea name="desc">${esc(p.desc || '')}</textarea></div>
    <div class="two">${field('Stock atual', 'stock', p.stock, 'type="number" min="0" required')}${field('Stock mínimo', 'min', p.min, 'type="number" min="0" required')}</div>
    <div class="field"><label class="lbl">Cor da garrafa</label><input type="color" name="color" value="${p.color}" style="width:60px;height:36px;border:0;background:none"></div>`,
    { onSubmit: d => {
      const v = { name: d.name.trim(), cat: d.cat, origin: d.origin.trim(), vol: d.vol.trim(), price: parseFloat(d.price) || 0, promo: parseFloat(d.promo) || 0, desc: d.desc.trim(), stock: parseInt(d.stock) || 0, min: parseInt(d.min) || 0, color: d.color };
      if (!v.name) return false;
      if (id) Object.assign(p, v); else db.products.push({ id: uid(), ...v });
      save(); refresh(); toast(id ? 'Produto atualizado' : 'Produto criado');
    } });
}

/* Clientes */
let crmQ = '';
function custStats(c) { const s = activeSales().filter(x => x.customerId === c.id); return { n: s.length, total: s.reduce((a, x) => a + x.total, 0), last: s[0]?.date }; }
function viewCrm() {
  $('#view').innerHTML = `<div class="page-head"><div class="search">${IC.search}<input class="input" id="crm-q" placeholder="Pesquisar cliente..." value="${esc(crmQ)}"></div><span class="grow"></span>
    <button class="btn btn-wine" data-act="editCust" data-id="">${IC.plus} Novo Cliente</button></div><div class="clients" id="clients"></div>`;
  $('#crm-q').oninput = e => { crmQ = e.target.value; crmList(); };
  crmList();
}
function crmList() {
  const q = norm(crmQ);
  const list = db.customers.filter(c => !q || norm(`${c.name} ${c.email} ${c.phone} ${c.doc}`).includes(q));
  $('#clients').innerHTML = list.length ? list.map(c => { const st = custStats(c); return `
    <div class="card client"><div class="client-top"><div class="avatar">${esc(initials(c.name))}</div><div><b>${esc(c.name)}</b><small>${esc(c.doc || 'Sem documento')}</small></div></div>
      <div class="muted" style="font-size:13px;line-height:1.7">${c.phone ? 'Tel.: ' + esc(c.phone) + '<br>' : ''}${c.email ? 'E-mail: ' + esc(c.email) : ''}${c.notes ? '<br><i>' + esc(c.notes) + '</i>' : ''}</div>
      <div class="stats"><div><small>Compras</small><b>${st.n}</b></div><div><small>Total gasto</small><b>${brl(st.total)}</b></div></div>
      <div class="actions" style="justify-content:flex-start"><button class="btn btn-ghost btn-sm" data-act="custSales" data-id="${c.id}">Histórico</button><button class="btn btn-ghost btn-sm" data-act="editCust" data-id="${c.id}">Editar</button><button class="btn btn-danger btn-sm" data-act="delCust" data-id="${c.id}">Eliminar</button></div></div>`; }).join('') : '<p class="muted">Nenhum cliente encontrado.</p>';
}
function editCust(id) {
  const c = db.customers.find(x => x.id === id) || { name: '', phone: '', email: '', doc: '', notes: '' };
  openModal(id ? 'Editar Cliente' : 'Novo Cliente', `${field('Nome', 'name', c.name, 'required')}
    <div class="two">${field('Telefone', 'phone', c.phone, 'type="tel"')}${field('CPF / CNPJ', 'doc', c.doc)}</div>
    ${field('E-mail', 'email', c.email, 'type="email"')}
    <div class="field"><label class="lbl">Notas</label><textarea name="notes">${esc(c.notes)}</textarea></div>`,
    { onSubmit: d => {
      if (!d.name.trim()) return false;
      const v = { name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim(), doc: d.doc.trim(), notes: d.notes.trim() };
      if (id) Object.assign(c, v); else db.customers.push({ id: uid(), ...v });
      save(); refresh(); toast(id ? 'Cliente atualizado' : 'Cliente criado');
    } });
}
function custSales(id) {
  const c = db.customers.find(x => x.id === id), list = db.sales.filter(s => s.customerId === id);
  openModal('Histórico — ' + c.name, list.length ? `<div class="receipt">${list.map(s => `<div class="r"><span>NFe ${s.num} · ${fdate(s.date)}${s.status === 'cancelada' ? ' (canc.)' : ''}</span><b>${brl(s.total)}</b></div>`).join('')}</div>` : '<p class="muted">Ainda sem compras.</p>', { ok: 'Fechar', hideCancel: true });
}

/* Fiscal */
let fisQ = '', fisStatus = '';
function salesTable(list, actions = true) {
  if (!list.length) return '<div style="padding:50px;text-align:center;color:var(--mute)">Nenhuma venda encontrada.</div>';
  return `<table class="rt"><thead><tr><th>NFe</th><th>Data</th><th>Cliente</th><th>Pagamento</th><th class="num">Total</th><th>Estado</th>${actions ? '<th></th>' : ''}</tr></thead><tbody>
  ${list.map(s => `<tr><td class="first"><b>#${s.num}</b></td><td data-l="Data">${fdate(s.date)}</td><td data-l="Cliente">${esc(s.customerName)}</td><td data-l="Pagamento">${esc(s.method)}</td><td class="num" data-l="Total"><b>${brl(s.total)}</b></td>
  <td data-l="Estado"><span class="badge ${s.status === 'autorizada' ? 'b-ok' : 'b-bad'}">${s.status === 'autorizada' ? 'Autorizada' : 'Cancelada'}</span></td>
  ${actions ? `<td class="act"><div class="actions"><button class="sq" data-act="viewSale" data-id="${s.id}" title="Ver nota">${IC.eye}</button>${s.status === 'autorizada' ? `<button class="sq red" data-act="cancelSale" data-id="${s.id}" title="Cancelar nota">${IC.ban}</button>` : ''}</div></td>` : ''}</tr>`).join('')}</tbody></table>`;
}
function viewFiscal() {
  $('#view').innerHTML = `<div class="kpis k3" id="fis-k"></div>
    <div class="page-head"><div class="search">${IC.search}<input class="input" id="fis-q" placeholder="Nº da nota, cliente..." value="${esc(fisQ)}"></div>
    <select class="select" id="fis-s" style="width:auto"><option value="">Todos os estados</option><option value="autorizada" ${fisStatus === 'autorizada' ? 'selected' : ''}>Autorizadas</option><option value="cancelada" ${fisStatus === 'cancelada' ? 'selected' : ''}>Canceladas</option></select>
    <span class="grow"></span><button class="btn btn-ghost" data-act="exportCsv">Exportar CSV</button></div>
    <div class="card table-wrap" id="fis-table"></div>`;
  const act = activeSales(), tot = act.reduce((s, x) => s + x.total, 0);
  $('#fis-k').innerHTML = `<div class="card kpi"><div class="k">Notas autorizadas</div><div class="v">${act.length}</div></div><div class="card kpi"><div class="k">Total faturado</div><div class="v">${brl(tot)}</div></div><div class="card kpi"><div class="k">Impostos estimados (${S().tax}%)</div><div class="v">${brl(tot * S().tax / 100)}</div><div class="s">${db.sales.length - act.length} cancelada(s)</div></div>`;
  $('#fis-q').oninput = e => { fisQ = e.target.value; fisTable(); };
  $('#fis-s').onchange = e => { fisStatus = e.target.value; fisTable(); };
  fisTable();
}
const fisList = () => { const q = norm(fisQ); return db.sales.filter(s => (!fisStatus || s.status === fisStatus) && (!q || norm(`${s.num} ${s.customerName}`).includes(q))); };
function fisTable() { $('#fis-table').innerHTML = salesTable(fisList()); }
function exportCsv() {
  const rows = [['NFe', 'Data', 'Cliente', 'Pagamento', 'Subtotal', 'Desconto', 'Total', 'Estado', 'Chave'], ...fisList().map(s => [s.num, fdate(s.date), s.customerName, s.method, s.subtotal.toFixed(2), s.discount.toFixed(2), s.total.toFixed(2), s.status, s.key])];
  download('notas-fiscais.csv', '﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n'), 'text/csv');
}
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

/* Configurações */
function viewConfig() {
  const s = S();
  $('#view').innerHTML = `<div class="settings">
    <form class="card card-pad" id="cfg-form"><h3>Empresa e utilizador</h3>
      ${field('Nome da empresa', 'company', s.company, 'required')}${field('CNPJ', 'cnpj', s.cnpj)}
      <div class="two">${field('Impostos aprox. (%)', 'tax', s.tax, 'type="number" min="0" max="100" step="0.1"')}${field('Stock mínimo padrão', 'minStock', s.minStock, 'type="number" min="0"')}</div>
      <div class="two">${field('Nome do utilizador', 'user', s.user, 'required')}${field('Cargo', 'role', s.role)}</div>
      <h3 style="margin:22px 0 14px">Loja online / delivery</h3>
      <div class="field"><label class="lbl">Estado da loja</label><select class="select" name="open"><option value="1" ${s.open ? 'selected' : ''}>Aberta — a receber pedidos</option><option value="0" ${!s.open ? 'selected' : ''}>Fechada</option></select></div>
      <div class="two">${field('Taxa de entrega (R$)', 'deliveryFee', s.deliveryFee, 'type="number" min="0" step="0.5"')}${field('Pedido mínimo (R$)', 'minOrder', s.minOrder, 'type="number" min="0"')}</div>
      <div class="two">${field('Tempo estimado', 'eta', s.eta)}${field('WhatsApp', 'whatsapp', s.whatsapp)}</div>
      ${field('Endereço da adega (retirada)', 'address', s.address)}
      <button class="btn btn-wine" type="submit">Guardar alterações</button></form>
    <div class="card card-pad"><h3>Dados e cópia de segurança</h3>
      <p class="muted" style="margin-bottom:16px;line-height:1.6">Os dados ficam guardados neste navegador. Exporte uma cópia para não os perder.</p>
      <div style="display:flex;flex-direction:column;gap:10px;align-items:flex-start">
        <button class="btn btn-ghost" data-act="backup">Exportar cópia (JSON)</button>
        <button class="btn btn-ghost" data-act="restore">Importar cópia (JSON)</button><input type="file" id="restore-file" accept=".json" hidden>
        <button class="btn btn-ghost" data-act="clearSales">Limpar histórico de vendas</button>
        <button class="btn btn-danger" data-act="reset">Repor dados de demonstração</button></div></div></div>`;
  $('#cfg-form').onsubmit = e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    Object.assign(S(), { company: d.company.trim(), cnpj: d.cnpj.trim(), tax: parseFloat(d.tax) || 0, minStock: parseInt(d.minStock) || 0, user: d.user.trim(), role: d.role.trim(),
      open: d.open === '1', deliveryFee: parseFloat(d.deliveryFee) || 0, minOrder: parseFloat(d.minOrder) || 0, eta: d.eta.trim(), whatsapp: d.whatsapp.trim(), address: d.address.trim() });
    save(); applyBrand(); toast('Configurações guardadas');
  };
  $('#restore-file').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => { const j = JSON.parse(t); if (!j.products || !j.sales || !j.customers || !j.settings) throw 0; db = j; save(); applyBrand(); go(); toast('Cópia importada'); }).catch(() => toast('Ficheiro inválido', true));
  };
}
function applyBrand() {
  $('#brand-name').textContent = S().company; $('#user-name').textContent = S().user; $('#user-role').textContent = S().role; $('#user-avatar').textContent = initials(S().user);
  document.title = `${S().company} – Workspace ERP`;
}

/* Pedidos delivery */
let ordFilter = 'ativos';
const ORD = { novo: ['Novo', 'b-bad'], preparo: ['Em preparo', 'b-warn'], rota: ['Em rota', 'b-ok'], pronto: ['Pronto p/ retirada', 'b-ok'], entregue: ['Concluído', 'b-ok'], cancelado: ['Cancelado', 'b-bad'] };
const ordNext = o => ({ novo: ['preparo', 'Aceitar pedido'], preparo: o.mode === 'retirada' ? ['pronto', 'Pronto p/ retirada'] : ['rota', 'Saiu para entrega'], rota: ['entregue', 'Marcar entregue'], pronto: ['entregue', 'Marcar retirado'] }[o.status]);
function setStatus(o, st) { o.status = st; (o.history ||= []).push({ s: st, t: new Date().toISOString() }); }
function advanceOrder(id) {
  const o = db.orders.find(x => x.id === id), nx = o && ordNext(o); if (!nx) return;
  setStatus(o, nx[0]);
  if (nx[0] === 'entregue') {
    const sub = o.items.reduce((a, i) => a + i.price * i.qty, 0);
    db.sales.unshift({ id: uid(), num: S().nextNfe++, date: new Date().toISOString(), customerId: o.customerId || '', customerName: o.customer.name, items: o.items.map(({ id, name, price, qty }) => ({ id, name, price, qty })),
      subtotal: sub, discount: o.discount, fee: o.fee, total: o.total, method: o.method + ' (delivery)', status: 'autorizada', key: nfeKey(), orderId: o.id });
    toast('Pedido concluído e NFe emitida');
  }
  save(); refresh();
}
function viewOrders() {
  const tabs = [['ativos', 'Ativos'], ['todos', 'Todos'], ['entregue', 'Concluídos'], ['cancelado', 'Cancelados']];
  const act = ['novo', 'preparo', 'rota', 'pronto'];
  const list = db.orders.filter(o => ordFilter === 'todos' || (ordFilter === 'ativos' ? act.includes(o.status) : o.status === ordFilter));
  $('#view').innerHTML = `<div class="page-head"><div class="tabs">${tabs.map(([v, l]) => `<button class="tab ${v === ordFilter ? 'on' : ''}" data-act="ordFilter" data-v="${v}">${l}${v === 'ativos' ? ` (${db.orders.filter(o => act.includes(o.status)).length})` : ''}</button>`).join('')}</div>
    <span class="grow"></span><a class="btn btn-ghost" href="loja.html" target="_blank">Abrir loja ↗</a></div>
    <div class="orders">${list.length ? list.map(o => { const nx = ordNext(o), st = ORD[o.status]; return `
    <div class="card order ${o.status === 'novo' ? 'new' : ''}"><div class="order-top"><b style="font-size:16px">Pedido #${o.num}</b><span class="badge ${st[1]}">${st[0]}</span></div>
      <div class="muted" style="font-size:12px">${fdate(o.date)} · ${o.mode === 'retirada' ? 'Retirada na loja' : 'Entrega'}</div>
      <div class="info"><b style="color:var(--ink)">${esc(o.customer.name)}</b> · ${esc(o.customer.phone)}${o.mode === 'entrega' ? `<br>${esc(o.address.street)}, ${esc(o.address.number)}${o.address.comp ? ' – ' + esc(o.address.comp) : ''}<br>${esc(o.address.district)}${o.address.ref ? ' · ' + esc(o.address.ref) : ''}` : ''}</div>
      <ul class="ord-items">${o.items.map(i => { const p = find(i.id); return `<li>${p ? bottle(p) : ''}<span>${i.qty}× ${esc(i.name)}</span></li>`; }).join('')}</ul>
      <div class="muted" style="font-size:13px">${esc(o.method)}${o.change ? ' · troco para ' + brl(o.change) : ''}${o.coupon ? ' · cupom ' + esc(o.coupon) : ''}${o.fee ? ' · entrega ' + brl(o.fee) : ''}</div>
      <div class="order-top"><b style="font-size:18px;color:var(--wine)">${brl(o.total)}</b>
        <div class="pill-row">${o.status !== 'entregue' && o.status !== 'cancelado' ? `<button class="btn btn-danger btn-sm" data-act="cancelOrder" data-id="${o.id}">Cancelar</button>` : ''}${nx ? `<button class="btn btn-wine btn-sm" data-act="advance" data-id="${o.id}">${nx[1]}</button>` : ''}</div></div>
    </div>`; }).join('') : '<p class="muted">Nenhum pedido nesta lista.</p>'}</div>`;
}

/* Notificações */
function updateBell() {
  const nn = db.orders.filter(o => o.status === 'novo').length;
  $('#badge-orders').hidden = !nn; $('#badge-orders').textContent = nn;
  $('#bell-dot').hidden = !lowStock().length && !nn;
  if (!$('#bell-menu').hidden) renderBell();
}
function renderBell() {
  const l = lowStock(), nn = db.orders.filter(o => o.status === 'novo').length;
  $('#bell-menu').innerHTML = (nn ? `<button class="bell-item" data-act="goOrders"><span><b>${nn} novo(s) pedido(s) delivery</b></span><span class="badge b-bad">Ver</span></button>` : '') + `<h4>Alertas de stock</h4>` + (l.length ? l.map(p => `<button class="bell-item" data-act="goInv"><span><b>${esc(p.name)}</b></span><span class="badge ${p.stock ? 'b-warn' : 'b-bad'}">${p.stock ? p.stock + ' un.' : 'Esgotado'}</span></button>`).join('') : '<div class="bell-empty">Tudo em ordem </div>');
}
function closePanels() {
  $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('on'); $('#cart')?.classList.remove('open'); $('#bell-menu').hidden = true;
  const x = $('.fab-close'); if (x) x.style.display = 'none';
}

/* ---------- Ações ---------- */
const find = id => db.products.find(p => p.id === id);
const actions = {
  closeModal, closePanels,
  openMenu() { $('#sidebar').classList.add('open'); $('#scrim').classList.add('on'); },
  toggleBell() { const m = $('#bell-menu'); const show = m.hidden; closePanels(); m.hidden = !show; if (show) renderBell(); },
  goOrders() { $('#bell-menu').hidden = true; location.hash = '#pedidos'; },
  advance(d) { advanceOrder(d.id); },
  cancelOrder(d) { const o = db.orders.find(x => x.id === d.id); confirmBox(`Cancelar o pedido <b>#${o.num}</b>? O stock será devolvido.`, () => { o.items.forEach(i => { const p = find(i.id); if (p) p.stock += i.qty; }); setStatus(o, 'cancelado'); save(); refresh(); toast('Pedido cancelado'); }, 'Cancelar pedido'); },
  ordFilter(d) { ordFilter = d.v; viewOrders(); },
  goInv() { $('#bell-menu').hidden = true; location.hash = '#inventario'; },
  newSale() { resetCart(); if (route === 'pdv') { viewPdv(); } else location.hash = '#pdv'; setTimeout(() => $('#pdv-search')?.focus(), 50); },
  cat(d) { pdvCat = d.v; renderTabs(); renderGrid(); },
  add(d) { addToCart(d.id); },
  inc(d) { addToCart(d.id); },
  dec(d) { const i = cart.items.find(x => x.id === d.id); if (!i) return; if (--i.qty <= 0) cart.items = cart.items.filter(x => x !== i); renderCart(); },
  clearCart() { if (!cart.items.length) return; resetCart(); viewPdv(); },
  toggleCart() { const c = $('#cart'); const on = !c.classList.contains('open'); closePanels(); c.classList.toggle('open', on); $('#scrim').classList.toggle('on', on); $('.fab-close').style.display = on ? 'grid' : 'none'; },
  finishSale,
  stock(d) { const p = find(d.id); p.stock = Math.max(0, p.stock + parseInt(d.d)); save(); refresh(); },
  editProd(d) { editProd(d.id); },
  delProd(d) { const p = find(d.id); confirmBox(`Eliminar <b>${esc(p.name)}</b> do inventário?`, () => { db.products = db.products.filter(x => x !== p); cart.items = cart.items.filter(i => i.id !== p.id); save(); refresh(); toast('Produto eliminado'); }, 'Eliminar'); },
  editCust(d) { editCust(d.id); },
  custSales(d) { custSales(d.id); },
  delCust(d) { const c = db.customers.find(x => x.id === d.id); confirmBox(`Eliminar o cliente <b>${esc(c.name)}</b>? O histórico de vendas é mantido.`, () => { db.customers = db.customers.filter(x => x !== c); if (cart.customer === c.id) cart.customer = ''; save(); refresh(); toast('Cliente eliminado'); }, 'Eliminar'); },
  viewSale(d) { const s = db.sales.find(x => x.id === d.id); openModal(`NFe nº ${s.num}`, receiptHTML(s), { ok: 'Imprimir', onSubmit: () => { printReceipt(); return false; } }); },
  cancelSale(d) {
    const s = db.sales.find(x => x.id === d.id);
    confirmBox(`Cancelar a NFe nº <b>${s.num}</b> (${brl(s.total)})? O stock dos itens será devolvido.`, () => {
      s.items.forEach(i => { const p = find(i.id); if (p) p.stock += i.qty; }); s.status = 'cancelada'; save(); refresh(); toast('Nota cancelada');
    }, 'Cancelar nota');
  },
  exportCsv,
  backup() { download('adega-backup.json', JSON.stringify(db, null, 2), 'application/json'); },
  restore() { $('#restore-file').click(); },
  clearSales() { confirmBox('Apagar todo o histórico de vendas?', () => { db.sales = []; save(); toast('Histórico limpo'); }, 'Apagar'); },
  reset() { confirmBox('Repor todos os dados de demonstração? As suas alterações serão perdidas.', () => { db = seed(); resetCart(); save(); applyBrand(); go(); toast('Dados repostos'); }, 'Repor'); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (!e.target.closest('.bell-wrap')) $('#bell-menu').hidden = true; return; }
  e.preventDefault();
  actions[el.dataset.act]?.(el.dataset, e);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePanels(); });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
window.addEventListener('hashchange', go);
window.addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  const before = db.orders.filter(o => o.status === 'novo').length;
  db = loadDB();
  const after = db.orders.filter(o => o.status === 'novo').length;
  if (after > before) toast('Novo pedido delivery recebido!');
  if (route === 'pdv') { renderGrid(); renderCart(); updateBell(); }
  else if (!$('#modal').open && !document.activeElement?.closest('#view input, #view select, #view textarea')) refresh();
  else updateBell();
});
applyBrand();
go();
})();
