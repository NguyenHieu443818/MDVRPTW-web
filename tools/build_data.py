#!/usr/bin/env python3
"""Sinh dữ liệu cho web từ dự án MDVRPTW (chỉ dùng thư viện chuẩn).

Cách dùng:
    python3 tools/build_data.py ../MDVRPTW/std_ap_solver

Đầu ra (ghi vào data/ dưới dạng script để trang mở được cả khi không có máy chủ):
    data/instances.js  30 bài toán của bài báo, đã bỏ khách động (giống Config.static_only=True)
    data/results.js    kết quả 8 thuật toán x 30 bài toán (seed 43) + tuyến của từng lời giải
"""

from __future__ import annotations

import csv
import json
import re
import sys
from pathlib import Path

# 8 thuật toán trình bày trong báo cáo (khóa trong results.csv -> tên hiển thị)
VARIANTS = [
    ("std_ap_polar_L2", "STD-AP-ANSGA-II (2 tầng)"),
    ("std_ap_polar_L1", "STD-AP-ANSGA-II (1 tầng)"),
    ("3d_ap_paper_L1", "3DAPANSGA-II (gốc)"),
    ("moaco", "MOACO"),
    ("mopso", "MOPSO"),
    ("moea", "MOEA"),
    ("moga", "MOGA"),
    ("moead_ts", "MOEA/D-TS"),
]


def f(v: str | None) -> float:
    try:
        return float(v or 0.0)
    except ValueError:
        return 0.0


def load_instance(path: Path) -> dict:
    """Bám đúng models.Instance._load_cordeau_benchmark với static_only=True."""
    with open(path, encoding="utf-8-sig") as fh:
        rows = list(csv.DictReader(fh))
    depots = []
    for r in rows:
        dc, pc = f(r.get("DCs")), f(r.get("PCs"))
        dq, pq = f(r.get("Delivery demands")), f(r.get("Picku up demands") or r.get("Pickup demands"))
        if dq == 0 and pq == 0 and (dc >= 1000 or pc >= 1000):
            is_dd = dc >= 1000
            left = r.get("Time windows left D" if is_dd else "Time windows left P")
            right = r.get("Time windows right D" if is_dd else "Time windows right P")
            rf = f(right) / 60.0
            depots.append({
                "id": len(depots), "sid": r["Nodes"].strip(), "t": "D" if is_dd else "P",
                "x": f(r["X"]), "y": f(r["Y"]),
                "l": f(left) / 60.0, "r": rf if rf > 0 else None,
            })
    customers = []
    nid = len(depots)
    for r in rows[len(depots):]:
        dq, pq = f(r.get("Delivery demands")), f(r.get("Picku up demands") or r.get("Pickup demands"))
        known = f(r.get("Known time"))
        if pq > 0 and known > 0:  # khách động -> bỏ
            continue
        rd, dd = f(r.get("Time windows left D")) / 60.0, f(r.get("Time windows right D")) / 60.0
        rp, dp = f(r.get("Time windows left P")) / 60.0, f(r.get("Time windows right P")) / 60.0
        if dq > 0:
            lo, hi = rd, dd
        else:
            lo, hi = (rp if rp > 0 else rd), (dp if dp > 0 else dd)
        customers.append({
            "id": nid, "sid": r["Nodes"].strip(), "x": f(r["X"]), "y": f(r["Y"]),
            "q": dq, "p": pq, "l": lo, "r": hi,
        })
        nid += 1
    return {"depots": depots, "customers": customers}


SOL_LINE = re.compile(r"Vehicle \d+ \(Depot (\d+) -> (\d+)\): ([\d >-]+) \|")


def load_solution(path: Path) -> list:
    routes = []
    for line in path.read_text(encoding="utf-8").splitlines():
        m = SOL_LINE.match(line)
        if m:
            routes.append([int(m.group(1)), int(m.group(2)), [int(x) for x in m.group(3).split("->")]])
    return routes


def main() -> None:
    src = Path(sys.argv[1] if len(sys.argv) > 1 else "../MDVRPTW/std_ap_solver").resolve()
    out = Path(__file__).resolve().parent.parent / "data"

    instances = {}
    for p in sorted((src / "data" / "benchmark").glob("*.csv")):
        num = int(p.name.split()[0])
        inst = load_instance(p)
        inst["name"] = f"Bài toán {num}"
        inst["key"] = f"Instance_{num}"
        instances[num] = inst
    inst_list = [instances[k] for k in sorted(instances)]

    res_rows = {}
    with open(src / "output" / "exp_benchmark" / "results.csv", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            res_rows[(r["instance"], r["variant"])] = r
    results = []
    sol_dir = src / "output" / "exp_benchmark" / "solutions"
    for inst in inst_list:
        rec = {"key": inst["key"], "n": len(inst["customers"]), "nd": len(inst["depots"]), "algos": {}}
        for var, _ in VARIANTS:
            r = res_rows[(inst["key"], var)]
            rec["algos"][var] = {
                "TOC": round(f(r["TOC"]), 2), "NV": int(f(r["NV"])), "TD": round(f(r["TD"]), 2),
                "TC": round(f(r["TC"]), 2), "PC": round(f(r["PC"]), 2), "MC": round(f(r["MC"]), 2),
                "CT": round(f(r["CT"]), 2),
                "routes": load_solution(sol_dir / f"{inst['key']}_{var}.sol"),
            }
        results.append(rec)

    meta = {"variants": [{"key": k, "name": n} for k, n in VARIANTS], "seed": 43}
    (out / "instances.js").write_text(
        "window.DATA=window.DATA||{};DATA.instances=" + json.dumps(inst_list, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    (out / "results.js").write_text(
        "window.DATA=window.DATA||{};DATA.resultsMeta=" + json.dumps(meta, ensure_ascii=False) + ";DATA.results="
        + json.dumps(results, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print(f"{len(inst_list)} bài toán, {len(results) * len(VARIANTS)} lời giải -> {out}")


if __name__ == "__main__":
    main()
