// Đối chiếu mô hình chi phí JS với kết quả Python.
// Chạy: node tools/kiem_tra_js.mjs
import { createRequire } from 'module';
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const require = createRequire(import.meta.url);
const VRP = require(path.join(root, 'js/model.js'));
const ctx = {}; ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['data/instances.js', 'data/results.js', 'data/vi_du_nho.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
}
const DATA = ctx.window.DATA || ctx.DATA;

let bad = 0, worst = 0, count = 0;
for (const rec of DATA.results) {
  const raw = DATA.instances.find(i => i.key === rec.key);
  const I = VRP.build(raw);
  for (const [v, a] of Object.entries(rec.algos)) {
    const routes = a.routes.map(([o, d, ids]) => VRP.evalRoute(I, o, d, ids));
    const t = VRP.totals(routes);
    const errs = VRP.verify(I, routes);
    const dToc = Math.abs(t.TOC - a.TOC), dTd = Math.abs(t.TD - a.TD);
    worst = Math.max(worst, dToc);
    count++;
    if (dToc > 0.01 || dTd > 0.01 || t.NV !== a.NV || errs.length) {
      bad++;
      console.log(rec.key, v, 'JS', t.TOC.toFixed(2), t.NV, t.TD.toFixed(2), 'PY', a.TOC, a.NV, a.TD, errs.slice(0, 2));
    }
  }
}
console.log(`Lời giải khớp: ${count - bad}/${count}; sai lệch TOC lớn nhất ${worst.toFixed(4)} USD`);

// Ví dụ 6 khách (CO_SO_LY_THUYET.md, Mục 2.5 và 3.2)
const E = VRP.build(DATA.viDuNho);
const id = k => DATA.viDuNho.customers.find(c => c.sid === k).id;
const r1 = VRP.evalRoute(E, 0, 1, ['K1', 'K2', 'K6'].map(id));
const r1at8 = VRP.evalRoute(E, 0, 1, ['K1', 'K2', 'K6'].map(id), 8);
const r2 = VRP.evalRoute(E, 0, 0, [id('K3')]);
const r3 = VRP.evalRoute(E, 1, 1, ['K4', 'K5'].map(id));
const tt = VRP.totals([r1, r2, r3]);
const check = (name, got, want) => {
  const ok = Math.abs(got - want) < 0.01;
  if (!ok) bad++;
  console.log((ok ? 'ĐÚNG ' : 'SAI  ') + name + ': ' + got.toFixed(2) + ' (cần ' + want + ')');
};
check('quãng đường tuyến 1', r1.dist, 20);
check('quãng đường tuyến 2', r2.dist, 10);
check('quãng đường tuyến 3', r3.dist, 18);
check('phạt tuyến 1 khi rời 8:00', r1at8.pc, 3.33);
check('phạt tuyến 1 tốt nhất', r1.pc, 0);
check('giờ rời kho tuyến 1 (phút sau 8:00)', (r1.dep - 8) * 60, 5);
check('phạt tuyến 3', r3.pc, 1.67);
check('giờ rời kho tuyến 3 (phút sau 8:00)', (r3.dep - 8) * 60, 20);
check('TOC ví dụ nhỏ', tt.TOC, 354.86);
const dec = VRP.decode(E, ['K4', 'K5', 'K1', 'K2', 'K6', 'K3'].map(id));
console.log('Giải mã [4,5,1,2,6,3]:', dec.map(r => r.ids.map(i => E.nodes[i].sid).join('-') + ' ' + E.nodes[r.o].sid + '→' + E.nodes[r.d].sid).join(' | '));
process.exit(bad ? 1 : 0);
