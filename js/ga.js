/* Thuật toán di truyền đa mục tiêu NSGA-II/ANSGA-II cho bài toán.
   Chuyển từ ap_ansga2_baseline.py (vòng lặp Fig. 2, Eq. 54, PMX, Eq. 55, Table 9/10) và std_ap_ansga2.py (khởi tạo góc cực). */
(function (root) {
  'use strict';
  const V = root.VRP;

  // (T1) a trội b: không tệ hơn ở cả TOC, NV và tốt hơn hẳn ở ít nhất một mục tiêu
  function dominates(a, b) {
    let better = false;
    if (a.TOC < b.TOC - 1e-6) better = true; else if (a.TOC > b.TOC + 1e-6) return false;
    if (a.NV < b.NV) better = true; else if (a.NV > b.NV) return false;
    return better;
  }

  // Sắp xếp không trội nhanh (T2): trả về các tầng, gán .rank
  function ndSort(pop) {
    const n = pop.length, cnt = new Array(n).fill(0), dom = pop.map(() => []);
    const fronts = [[]];
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (dominates(pop[p], pop[q])) { dom[p].push(q); cnt[q]++; }
        else if (dominates(pop[q], pop[p])) { dom[q].push(p); cnt[p]++; }
      }
      if (cnt[p] === 0) { pop[p].rank = 1; fronts[0].push(p); }
    }
    let r = 1;
    while (fronts[r - 1].length) {
      const next = [];
      for (const p of fronts[r - 1]) for (const q of dom[p]) if (--cnt[q] === 0) { pop[q].rank = r + 1; next.push(q); }
      r++;
      if (!next.length) break;
      fronts.push(next);
    }
    return fronts.filter(f => f.length).map(f => f.map(i => pop[i]));
  }

  // (G5) khoảng cách đám đông
  function crowding(front) {
    const l = front.length;
    front.forEach(s => { s.cd = 0; });
    if (l <= 2) { front.forEach(s => { s.cd = Infinity; }); return; }
    for (const m of ['TOC', 'NV']) {
      front.sort((a, b) => a[m] - b[m]);
      front[0].cd = front[l - 1].cd = Infinity;
      const span = front[l - 1][m] - front[0][m];
      if (span <= 1e-12) continue;
      for (let i = 1; i < l - 1; i++) if (front[i].cd !== Infinity) front[i].cd += (front[i + 1][m] - front[i - 1][m]) / span;
    }
  }

  // Table 10: lấy trọn các tầng, tầng tràn lấy theo CD giảm dần
  function envSelect(pop, N) {
    const fronts = ndSort(pop), out = [];
    for (const f of fronts) {
      crowding(f);
      if (out.length + f.length <= N) out.push(...f);
      else { out.push(...f.slice().sort((a, b) => b.cd - a.cd).slice(0, N - out.length)); break; }
    }
    return out;
  }

  // (G1) fit = 1 / (TOC/TOC_max + NV/NV_max)
  function fitness(pop) {
    const tm = Math.max(...pop.map(s => s.TOC)) || 1, nm = Math.max(...pop.map(s => s.NV)) || 1;
    return pop.map(s => { const d = s.TOC / tm + s.NV / nm; return d > 0 ? 1 / d : Infinity; });
  }

  /* PMX (Fig. 4): con nhận đoạn giữa [a..b] của cha thứ hai, phần còn lại lấy từ cha thứ nhất,
     gen trùng được thay theo bảng ánh xạ. Trả về con và các bước để minh hoạ. */
  function pmx(P1, P2, a, b) {
    const n = P1.length, child = new Array(n).fill(null), seg = new Set(), map = new Map(), steps = [];
    for (let i = a; i <= b; i++) { child[i] = P2[i]; seg.add(P2[i]); map.set(P2[i], P1[i]); }
    for (let i = 0; i < n; i++) {
      if (i >= a && i <= b) continue;
      let g = P1[i];
      const chain = [g];
      while (seg.has(g)) { g = map.get(g); chain.push(g); }
      child[i] = g;
      steps.push({ i, from: P1[i], chain, gene: g });
    }
    return { child, steps, map };
  }

  function swapMutate(ch, i, j) { const m = ch.slice(); [m[i], m[j]] = [m[j], m[i]]; return m; }

  class Solver {
    /* opt: N, Mgen, cp, mp0, RLg, Rc, seed,
            cluster: 'none' | '3d' | 'std'   (không phân cụm / 3D AP Eq.49 / STD-AP)
            init: 'random' | 'paper' | 'polar', levels: 1 | 2, ls: true/false (tìm kiếm cục bộ) */
    constructor(I, opt) {
      this.I = I;
      this.o = Object.assign({ N: 100, Mgen: 150, cp: 0.9, mp0: 0.05, RLg: 15, Rc: 5, seed: 43,
        cluster: 'std', init: 'polar', levels: 2, ls: true }, opt || {});
      this.rnd = V.rng(this.o.seed);
      this.gen = 0;
      this.history = [];
      this.evals = 0;
      this.lsCount = 0;
    }

    evaluate(chrom) { this.evals++; return V.evaluate(this.I, chrom, this.cc); }

    setup() {
      const { I, o } = this;
      if (o.cluster !== 'none') {
        this.cl = V.AP.clusterInstance(I, o.cluster);
        this.cc = this.cl.custCluster;
      } else { this.cl = null; this.cc = null; }
      const chroms = this.initPop();
      this.pop = envSelect(chroms.map(c => this.evaluate(c)), o.N);
      this.initial = this.pop.map(s => ({ TOC: s.TOC, NV: s.NV }));
      this.gbest = this.bestOf(this.pop);
      this.stag = 0;
      this.maxD = 0;
      for (const a of I.ids) for (const b of I.ids) if (a !== b) this.maxD = Math.max(this.maxD, I.dist(a, b));
      this.history.push({ gen: 0, best: this.gbest.TOC, nv: this.gbest.NV, avg: this.avg() });
      return this;
    }

    bestOf(pop) { return pop.reduce((b, s) => (s.TOC < b.TOC || (s.TOC === b.TOC && s.NV < b.NV) ? s : b)); }
    avg() { return this.pop.reduce((s, x) => s + x.TOC, 0) / this.pop.length; }

    blocks(key) {
      return this.o.levels >= 2 ? this.cl.sub.get(key).map(b => b.slice()) : [this.cl.clusters.get(key).slice()];
    }

    initPop() {
      const { I, o, rnd } = this, N = o.N, pop = [];
      if (!this.cl || o.init === 'random') {
        for (let p = 0; p < N; p++) pop.push(rnd.shuffle(I.ids.slice()));
        return pop;
      }
      const keys = Array.from(this.cl.clusters.keys());
      if (o.init === 'paper') {   // Table 7: xáo trộn thứ tự cụm và thứ tự khách trong cụm
        for (let p = 0; p < N; p++) {
          const ch = [];
          for (const k of rnd.shuffle(keys.slice())) {
            const bl = this.blocks(k);
            rnd.shuffle(bl);
            for (const b of bl) ch.push(...rnd.shuffle(b));
          }
          pop.push(ch);
        }
        return pop;
      }
      // Quét góc cực đa chiến lược (P7)-(P8): 50% quét vòng, 30% theo cửa sổ thời gian, 20% xáo trộn
      const cx = I.depots.reduce((s, d) => s + d.x, 0) / I.nd, cy = I.depots.reduce((s, d) => s + d.y, 0) / I.nd;
      const ang = id => Math.atan2(I.nodes[id].y - cy, I.nodes[id].x - cx);
      const cAng = ids => Math.atan2(ids.reduce((s, i) => s + I.nodes[i].y, 0) / ids.length - cy,
        ids.reduce((s, i) => s + I.nodes[i].x, 0) / ids.length - cx);
      const sortedKeys = keys.slice().sort((a, b) => cAng(this.cl.clusters.get(a)) - cAng(this.cl.clusters.get(b)));
      const half = Math.floor(N * 0.5), eighty = Math.floor(N * 0.8);
      for (let p = 0; p < N; p++) {
        let ks = sortedKeys.slice();
        if (p > 0 && p < half) {
          const s = rnd.int(ks.length);
          ks = ks.slice(s).concat(ks.slice(0, s));
          if (rnd() < 0.5) ks.reverse();
        }
        const ch = [];
        for (const k of ks) {
          let bl = this.blocks(k);
          if (o.levels >= 2) bl.sort((a, b) => cAng(a) - cAng(b));
          for (let b of bl) {
            if (b.length > 1) {
              b.sort((x, y) => ang(x) - ang(y));
              if (p > 0 && p < half) {
                const s = rnd.int(b.length);
                b = b.slice(s).concat(b.slice(0, s));
                if (rnd() < 0.5) b.reverse();
              } else if (p >= half && p < eighty) {
                b.sort((x, y) => I.nodes[x].l - I.nodes[y].l || I.nodes[x].r - I.nodes[y].r);
                if (rnd() < 0.5) { const s = rnd.int(b.length); b = b.slice(s).concat(b.slice(0, s)); }
              } else if (p >= eighty) rnd.shuffle(b);
            }
            ch.push(...b);
          }
        }
        pop.push(ch);
      }
      return pop;
    }

    tournament(fit) {
      const [i, j] = this.rnd.sample2(this.pop.length);
      if (fit[i] > fit[j]) return this.pop[i];
      if (fit[j] > fit[i]) return this.pop[j];
      return this.rnd() < 0.5 ? this.pop[i] : this.pop[j];
    }

    crossover(p1, p2) {
      if (this.rnd() > this.o.cp || p1.length < 2) return [p1.slice(), p2.slice()];
      let [a, b] = this.rnd.sample2(p1.length);
      if (a > b) [a, b] = [b, a];
      return [pmx(p2, p1, a, b).child, pmx(p1, p2, a, b).child];
    }

    mutate(ch, mp) {
      if (ch.length < 2 || this.rnd() >= mp) return ch;
      const [i, j] = this.rnd.sample2(ch.length);
      return swapMutate(ch, i, j);
    }

    // Table 9, Eq. (56): gỡ R_c khách giống nhau nhất rồi chèn lại vào vị trí làm TOC nhỏ nhất
    destroyRepair(sol) {
      const { I, rnd } = this, chrom = sol.chrom;
      const k = Math.min(this.o.Rc, chrom.length);
      if (k <= 1) return sol;
      const pivot = chrom[rnd.int(chrom.length)];
      const routeOf = {};
      sol.routes.forEach((r, ri) => r.ids.forEach(id => { routeOf[id] = ri; }));
      const sims = chrom.filter(c => c !== pivot).map(c => {
        const x = routeOf[c] === routeOf[pivot] ? 1 : 0;
        return [c, 1 / Math.max(x + I.dist(pivot, c) / (this.maxD || 1), 1e-6)];
      }).sort((a, b) => b[1] - a[1]);
      const removed = [pivot].concat(sims.slice(0, k - 1).map(s => s[0]));
      const rs = new Set(removed);
      let best = chrom.filter(c => !rs.has(c));
      const keyOf = id => (this.cc && this.cc[id] ? this.cc[id].join(',') : null);
      for (const rem of removed) {
        const key = keyOf(rem);
        const positions = key !== null
          ? best.map((c, i) => (keyOf(c) === key ? i : -1)).filter(i => i >= 0).concat([best.length])
          : Array.from({ length: best.length + 1 }, (_, i) => i);
        let bp = positions[positions.length - 1], bt = Infinity;
        for (const pos of positions) {
          const cand = best.slice(0, pos).concat([rem], best.slice(pos));
          const t = this.evaluate(cand).TOC;
          if (t < bt - 1e-12) { bt = t; bp = pos; }
        }
        best.splice(bp, 0, rem);
      }
      const ng = this.evaluate(best);
      return ng.TOC < sol.TOC - 1e-9 ? ng : sol;
    }

    // Một thế hệ (Fig. 2): chọn lọc -> PMX -> đột biến -> gộp P∪F -> (tìm kiếm cục bộ khi g_best kẹt R_Lg thế hệ)
    step() {
      const { o } = this, N = o.N;
      this.gen++;
      const mp = Math.max(0, o.mp0 * (1 - this.gen / Math.max(o.Mgen, 1)));   // (G4)
      const fit = fitness(this.pop);
      const parents = Array.from({ length: N }, () => this.tournament(fit));
      const off = [];
      for (let k = 0; k < N; k += 2) {
        const [c1, c2] = this.crossover(parents[k].chrom, parents[(k + 1) % N].chrom);
        off.push(this.evaluate(this.mutate(c1, mp)), this.evaluate(this.mutate(c2, mp)));
      }
      this.pop = envSelect(this.pop.concat(off.slice(0, N)), N);
      const cur = this.bestOf(this.pop);
      let ls = false;
      if (cur.TOC < this.gbest.TOC - 1e-9) { this.gbest = cur; this.stag = 0; } else this.stag++;
      if (o.ls && this.stag >= o.RLg) {
        ls = true; this.lsCount++;
        const ng = this.destroyRepair(this.gbest);
        if (ng.TOC < this.gbest.TOC - 1e-9) {
          this.gbest = ng;
          let w = 0;
          this.pop.forEach((s, i) => { const W = this.pop[w]; if (s.rank > W.rank || (s.rank === W.rank && s.cd < W.cd)) w = i; });
          this.pop[w] = ng;
        }
        this.stag = 0;
      }
      this.history.push({ gen: this.gen, best: this.gbest.TOC, nv: this.gbest.NV, avg: this.avg(), mp, ls });
      return { gen: this.gen, mp, ls };
    }

    get done() { return this.gen >= this.o.Mgen; }
    front() { return ndSort(this.pop.slice())[0]; }
    result() { const f = this.front(); return { best: this.bestOf(f.concat([this.gbest])), front: f }; }
  }

  root.VRP = Object.assign(root.VRP || {}, { GA: { dominates, ndSort, crowding, envSelect, fitness, pmx, swapMutate, Solver } });
  if (typeof module !== 'undefined' && module.exports) module.exports = { dominates, ndSort, crowding, envSelect, fitness, pmx, swapMutate, Solver };
})(typeof window !== 'undefined' ? window : globalThis);
