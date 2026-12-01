/* week.js v1 - "Biểu đồ nhân sự" (Admin) trong tab Lịch làm/Đăng ký nghỉ của Mini App WAP. Nạp sau leave.js.
   Dùng: S, api, esc, seg, toast, tap, haptic, render, $, lvSheet */
const WC = { week: "", d: null, loading: false, err: false, f: "ALL", dv: "shift", day: 0, grp: "ALL" };
const WC_WD = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const WC_WDL = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
const WC_KL = { am: "Ca sáng", pm: "Ca chiều", sp: "Ca gãy", hf: "Phép nửa ngày", ab: "Phép, bù, vắng", of: "OFF" };
const WC_KC = { am: "#2E9E5B", pm: "#C98A00", sp: "#3B7DD8", hf: "#B3281D", ab: "#B8860B", of: "#D9483B" };
const WC_COL = { work: "#3F9D5F", abs: "#E3A826", off: "#D9483B" };
const WC_G = { g: [127, 194, 148], y: [246, 221, 140], r: [232, 130, 111] };

async function wcLoad(week) {
  WC.loading = true; WC.err = false;
  try {
    const r = await api("leaveWeekStats", { week: week === undefined ? WC.week : week });
    if (r.ok) { WC.d = r.data; WC.week = r.data.week; } else { WC.err = true; toast(r.message || "Lỗi tải dữ liệu"); }
  } catch (e) { WC.err = true; if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  WC.loading = false; render();
}
function wcWeek(w) { tap(); WC.d = null; wcLoad(w); render(); }
function wcFilter(f) { tap(); WC.f = f; render(); }

function wcMix(a, b, t) { return a.map(function (x, i) { return Math.round(x + (b[i] - x) * t); }); }
/* t = 0 xanh, 0.5 vàng, 1 đỏ */
function wcCol(t) {
  const c = t < 0.5 ? wcMix(WC_G.g, WC_G.y, t * 2) : wcMix(WC_G.y, WC_G.r, (t - 0.5) * 2);
  return "rgb(" + c.join(",") + ")";
}
/* Đếm 1 ngày cho danh sách người */
function wcCount(list, i) {
  const c = { w: 0, m: 0, p: 0, off: 0, abs: 0 };
  list.forEach(function (x) {
    const e = x.d[i]; if (!e) return;
    if (e[0] === "of") c.off++; else if (e[0] === "ab") c.abs++;
    else { c.w++; if (e[2]) c.m++; if (e[3]) c.p++; }
  });
  return c;
}
function wcPeople(code) {
  const d = WC.d;
  return code === "ALL" ? d.people : d.people.filter(function (x) { return x.g === code; });
}
function wcDm(monday, i) {
  const p = monday.split("-"), dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + i));
  return ("0" + dt.getUTCDate()).slice(-2) + "/" + ("0" + (dt.getUTCMonth() + 1)).slice(-2);
}

