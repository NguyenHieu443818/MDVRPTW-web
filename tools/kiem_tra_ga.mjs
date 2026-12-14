// Kiểm tra GA/AP bằng các ví dụ tính tay trong CO_SO_LY_THUYET.md và chạy thử trên Bài toán 1.
// Chạy: node tools/kiem_tra_ga.mjs [số bài toán] [số thế hệ]
import { createRequire } from 'module';
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
require(path.join(root, 'js/model.js'));
require(path.join(root, 'js/ap.js'));
require(path.join(root, 'js/ga.js'));
const V = globalThis.VRP;
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'data/instances.js'), 'utf8'), ctx);
let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log((ok ? 'ĐÚNG ' : 'SAI  ') + name + (got !== undefined ? ': ' + got : '')); };

// PMX (Mục 5.8): Cha 1 = 5 4 6 9 7 3 1 2 8, Cha 2 = 6 3 7 2 1 9 4 8 5, đoạn giữa vị trí 4-7
const P1 = [5, 4, 6, 9, 7, 3, 1, 2, 8], P2 = [6, 3, 7, 2, 1, 9, 4, 8, 5];
const c1 = V.GA.pmx(P1, P2, 3, 6).child.join(' '), c2 = V.GA.pmx(P2, P1, 3, 6).child.join(' ');
check('PMX con 1', c1 === '5 7 6 2 1 9 4 3 8', c1);
check('PMX con 2', c2 === '6 2 4 9 7 3 1 8 5', c2);

// AP 6 điểm (Mục 6.5): λ' = 0.5, preference = trung vị = -50
const pts = [[0, 0], [1, 0], [0, 2], [6, 5], [7, 5], [6, 7]];
const S = pts.map(a => pts.map(b => -((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)));
const off = []; S.forEach((r, i) => r.forEach((v, j) => { if (i !== j) off.push(v); }));
check('trung vị', V.AP.median(off) === -50, V.AP.median(off));
S.forEach((r, i) => { r[i] = -50; });
const ap = V.AP.run(S.map(r => Float64Array.from(r)), { damping: 0.5, keep: true, conv: 15 });
const d5 = ap.hist[4].diag.map(x => x.toFixed(2)).join(' ');
check('A+R vòng 5 (Bảng 10: 0.97 -3.62 -9.08)', [0.97, -3.62, -9.08, 0.97, -3.62, -9.08].every((v, k) => Math.abs(ap.hist[4].diag[k] - v) < 0.006), d5);
check('tâm cụm', ap.centers.join(',') === '0,3', ap.centers.join(','));

// Khoảng cách đám đông (Bảng 6): D = 1.52, E = 1.38
const pop = [['A', 3200, 8], ['B', 3500, 7], ['C', 3250, 10], ['D', 3350, 9], ['E', 3550, 8], ['F', 3600, 7],
  ['G', 3400, 10], ['H', 3700, 8], ['I', 3800, 7], ['J', 3900, 9]].map(([n, TOC, NV]) => ({ n, TOC, NV }));
const fr = V.GA.ndSort(pop.slice());
check('tầng', fr.map(f => f.map(s => s.n).sort().join('')).join('|') === 'AB|CDEF|GHI|J', fr.map(f => f.map(s => s.n).join('')).join('|'));
V.GA.crowding(fr[1]);
const cd = n => fr[1].find(s => s.n === n).cd.toFixed(2);
check('CD của D, E', cd('D') === '1.52' && cd('E') === '1.38', cd('D') + ', ' + cd('E'));
const kept = V.GA.envSelect(pop.map(s => Object.assign({}, s)), 5).map(s => s.n).sort().join('');
check('giữ 5 cá thể', kept === 'ABCDF', kept);

// Chạy GA trên một bài toán
const num = +(process.argv[2] || 1), gens = +(process.argv[3] || 150);
const I = V.build(ctx.DATA.instances[num - 1]);
for (const [label, opt] of [
  ['GA cơ bản (không phân cụm)', { cluster: 'none', init: 'random', levels: 1 }],
  ['3DAPANSGA-II', { cluster: '3d', init: 'paper', levels: 1 }],
  ['STD-AP 2 tầng', { cluster: 'std', init: 'polar', levels: 2 }],
]) {
  const t0 = Date.now();
  const s = new V.GA.Solver(I, Object.assign({ Mgen: gens, seed: 43 }, opt)).setup();
  const first = s.gbest.TOC;
  while (!s.done) s.step();
  const { best, front } = s.result();
  const errs = V.verify(I, best.routes);
  check(`${label}: TOC ${first.toFixed(0)} → ${best.TOC.toFixed(0)}, NV ${best.NV}, Pareto ${front.length} nghiệm, ` +
    `${s.lsCount} lần TKCB, ${Date.now() - t0} ms`, best.TOC <= first && errs.length === 0, errs.join('; ') || undefined);
  if (s.cl) console.log('   cụm nhỏ:', s.cl.small.length, 'nhóm:', s.cl.clusters.size, 'vòng AP:', s.cl.iters);
}
process.exit(bad ? 1 : 0);
