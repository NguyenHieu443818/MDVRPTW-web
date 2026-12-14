/* Ví dụ 6 khách dùng xuyên suốt (CO_SO_LY_THUYET.md, Mục 2.5): đơn vị km, giờ; sức chứa 10, vận tốc 30 km/h. */
window.DATA = window.DATA || {};
DATA.viDuNho = {
  name: 'Ví dụ 6 khách', key: 'vi_du_nho', cap: 10, speed: 30,
  depots: [
    { id: 0, sid: 'D', t: 'D', x: 0, y: 0, l: 0, r: null },
    { id: 1, sid: 'P', t: 'P', x: 12, y: 0, l: 0, r: null },
  ],
  customers: [
    { id: 2, sid: 'K1', x: 3, y: 4, q: 4, p: 0, l: 8.25, r: 8.75 },
    { id: 3, sid: 'K2', x: 6, y: 8, q: 3, p: 0, l: 8 + 20 / 60, r: 8 + 50 / 60 },
    { id: 4, sid: 'K3', x: 3, y: -4, q: 6, p: 0, l: 8, r: 8 + 20 / 60 },
    { id: 5, sid: 'K4', x: 15, y: -4, q: 0, p: 5, l: 8, r: 8.5 },
    { id: 6, sid: 'K5', x: 12, y: -8, q: 0, p: 4, l: 8.75, r: 9 },
    { id: 7, sid: 'K6', x: 9, y: 4, q: 0, p: 3, l: 8 + 35 / 60, r: 9 },
  ],
};