/* ---- Màn chính ---- */
function wcView() {
  if (!WC.d && !WC.loading && !WC.err) wcLoad();
  const d = WC.d;
  if (!d) return WC.err ? '<div class="empty"><b>Không tải được</b>Đổi tab rồi quay lại để thử lại.</div>' : '<div class="grp"><div class="cell"><div class="txt"><div class="sk" style="width:60%"></div></div></div></div>';
  if (!S.seg.wc) S.seg.wc = "chart";
  let h = '<div style="display:flex;align-items:center;justify-content:space-between;margin:0 16px 10px">' +
    '<button class="chip" style="min-height:38px;padding:6px 14px" onclick="wcWeek(\'' + d.prev + '\')">‹</button>' +
    '<div style="text-align:center"><div style="font-size:15px;font-weight:600">Tuần ' + esc(d.label) + '</div>' +
    (d.week !== d.thisWeek ? '<button style="border:none;background:none;color:var(--blue);font-size:13px" onclick="wcWeek(\'' + d.thisWeek + '\')">Về tuần này</button>' : '<div style="font-size:12px;color:var(--sub)">Tuần này</div>') + '</div>' +
    '<button class="chip" style="min-height:38px;padding:6px 14px" onclick="wcWeek(\'' + d.next + '\')">›</button></div>';
  if (!d.people.length) return h + '<div class="empty"><b>Chưa có lịch tuần này</b>Chọn tuần khác bằng mũi tên.</div>';
  const fl = [{ k: "ALL", t: "Cả siêu thị" }].concat(d.groups.map(function (g) { return { k: g.code, t: g.short }; }));
  h += '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:0 16px 12px">' + fl.map(function (x) {
    return '<button class="chip ' + (WC.f === x.k ? "on" : "") + '" style="min-height:36px;padding:6px 12px;font-size:13px" onclick="wcFilter(\'' + x.k + '\')">' + esc(x.t) + '</button>';
  }).join("") + '</div>';
  h += seg("wc", [{ k: "chart", label: "Biểu đồ" }, { k: "all", label: "Cả ngày" }, { k: "am", label: "Ca sáng" }, { k: "pm", label: "Ca chiều" }]);
  const v = S.seg.wc;
  h += v === "chart" ? wcChart() : wcMatrix(v);
  h += '<div class="ft">Bấm vào cột hoặc ô để xem chi tiết ngày đó. Ca gãy tính cả sáng và chiều. Phép nửa ngày tính là đi làm.</div>';
  return h;
}

/* ---- Biểu đồ cột chồng ---- */
function wcChart() {
  const d = WC.d, list = wcPeople(WC.f);
  const t = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return wcCount(list, i); });
  const work = t.map(function (x) { return x.w; });
  const mn = Math.min.apply(null, work), mx = Math.max.apply(null, work);
  const avg = work.reduce(function (a, b) { return a + b; }, 0) / 7;
  const avgTxt = avg.toFixed(1).replace(".", ",");
  const kpi = function (a, b, c) { return '<div style="flex:1;background:var(--card);border-radius:12px;padding:8px 10px"><div style="font-size:11px;color:var(--sub)">' + a + '</div><div style="font-size:14px;font-weight:700;color:' + c + '">' + b + '</div></div>'; };
  let h = '<div style="display:flex;gap:8px;margin:0 16px 12px">' +
    kpi("Thấp nhất", WC_WD[work.indexOf(mn)] + " · " + mn, "#B3281D") + kpi("Cao nhất", WC_WD[work.indexOf(mx)] + " · " + mx, "#2E7D4B") + kpi("Trung bình", avgTxt, "var(--text,#111)") + '</div>';
  const W = 340, base = 190, H = 150, x0 = 6, cw = (W - x0 * 2) / 7, bw = 32;
  const maxTot = Math.max.apply(null, t.map(function (x) { return x.w + x.abs + x.off; })) || 1, u = H / maxTot;
  let s = '<svg viewBox="0 0 ' + W + ' 250" style="width:100%;display:block">';
  t.forEach(function (x, i) {
    const bx = x0 + i * cw + (cw - bw) / 2;
    let y = base;
    let g = '<g onclick="wcDay(' + i + ',\'' + WC.f + '\')" style="cursor:pointer"><rect x="' + (x0 + i * cw) + '" y="10" width="' + cw + '" height="' + (base - 10 + 52) + '" fill="transparent"/>';
    [["w", WC_COL.work, "#fff"], ["abs", WC_COL.abs, "#3B2A00"], ["off", WC_COL.off, "#fff"]].forEach(function (sg) {
      const n = x[sg[0]]; if (!n) return;
      const hh = Math.max(1, Math.round(n * u)); y -= hh;
      g += '<rect x="' + bx + '" y="' + y + '" width="' + bw + '" height="' + hh + '" fill="' + sg[1] + '"/>';
      if (hh >= 11) g += '<text x="' + (bx + bw / 2) + '" y="' + (y + hh / 2 + 3.5) + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + sg[2] + '">' + n + '</text>';
    });
    if (mn !== mx && i === work.indexOf(mn)) g += '<text x="' + (bx + bw / 2) + '" y="' + (y - 4) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#B3281D">thấp nhất</text>';
    if (mn !== mx && i === work.indexOf(mx)) g += '<text x="' + (bx + bw / 2) + '" y="' + (y - 4) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#2E7D4B">cao nhất</text>';
    const cx = x0 + i * cw + cw / 2;
    g += '<text x="' + cx + '" y="' + (base + 16) + '" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">' + WC_WD[i] + '</text>' +
      '<text x="' + cx + '" y="' + (base + 29) + '" text-anchor="middle" font-size="9" fill="#8a8a8e">' + wcDm(d.week, i) + '</text>' +
      '<text x="' + cx + '" y="' + (base + 43) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#2E7D4B">làm ' + x.w + '</text>' +
      '<text x="' + cx + '" y="' + (base + 55) + '" text-anchor="middle" font-size="9" fill="#B8860B">phép/bù ' + x.abs + '</text>' +
      '<text x="' + cx + '" y="' + (base + 67) + '" text-anchor="middle" font-size="9" fill="#D9483B">OFF ' + x.off + '</text></g>';
    s += g;
  });
  const ay = base - avg * u;
  s += '<line x1="' + x0 + '" x2="' + (W - 2) + '" y1="' + ay + '" y2="' + ay + '" stroke="#555" stroke-width="0.8" stroke-dasharray="4 3"/>' +
    '<text x="' + (W - 2) + '" y="' + (ay - 3) + '" text-anchor="end" font-size="9" font-weight="700" fill="#555">TB ' + avgTxt + '</text></svg>';
  h += '<div class="grp"><div class="blk" style="padding:10px 8px 4px">' + s +
    '<div style="display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11px;color:var(--sub);padding:2px 8px 8px">' +
    '<span><i style="display:inline-block;width:9px;height:9px;background:' + WC_COL.work + ';margin-right:4px"></i>Đi làm (gồm phép nửa ca)</span>' +
    '<span><i style="display:inline-block;width:9px;height:9px;background:' + WC_COL.abs + ';margin-right:4px"></i>Phép, bù, vắng khác</span>' +
    '<span><i style="display:inline-block;width:9px;height:9px;background:' + WC_COL.off + ';margin-right:4px"></i>OFF</span></div></div></div>';
  return h;
}

