/* Código partilhado entre o painel (index.html) e a loja (loja.html) */
window.Adega = (() => {
const KEY = 'adega-premium-v1';
const brl = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const fdate = d => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/* ---------- Garrafas em SVG ---------- */
function bottle(p) {
  if (p.img) return `<img src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy">`;
  const c = p.color || '#5b1426';
  if (p.cat === 'Kits & Presentes') return '<svg viewBox="0 0 64 64"><rect x="8" y="26" width="48" height="32" rx="4" fill="#f5b83d"/><rect x="5" y="18" width="54" height="12" rx="3" fill="#ef4444"/><rect x="28" y="18" width="8" height="40" fill="#ef4444"/><path d="M32 18c-6-12-18-8-12-2 3 3 8 2 12 2Zm0 0c6-12 18-8 12-2-3 3-8 2-12 2Z" fill="#dc2626"/></svg>';
  if (p.cat === 'Espumantes') return `<svg viewBox="0 0 50 140"><path d="M20 2h10v6h-10z" fill="#d4a93a"/><path d="M20 8h10v30c0 12 14 18 14 40v56c0 6-5 8-19 8s-19-2-19-8V78c0-22 14-28 14-40z" fill="${c}"/><path d="M18 8h14v20H18z" fill="#d4a93a"/><rect x="9" y="84" width="32" height="34" rx="3" fill="#f4ecd2"/><rect x="13" y="92" width="24" height="3" fill="#b8902c"/><rect x="13" y="100" width="24" height="2" fill="#b8902c" opacity=".5"/></svg>`;
  if (p.cat === 'Destilados') return `<svg viewBox="0 0 50 140"><rect x="19" y="2" width="12" height="12" rx="2" fill="#1f1f1f"/><path d="M20 14h10v24c0 8 13 12 13 30v58c0 6-5 8-18 8s-18-2-18-8V68c0-18 13-22 13-30z" fill="${c}"/><rect x="9" y="76" width="32" height="40" rx="3" fill="#f4ecd2"/><rect x="13" y="84" width="24" height="4" fill="#2f5d2a"/><rect x="13" y="94" width="24" height="2" fill="#555" opacity=".5"/></svg>`;
  return `<svg viewBox="0 0 50 140"><rect x="21" y="2" width="8" height="14" rx="1.5" fill="#b21f2d"/><path d="M21 16h8v32c0 12 12 18 12 40v40c0 6-5 8-16 8s-16-2-16-8V88c0-22 12-28 12-40z" fill="${c}"/><rect x="11" y="82" width="28" height="36" rx="3" fill="#f4ecd2"/><rect x="15" y="90" width="20" height="3" fill="${c}"/><rect x="15" y="98" width="20" height="2" fill="#999" opacity=".6"/></svg>`;
}

/* ---------- Dados ---------- */
function seed() {
  const products = [
    { id: 'p1', desc: 'Malbec encorpado, notas de ameixa e baunilha. Ótimo com carnes grelhadas.', name: 'Malbec Alamos 2005', img: 'images/p1.jpg', cat: 'Vinhos Tintos', origin: 'Mendoza', vol: '750ml', price: 65, stock: 24, min: 6, color: '#4a0f26' },
    { id: 'p2', desc: 'Clássico de Bordeaux, elegante e longo. Para ocasiões especiais.', promo: 299.9, name: 'Château Lafite Rothschild 2002', img: 'images/p2.jpg', cat: 'Vinhos Tintos', origin: 'Bordeaux', vol: '750ml', price: 340, stock: 8, min: 4, color: '#c9a45c' },
    { id: 'p3', desc: 'Espumante leve e frutado, notas de maçã verde e pera. Perfeito para brindar.', promo: 69.9, name: 'Prosecco Carpenè Malvolti', img: 'images/p3.jpg', cat: 'Espumantes', origin: 'Itália', vol: '750ml', price: 80, stock: 18, min: 6, color: '#2a3a1c' },
    { id: 'p4', desc: 'Tinto espanhol com passagem por carvalho, taninos macios.', name: 'Ramón Bilbao Crianza', img: 'images/p4.jpg', cat: 'Vinhos Tintos', origin: 'Espanha', vol: '750ml', price: 95, stock: 4, min: 6, color: '#3a0d1c' },
    { id: 'p5', desc: 'Single malt suave com notas de pera e carvalho. Servir puro ou com gelo.', promo: 259.9, name: 'Glenfiddich 12 Anos', img: 'images/p5.jpg', cat: 'Destilados', origin: 'Escócia', vol: '750ml', price: 280, stock: 10, min: 3, color: '#3f6b2d' },
    { id: 'p6', desc: 'Três vinhos selecionados pela casa numa caixa presente.', name: 'Kit Degustação 3 Vinhos', img: 'images/p6.jpg', cat: 'Kits & Presentes', origin: 'Seleção da casa', vol: 'Kit', price: 250, stock: 12, min: 3, color: '#ef4444' },
    { id: 'p7', desc: 'Brut fresco e cremoso, ideal para festas e aperitivos.', name: 'Chandon Brut', img: 'images/p7.jpg', cat: 'Espumantes', origin: 'Califórnia', vol: '750ml', price: 120, stock: 15, min: 5, color: '#1d3a2a' },
    { id: 'p8', desc: 'Tinto chileno macio, notas de especiarias e frutas negras.', name: 'Carménère Hacienda Araucano', img: 'images/p8.jpg', cat: 'Vinhos Tintos', origin: 'Chile', vol: '750ml', price: 58, stock: 0, min: 6, color: '#40101f' },
  ];
  const customers = [
    { id: 'c1', name: 'Larissa Teixeira', phone: '(11) 94061-4737', email: 'larissa.cruz1234@email.com', doc: '123.456.789-09', notes: 'Prefere tintos encorpados.' },
    { id: 'c2', name: 'Restaurante Sabor & Arte', phone: '(11) 0000-0000', email: 'compras@saborarte.com', doc: '12.345.678/0001-90', notes: 'Compra caixas mensais.' },
    { id: 'c3', name: 'Matheus Lima', phone: '(11) 94890-9629', email: 'matheus.lima@email.com', doc: '123.456.789-09', notes: 'Prefere espumantes.' },
  ];
  const sales = [];
  const methods = ['PIX', 'Cartão de Crédito', 'Cartão de Débito', 'Dinheiro'];
  const combos = [[0, 1], [2], [3, 0], [4], [6, 2], [1], [5], [0, 3, 2], [4, 6], [2, 2], [0], [5, 1]];
  let n = 1000;
  combos.forEach((combo, i) => {
    const d = new Date(); d.setDate(d.getDate() - Math.floor((combos.length - 1 - i) / 2)); d.setHours(10 + (i % 8), 15 * (i % 4));
    const items = combo.map(ix => ({ id: products[ix].id, name: products[ix].name, price: products[ix].price, qty: 1 }));
    const total = items.reduce((s, x) => s + x.price * x.qty, 0);
    const cust = i % 3 === 0 ? customers[i % 3 + (i % 2)] : null;
    sales.push({ id: uid(), num: ++n, date: d.toISOString(), customerId: cust?.id || '', customerName: cust?.name || 'Consumidor Final', items, subtotal: total, discount: 0, total, method: methods[i % 4], status: 'autorizada', key: nfeKey() });
  });
  sales.reverse();
  return { products, customers, sales, settings: { company: 'Adega Premium', cnpj: '12.345.678/0001-90', tax: 18, minStock: 5, user: 'Marcos Barros', role: 'Administrador Global', nextNfe: n + 1 } };
}
function nfeKey() { let k = ''; for (let i = 0; i < 44; i++) k += Math.floor(Math.random() * 10); return k; }
const DEFAULTS = { deliveryFee: 8, minOrder: 40, eta: '40-60 min', open: true, whatsapp: '(11) 94061-4737', address: 'Rua das Videiras, 120 – Centro' };
/* Bancos antigos (sem foto): põe as fotos nos produtos de exemplo e atualiza os nomes antigos */
const ANTIGOS = { p1: ['Malbec Achaval 2021'], p2: ['Baron de Rothschild 19'], p3: ['Prosecco Valdobbiadene', 'Prosecco 900 Valdobbiadene'], p4: ['Rioja Crianza Tempranillo'], p8: ['Carménère Reserva'] };
function addFotos(d) {
  const novo = Object.fromEntries(seed().products.map(p => [p.id, p]));
  d.products.forEach(p => {
    const n = novo[p.id]; if (!n) return;
    if ((ANTIGOS[p.id] || []).includes(p.name)) { p.name = n.name; p.origin = n.origin; }
    if (!p.img && p.name === n.name) p.img = n.img;
  });
}
function loadDB() {
  let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!d || !d.products) d = seed();
  addFotos(d);
  d.orders ||= []; d.settings = { ...DEFAULTS, nextOrder: 1, ...d.settings, whatsapp: DEFAULTS.whatsapp };
  return d;
}
function saveDB(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} }
return { KEY, brl, esc, uid, fdate, initials, norm, bottle, seed, nfeKey, loadDB, saveDB };
})();