/* ---- Ma trận: mode all | am | pm ---- */
function wcMatrix(mode) {
  const d = WC.d, all = mode === "all";
  const rows = [];
  if (WC.f === "ALL") {
    d.groups.forEach(function (g) { rows.push({ code: g.code, label: g.label, list: wcPeople(g.code) }); });
    rows.push({ code: "ALL", label: "Cả siêu thị", list: d.people, tot: true });
  } else {
    const g = d.groups.filter(function (x) { return x.code === WC.f; })[0];
    rows.push({ code: WC.f, label: g ? g.label : WC.f, list: wcPeople(WC.f) });
  }
  let h = '<div style="display:flex;align-items:center;gap:6px;margin:0 16px 8px;font-size:11px;color:var(--sub)"><span>' + (all ? "Nghỉ ít" : "Ít người") + '</span>' +
    [0, 1, 2, 3, 4, 5].map(function (i) { return '<i style="width:16px;height:8px;background:' + wcCol(all ? i / 5 : 1 - i / 5) + '"></i>'; }).join("") + '<span>' + (all ? "Nghỉ nhiều" : "Nhiều người") + '</span></div>';
  const gt = "grid-template-columns:62px repeat(7,minmax(0,1fr)) 58px";
  h += '<div class="grp"><div class="blk" style="padding:10px 8px">' +
    '<div style="display:grid;' + gt + ';gap:3px;font-size:10px;font-weight:700;color:var(--sub);text-align:center;margin-bottom:4px"><span></span>' +
    WC_WD.map(function (x) { return '<span>' + x + '</span>'; }).join("") + '<span>' + (all ? "Nghỉ nhiều nhất" : "Thấp nhất") + '</span></div>';
  rows.forEach(function (r) {
    const cs = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return wcCount(r.list, i); });
    const main = cs.map(function (c) { return all ? c.w : (mode === "am" ? c.m : c.p); });
    const away = cs.map(function (c) { return c.off + c.abs; });
    const key = all ? away : main;
    const mn = Math.min.apply(null, key), mx = Math.max.apply(null, key);
    h += '<div style="display:grid;' + gt + ';gap:3px;align-items:center;margin-bottom:3px"><div style="font-size:11px;font-weight:700;line-height:1.15;word-break:break-word">' + esc(r.label) + '</div>';
    cs.forEach(function (c, i) {
      const tt = mx === mn ? 0.5 : (key[i] - mn) / (mx - mn);
      const hot = mx !== mn && (all ? key[i] === mx : key[i] === mn);
      h += '<button onclick="wcDay(' + i + ',\'' + r.code + '\')" style="border:' + (hot ? "1.5px solid #B3281D" : "none") + ';border-radius:7px;background:' + wcCol(all ? tt : 1 - tt) + ';color:#1B2A3A;height:34px;padding:0;line-height:1.05">' +
        '<div style="font-size:13px;font-weight:700">' + main[i] + '</div>' + (all && away[i] > 0 ? '<div style="font-size:8px;color:#8A2A20">nghỉ ' + away[i] + '</div>' : '') + '</button>';
    });
    h += '<div style="font-size:10px;font-weight:700;color:#B3281D;text-align:center;line-height:1.15">' + (mx === mn ? "đều" : (all ? WC_WD[away.indexOf(mx)] + " · nghỉ " + mx : WC_WD[main.indexOf(mn)] + " · " + mn)) + '</div></div>';
  });
  h += '</div></div>';
  return h;
}

/* ---- Chi tiết 1 ngày ---- */
function wcDay(i, code) { tap(); WC.day = i; WC.grp = code; wcDetail(); }
function wcDv(k) { tap(); WC.dv = k; wcDetail(); }
function wcDetail() {
  const d = WC.d, i = WC.day, code = WC.grp;
  const g = d.groups.filter(function (x) { return x.code === code; })[0];
  const title = WC_WDL[i] + " · " + wcDm(d.week, i) + " · " + (code === "ALL" ? "Cả siêu thị" : (g ? g.short : code));
  const gname = {}; d.groups.forEach(function (x) { gname[x.code] = x.short; });
  const list = wcPeople(code).filter(function (x) { return x.d[i]; });
  const c = wcCount(wcPeople(code), i);
  let h = '<div class="subt" style="padding-bottom:8px">Đi làm ' + c.w + ' · sáng ' + c.m + ' · chiều ' + c.p + ' · nghỉ ' + (c.off + c.abs) + '</div>';
  h += '<div class="chips two" style="margin-bottom:10px"><button class="chip ' + (WC.dv === "shift" ? "on" : "") + '" onclick="wcDv(\'shift\')">Theo ca</button><button class="chip ' + (WC.dv === "person" ? "on" : "") + '" onclick="wcDv(\'person\')">Theo người</button></div>';
  const item = function (x, showKind) {
    const e = x.d[i];
    return '<div class="cell"><div class="txt"><div class="t">' + esc(x.n) + '</div><div class="s wrap">' + esc(e[1]) + (code === "ALL" ? " · " + esc(gname[x.g] || x.g) : "") + '</div></div>' +
      (showKind ? '<span class="r" style="color:' + WC_KC[e[0]] + '">' + esc(WC_KL[e[0]]) + '</span>' : '') + '</div>';
  };
  if (WC.dv === "shift") {
    ["am", "pm", "sp", "hf", "ab", "of"].forEach(function (k) {
      const l = list.filter(function (x) { return x.d[i][0] === k; });
      if (!l.length) return;
      h += '<div class="hd" style="color:' + WC_KC[k] + '">' + WC_KL[k] + ' (' + l.length + ')' + (k === "sp" ? " · tính cả sáng và chiều" : "") + '</div><div class="grp">' + l.map(function (x) { return item(x, false); }).join("") + '</div>';
    });
  } else {
    h += '<div class="grp">' + list.map(function (x) { return item(x, true); }).join("") + '</div>';
  }
  if (!list.length) h += '<div class="empty"><b>Không có dữ liệu</b></div>';
  h += '<div class="grp"><button class="btn plain wide" onclick="closeLayer()">Đóng</button></div>';
  lvSheet(esc(title), h);
}
