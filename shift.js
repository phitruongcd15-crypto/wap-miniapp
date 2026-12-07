/* shift.js v1 - Đổi ca (4 loại đơn) trong tab "Đăng ký nghỉ" của Mini App WAP. Nạp sau leave.js.
   Dùng: S, api, esc, row, toast, tap, haptic, render, closeLayer, $, lvSheet, lvConfirm, lvWait, lvClose */
const SH = { d: null, loading: false, err: false, f: null, prev: null, prevErr: "", pool: null, seq: 0, busy: false, pend: null, pendLoading: false, pendErr: false, sel: {} };
const SH_RK = { late: "Đi làm muộn", private: "Việc riêng", other: "Khác" };
const SH_ST_TONE = { WAIT_PARTNER: "orange", WAIT: "orange", APPROVED: "green", REJECTED: "red", CANCELED: "" };
const SH_LV = { r: ["rgba(255,59,48,.14)", "var(--red)", "🔴"], w: ["rgba(255,149,0,.15)", "var(--orange)", "🟠"], i: ["rgba(0,122,255,.12)", "var(--blue)", "ℹ️"] };

async function shLoad() {
  SH.loading = true; SH.err = false;
  try {
    const r = await api("leaveShiftInit", {});
    if (r.ok) SH.d = r.data; else { SH.err = true; toast(r.message || "Lỗi tải dữ liệu"); }
  } catch (e) { SH.err = true; if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  SH.loading = false; render();
}
async function shLoadPend() {
  SH.pendLoading = true; SH.pendErr = false;
  try {
    const r = await api("leaveShiftList", {});
    if (r.ok) { SH.pend = r.data || []; SH.sel = {}; } else { SH.pendErr = true; toast(r.message || "Lỗi"); }
  } catch (e) { SH.pendErr = true; if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  SH.pendLoading = false; render();
}

/* ---- Màn chính ---- */
function shView() {
  if (!SH.d && !SH.loading && !SH.err) shLoad();
  const d = SH.d;
  if (!d) return SH.err ? '<div class="empty"><b>Không tải được</b>Đổi tab rồi quay lại để thử lại.</div>' : '<div class="grp"><div class="cell"><div class="txt"><div class="sk" style="width:60%"></div></div></div></div>';
  if (!d.block) return '<div class="empty"><b>Chưa có khối</b>Bạn chưa được xếp vào khối nào. Nhờ Admin kiểm tra mã nhân viên.</div>';
  let h = '<div class="subt">Khối ' + esc(d.block.name) + (d.testMode ? " · lịch thử" : "") + '</div>';
  if (d.incoming.length) {
    h += '<div class="hd">Chờ bạn đồng ý</div><div class="grp">' + d.incoming.map(function (x, i) {
      return row({ title: x.name + " · " + x.label, sub: x.desc, right: "Trả lời", tone: "orange", wrap: true, onclick: "shIncoming(" + i + ")" });
    }).join("") + '</div>';
  }
  h += '<div class="hd">Tạo đơn đổi ca</div><div class="grp">' +
    row({ title: "Đổi ca trong ngày", sub: "Chọn ca khác của khối, sớm hơn hoặc muộn hơn", onclick: "shStart('DAY')" }) +
    row({ title: "Xin vắng mặt", sub: "Có lịch làm nhưng xin OFF, phép, bù", right: "Ảnh hưởng vận hành", tone: "red", onclick: "shStart('ABSENT')" }) +
    row({ title: "Đổi ngày của mình", sub: "Hai ngày trong cùng một tuần", onclick: "shStart('SELF')" }) +
    row({ title: "Đổi ca với đồng nghiệp", sub: "Cùng quầy hoặc khối, bạn kia đồng ý trước", onclick: "shStart('SWAP')" }) + '</div>';
  h += '<div class="ft">Từ đơn thứ 4 trong tuần, đơn sẽ có cảnh báo gửi tới người duyệt. Đơn qua cấp duyệt như đăng ký nghỉ.</div>';
  if (d.mine.length) {
    h += '<div class="hd">Đơn của tôi</div><div class="grp">' + d.mine.map(function (x, i) {
      return row({ title: x.typeLabel + " · " + x.label, sub: x.desc + (x.waiting ? " · chờ " + x.waiting : ""), right: x.statusLabel, tone: SH_ST_TONE[x.status] || "", wrap: true, onclick: "shMine(" + i + ")" });
    }).join("") + '</div>';
  }
  return h;
}

/* ---- Form ---- */
function shStart(type) {
  tap();
  SH.f = { type: type, date: "", date2: "", absKind: "", newStart: "", newShift: "", reasonKey: "", reason: "", partnerId: "" };
  SH.prev = null; SH.prevErr = ""; SH.pool = null;
  shSheet();
}
const SH_TITLE = { DAY: "Đổi ca trong ngày", LATE: "Đi làm muộn hơn", ABSENT: "Xin vắng mặt", SELF: "Đổi ngày của mình", SWAP: "Đổi ca với đồng nghiệp" };
function shMin(t) { const m = String(t || "").match(/(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; }
function shHm(x) { return (x < 600 ? "0" : "") + Math.floor(x / 60) + ":" + (x % 60 < 10 ? "0" : "") + (x % 60); }
function shDay(date) { return SH.d.days.filter(function (x) { return x.date === date; })[0] || null; }
function shChips(items, cur, fn) {
  return '<div class="chips">' + items.map(function (it) { return '<button class="chip ' + (cur === it.k ? "on" : "") + '" onclick="' + fn + "('" + esc(it.k) + "')" + '">' + esc(it.t) + '</button>'; }).join("") + '</div>';
}
function shBanner(lv, msg) { const c = SH_LV[lv]; return '<div class="errbox" style="background:' + c[0] + ';color:' + c[1] + '">' + c[2] + ' ' + esc(msg) + '</div>'; }
function shSheet() {
  const f = SH.f, d = SH.d, t = f.type;
  let h = '';
  if (t === "LATE") h += shBanner("w", "Vào muộn làm thiếu người đầu ca của khối. Cân nhắc kỹ trước khi gửi.");
  if (t === "ABSENT") h += shBanner("r", "Vắng mặt làm giảm người vận hành. Chỉ xin khi thật sự cần.");
  const need = function (x) { return t === "DAY" || t === "LATE" || t === "ABSENT" ? x.work : !x.started; };
  const days = d.days.filter(need);
  h += '<div class="hd">' + (t === "SELF" ? "Ngày muốn đổi đi" : "Ngày và ca hiện tại") + '</div>';
  h += days.length ? shChips(days.map(function (x) { return { k: x.date, t: x.label + " · " + x.shift }; }), f.date, "shPick") : '<div class="ft">Không có ngày nào đổi được.</div>';
  const cur = f.date ? shDay(f.date) : null;
  if (cur) {
    if (t === "DAY") {
      const c0 = shMin(cur.shift), lst = ((d.shifts || {})[cur.week] || []).filter(function (s) { return s.trim() !== String(cur.shift).trim(); });
      h += '<div class="hd">Ca mới (các ca của khối)</div>' + (lst.length ? shChips(lst.map(function (s) { return { k: s, t: shShiftLabel(s, c0) }; }), f.newShift, "shSet_newShift") : '<div class="ft">Khối chưa có ca nào khác để chọn.</div>');
      h += '<div class="hd">Lý do (bắt buộc)</div>' + shReasonBox("Ví dụ: tăng ca đầu giờ, hỗ trợ nhận hàng");
    }
    if (t === "LATE") {
      const s0 = shMin(cur.shift);
      h += '<div class="hd">Giờ vào mới</div>' + shChips((cur.started ? [30, 60, 90, 120, 180, 240] : [30, 60, 90, 120]).map(function (m) { return { k: shHm(s0 + m), t: shHm(s0 + m) }; }), f.newStart, "shSet_newStart");
      const items = [{ k: "late", t: SH_RK.late }, { k: "private", t: SH_RK.private }]; items.push({ k: "other", t: SH_RK.other });
      h += '<div class="hd">Lý do</div>' + shChips(items, f.reasonKey, "shSet_reasonKey");
      if (f.reasonKey === "other") h += shReasonBox("Ghi rõ lý do");
    }
    if (t === "ABSENT") {
      h += '<div class="hd">Xin</div>' + shChips(Object.keys(d.abs).map(function (k) { return { k: k, t: d.abs[k] }; }), f.absKind, "shSet_absKind");
      h += '<div class="hd">Lý do (bắt buộc)</div>' + shReasonBox("Ví dụ: đưa con đi khám");
    }
    if (t === "SELF") {
      const wk = cur.week;
      const other = d.days.filter(function (x) { return x.week === wk && x.date !== cur.date && !x.started; });
      h += '<div class="hd">Đổi sang ngày</div>' + (other.length ? shChips(other.map(function (x) { return { k: x.date, t: x.label + " · " + x.shift }; }), f.date2, "shSet_date2") : '<div class="ft">Không còn ngày nào cùng tuần để đổi.</div>');
      h += '<div class="hd">Lý do (bắt buộc)</div>' + shReasonBox("Ví dụ: có lịch khám ngày " + cur.label);
    }
    if (t === "SWAP") {
      h += '<div class="hd">Đổi với (cùng khối ' + esc(d.block.name) + ')</div>';
      if (!SH.pool) h += '<div class="grp"><div class="cell"><div class="txt"><div class="sk" style="width:60%"></div></div></div></div>';
      else if (!SH.pool.length) h += '<div class="ft">Không có đồng nghiệp nào cùng khối có tài khoản WAP.</div>';
      else h += '<div class="grp">' + SH.pool.map(function (x, i) {
        const dis = x.same || x.none;
        return row({ title: (f.partnerId === x.id ? "☑︎ " : "") + x.name, sub: x.none ? "Chưa có lịch ngày này" : (x.same ? "Cùng ca, không cần đổi" : ""), right: x.shift || "", tone: dis ? "" : (f.partnerId === x.id ? "blue" : ""), onclick: dis ? "" : "shSet_partnerId('" + esc(x.id) + "')" });
      }).join("") + '</div>';
      h += '<div class="hd">Lý do (bắt buộc)</div>' + shReasonBox("Ví dụ: đưa con đi học buổi sáng");
    }
  }
  if (SH.prevErr) h += shBanner("r", SH.prevErr);
  if (SH.prev) {
    h += '<div class="grp">' + SH.prev.lines.map(function (l) { return '<div class="blk" style="font-size:15px">' + esc(l) + '</div>'; }).join("") + '</div>';
    if (!SH.prev.warns.length && (t === "SELF" || t === "SWAP")) h += shBanner("i", "Số người mỗi ca vẫn đạt định mức.");
    SH.prev.warns.forEach(function (w) { h += shBanner(w.lv, w.t); });
    h += '<div class="ft" style="text-align:left">' + (SH.prev.waiting ? "Duyệt: " + esc(SH.prev.waiting) + " đồng ý trước, rồi cấp duyệt" : "Đơn đi tới cấp duyệt: giám sát, rồi Admin") + '</div>';
  }
  const lab = { DAY: "Gửi đơn", LATE: "Gửi đơn", ABSENT: "Gửi đơn xin vắng", SELF: "Gửi đơn", SWAP: "Gửi đề nghị" }[t];
  const cls = t === "ABSENT" ? "no" : "pri";
  h += '<div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button><button class="btn ' + cls + '" onclick="shSubmit()"' + (SH.prev && !SH.busy ? "" : " disabled") + '>' + lab + '</button></div>';
  lvSheet(esc(SH_TITLE[t]), h);
}
function shShiftLabel(s, curStart) {
  const m = String(s).match(/\d{1,2}:\d{2}/g) || [];
  const st = shMin(s);
  const kind = m.length > 2 ? "Ca gãy" : (st < 780 ? "Ca sáng" : "Ca chiều");
  const rel = curStart >= 0 && st >= 0 && st !== curStart ? (st < curStart ? " · sớm hơn" : " · muộn hơn") : "";
  return kind + " " + s + rel;
}
function shReasonBox(ph) {
  return '<div class="grp"><textarea class="inp" rows="2" placeholder="' + esc(ph) + '" oninput="SH.f.reason=this.value">' + esc(SH.f.reason || "") + '</textarea></div>';
}
function shPick(date) {
  tap(); const f = SH.f; f.date = date; f.date2 = ""; f.partnerId = ""; f.newStart = ""; f.newShift = ""; f.reasonKey = ""; SH.pool = null; SH.prev = null; SH.prevErr = "";
  shSheet();
  if (f.type === "SWAP") shLoadPool(date);
}
function shSet(k, v) { tap(); SH.f[k] = v; if (k === "reasonKey" && v !== "other") SH.f.reason = SH.f.reason; shSheet(); shPrev(); }
function shSet_newStart(v) { shSet("newStart", v); }
function shSet_newShift(v) { shSet("newShift", v); }
function shSet_reasonKey(v) { shSet("reasonKey", v); }
function shSet_absKind(v) { shSet("absKind", v); }
function shSet_date2(v) { shSet("date2", v); }
function shSet_partnerId(v) { shSet("partnerId", v); }
async function shLoadPool(date) {
  try {
    const r = await api("leaveShiftPool", { date: date });
    if (SH.f && SH.f.date === date) { SH.pool = r.ok ? r.data.list : []; if (!r.ok) toast(r.message || "Lỗi"); shSheet(); }
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
}
function shReady(f) {
  if (!f.date) return false;
  if (f.type === "DAY") return !!f.newShift;
  if (f.type === "LATE") return !!f.newStart && !!f.reasonKey;
  if (f.type === "ABSENT") return !!f.absKind;
  if (f.type === "SELF") return !!f.date2;
  return !!f.partnerId;
}
function shParams(f, preview) {
  const p = {}; Object.keys(f).forEach(function (k) { p[k] = f[k]; });
  if (preview && String(p.reason || "").trim().length < 3) p.reason = "xem trước";
  return p;
}
async function shPrev() {
  const f = SH.f, my = ++SH.seq;
  SH.prev = null; SH.prevErr = "";
  if (!shReady(f)) { shSheet(); return; }
  try {
    const r = await api("leaveShiftPreview", shParams(f, true));
    if (my !== SH.seq) return;
    if (r.ok) SH.prev = r.data; else SH.prevErr = r.message || "Không kiểm tra được";
  } catch (e) { if (my !== SH.seq) return; if (e.message !== "stop") SH.prevErr = "Không kết nối được máy chủ"; }
  shSheet();
}
function shSubmit() {
  if (SH.busy || !SH.prev) return;
  const f = SH.f;
  if (String(f.reason || "").trim().length < 3 && !(f.type === "LATE" && f.reasonKey !== "other")) { toast("Hãy ghi lý do"); return; }
  const go = function () { shSend(); };
  if (SH.prev.over) lvConfirm("Tuần này bạn đã có " + (SH.prev.nth - 1) + " đơn đổi ca, đây là đơn thứ " + SH.prev.nth + ". Cảnh báo sẽ gửi tới người duyệt. Vẫn gửi?", go);
  else if (SH.prev.warns.some(function (w) { return w.lv === "r" || w.lv === "w"; })) lvConfirm("Đơn có cảnh báo ảnh hưởng vận hành. Vẫn gửi?", go); else go();
}
async function shSend() {
  SH.busy = true;
  lvWait("Đang gửi đơn", "Đang gửi tới người duyệt, mất vài giây. Bạn không cần bấm lại.");
  try {
    const r = await api("leaveShiftCreate", shParams(SH.f, false));
    if (r.ok) {
      haptic("success"); SH.d = r.data; SH.busy = false; render();
      lvSheet("Đã gửi đơn", '<div class="grp"><div class="blk" style="text-align:center;padding:22px 16px"><div style="font-size:44px;line-height:1">✅</div><div style="margin-top:10px;color:var(--sub);font-size:15px;line-height:1.45">' + esc(r.message || "Đã gửi") + '.<br>Khi có kết quả, bạn nhận thông báo qua Telegram.</div></div></div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Xem lại</button><button class="btn pri" onclick="lvClose()">Tắt ứng dụng</button></div>');
      return;
    }
    haptic("error"); toast(r.message || "Không gửi được"); SH.prevErr = r.message || ""; shSheet();
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); shSheet(); }
  SH.busy = false;
}

/* ---- Đơn của tôi, đồng nghiệp trả lời ---- */
function shWarnsHtml(x) { return (x.warns || []).map(function (w) { return shBanner(w.lv, w.t); }).join(""); }
function shMine(i) {
  tap(); const x = SH.d.mine[i];
  let body = '<div class="grp"><div class="blk kv"><span>Loại</span><span>' + esc(x.typeLabel) + '</span></div><div class="blk kv"><span>Trạng thái</span><span class="' + (SH_ST_TONE[x.status] || "") + '">' + esc(x.statusLabel) + '</span></div>' + (x.waiting ? '<div class="blk kv"><span>Đang chờ</span><span>' + esc(x.waiting) + '</span></div>' : '') + '<div class="blk" style="font-size:15px">' + esc(x.desc) + '</div>' + (x.reason ? '<div class="blk kv"><span>Lý do</span><span>' + esc(x.reason) + '</span></div>' : '') + (x.note ? '<div class="blk kv"><span>Ghi chú</span><span>' + esc(x.note) + '</span></div>' : '') + '</div>' + shWarnsHtml(x);
  body += '<div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button>' + (x.status === "WAIT" || x.status === "WAIT_PARTNER" ? '<button class="btn no" onclick="shCancel(\'' + esc(x.id) + '\')">Hủy đơn</button>' : '') + '</div>';
  lvSheet(esc(x.label), body);
}
function shCancel(id) {
  lvConfirm("Hủy đơn đổi ca này?", async function () {
    if (SH.busy) return; SH.busy = true;
    lvWait("Đang hủy đơn", "Đang xử lý, mất vài giây.");
    try {
      const r = await api("leaveShiftCancel", { id: id });
      if (r.ok) { haptic("success"); toast(r.message || "Đã hủy"); SH.d = r.data; SH.pend = null; } else toast(r.message || "Không hủy được");
    } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
    SH.busy = false; closeLayer(); render();
  });
}
function shIncoming(i) {
  tap(); const x = SH.d.incoming[i];
  lvSheet("Đề nghị đổi ca", '<div class="grp"><div class="blk" style="font-size:15px"><b>' + esc(x.name) + '</b> muốn đổi ca với bạn<br>' + esc(x.desc) + '</div>' + (x.reason ? '<div class="blk kv"><span>Lý do</span><span>' + esc(x.reason) + '</span></div>' : '') + '</div><div class="acts" style="padding:0 16px 12px"><button class="btn no" onclick="shAnswer(\'' + esc(x.id) + '\',\'decline\')">Từ chối</button><button class="btn ok" onclick="shAnswer(\'' + esc(x.id) + '\',\'accept\')">Đồng ý</button></div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button></div>');
}
async function shAnswer(id, decision) {
  if (SH.busy) return; SH.busy = true;
  lvWait("Đang trả lời", "Đang xử lý, mất vài giây. Bạn không cần bấm lại.");
  try {
    const r = await api("leaveShiftPartner", { id: id, decision: decision });
    if (r.ok) { haptic("success"); toast(r.message || "Đã xử lý"); SH.d = r.data; } else { haptic("error"); toast(r.message || "Không xử lý được"); }
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  SH.busy = false; closeLayer(); render();
}

/* ---- Duyệt (nối dưới danh sách đơn nghỉ) ---- */
function shViewWait() {
  if (!SH.pend && !SH.pendLoading && !SH.pendErr) shLoadPend();
  if (!SH.pend) return SH.pendErr ? "" : '<div class="hd">Đơn đổi ca</div><div class="grp"><div class="cell"><div class="txt"><div class="sk" style="width:60%"></div></div></div></div>';
  if (!SH.pend.length) return '<div class="hd">Đơn đổi ca</div><div class="ft">Không có đơn đổi ca chờ.</div>';
  const n = Object.keys(SH.sel).filter(function (k) { return SH.sel[k]; }).length;
  let h = '<div class="hd">Đơn đổi ca</div><div class="grp">' + SH.pend.map(function (x, i) {
    const on = !!SH.sel[x.id];
    const warn = (x.warns || []).map(function (w) { return (w.lv === "r" ? "🔴 " : w.lv === "w" ? "🟠 " : "") + w.t; }).join(" ");
    const yel = lvYellow(x);
    return '<button class="cell" onclick="shTick(' + i + ')"' + (yel ? ' style="background:rgba(255,204,0,.2)"' : '') + '><div class="txt"><div class="t">' + (on ? "☑︎ " : "☐ ") + esc(x.name) + ' · ' + esc(x.typeLabel) + lvTag(x) + '</div><div class="s wrap">' + esc(x.desc + " · " + x.block + (x.reason ? " · " + x.reason : "") + (yel ? " · 🟡 Chờ LV1 " + x.waiting + lvHrs(x) : (x.mineTurn ? "" : " · đang chờ " + x.waiting))) + (x.flag ? "\n🔴 " + esc(x.flag.text) : "") + (warn ? "\n" + esc(warn) : "") + '</div></div></button>';
  }).join("") + '</div>';
  h += '<div class="acts" style="padding:0 16px 8px"><button class="btn ok" onclick="shDecide(\'approve\')"' + (n ? "" : " disabled") + '>Duyệt đã chọn' + (n ? " (" + n + ")" : "") + '</button><button class="btn no" onclick="shReject()"' + (n ? "" : " disabled") + '>Từ chối</button></div>';
  return h + '<div class="ft">Chạm từng dòng để chọn. Dòng 🔴 🟠 là đơn có cảnh báo định mức.</div>';
}
function shTick(i) { tap(); const x = SH.pend[i]; SH.sel[x.id] = !SH.sel[x.id]; render(); }
function shIds() { return Object.keys(SH.sel).filter(function (k) { return SH.sel[k]; }); }
function shDecide(dec) {
  const ids = shIds(); if (!ids.length) return;
  lvConfirm("Duyệt " + ids.length + " đơn đổi ca?", function () { shSendDecision(ids, dec, ""); });
}
function shReject() {
  const ids = shIds(); if (!ids.length) return;
  lvSheet("Từ chối " + ids.length + " đơn", '<div class="grp"><textarea class="inp" id="shNote" rows="3" placeholder="Lý do từ chối"></textarea></div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button><button class="btn no" onclick="shRejectGo()">Từ chối</button></div>');
}
function shRejectGo() {
  const note = (($("shNote") || {}).value || "").trim();
  if (note.length < 2) { toast("Hãy ghi lý do từ chối"); return; }
  const ids = shIds(); closeLayer(); shSendDecision(ids, "reject", note);
}
async function shSendDecision(ids, decision, note) {
  if (SH.busy) return; SH.busy = true;
  lvWait(decision === "approve" ? "Đang duyệt" : "Đang từ chối", "Đang xử lý " + ids.length + " đơn và báo cho nhân viên, mất vài giây. Bạn không cần bấm lại.");
  try {
    const r = await api("leaveShiftDecide", { ids: ids, decision: decision, note: note });
    if (r.ok) { haptic("success"); toast(r.message || "Đã xử lý"); SH.pend = r.data || []; SH.sel = {}; if (S.cache.leave) S.cache.leave.shiftPending = SH.pend.length; }
    else { haptic("error"); toast(r.message || "Không xử lý được"); SH.pend = null; }
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  SH.busy = false; closeLayer(); render();
}

/* ---- Admin: xuất JSON ---- */
function shViewAdmin() {
  return '<div class="hd">Đổi ca</div><div class="grp">' + row({ title: "Xuất JSON đơn đổi ca đã duyệt", sub: "Mã NV, ngày, ca cũ, ca mới, người đổi cùng, người duyệt", onclick: "shExport()" }) + '</div>' +
    '<div class="hd">Gửi file vào nhóm test</div><div class="grp">' +
    row({ title: "Đăng ký nghỉ (JSON + Excel)", sub: "Để xếp lịch tuần sau, chọn tuần rồi gửi vào nhóm Test bot WAP", onclick: "exOpen('leave')" }) +
    row({ title: "Đổi ca (JSON + Excel)", sub: "Các đơn đổi ca của một tuần, gửi vào nhóm Test bot WAP", onclick: "exOpen('shift')" }) + '</div>' +
    '<div class="hd">Nhắc chấm công</div><div class="grp">' +
    row({ title: "Bật/tắt nhắc từng người", sub: "Tin riêng: trước giờ vào 5 phút, sau giờ về 5 phút", onclick: "ckOpen()" }) + '</div>';
}

/* ---- Admin: bật/tắt nhắc chấm công từng người (action clockinList, clockinSet) ---- */
const CK = { list: [], busy: false };
function ckRender() {
  const on = CK.list.filter(function (u) { return u.on; }).length;
  const rows = CK.list.map(function (u) {
    return row({ title: u.name, sub: (u.hasChat ? "" : "Chưa nhắn riêng với bot"), right: u.on ? "Bật" : "Tắt", tone: u.on ? "" : "red", onclick: "ckToggle('" + u.id + "')" });
  }).join("");
  const all = '<div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="ckAll(true)">Bật tất cả</button><button class="btn plain" onclick="ckAll(false)">Tắt tất cả</button></div>';
  lvSheet("Nhắc chấm công (" + on + "/" + CK.list.length + " người bật)", all + '<div class="grp">' + rows + '</div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button></div>');
}
function ckAll(want) {
  if (CK.busy) return;
  const n = CK.list.length;
  lvConfirm((want ? "Bật" : "Tắt") + " nhắc chấm công cho " + n + " người?", async function () {
    if (CK.busy) return; CK.busy = true; tap();
    lvWait("Đang cập nhật", "Vài giây, bạn không cần bấm lại.");
    try {
      const r = await api("clockinSetAll", { on: want });
      if (r.ok) { CK.list = r.data.items; haptic("success"); toast(want ? "Đã bật cho tất cả" : "Đã tắt cho tất cả"); }
      else { haptic("error"); toast(r.message || "Không đổi được"); }
    } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
    CK.busy = false; ckRender();
  });
}
async function ckOpen() {
  tap(); lvWait("Đang lấy danh sách", "Vài giây.");
  try {
    const r = await api("clockinList", {});
    if (!r.ok) { toast(r.message || "Không lấy được danh sách"); closeLayer(); return; }
    CK.list = r.data.items; ckRender();
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); closeLayer(); }
}
async function ckToggle(id) {
  if (CK.busy) return;
  const u = CK.list.filter(function (x) { return x.id === id; })[0]; if (!u) return;
  CK.busy = true; tap();
  const want = !u.on;
  try {
    const r = await api("clockinSet", { userId: id, on: want });
    if (r.ok) { u.on = want; haptic("success"); } else { haptic("error"); toast(r.message || "Không đổi được"); }
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  CK.busy = false; ckRender();
}

/* ---- Admin: gửi JSON + Excel vào nhóm test (action exportSend) ---- */
const SHX = { busy: false, init: null };
async function exOpen(kind) {
  tap(); lvWait("Đang lấy danh sách tuần", "Vài giây.");
  try {
    if (!SHX.init) { const r0 = await api("exportSend", { op: "init" }); if (!r0.ok) { toast(r0.message || "Không lấy được danh sách tuần"); closeLayer(); return; } SHX.init = r0.data; }
    const list = kind === "shift" ? SHX.init.shift : SHX.init.leave;
    const def = kind === "shift" ? SHX.init.defShift : SHX.init.defLeave;
    const rows = list.map(function (w) {
      return row({ title: "Tuần " + w.label + (w.week === def ? " (gợi ý)" : ""), sub: "Đã duyệt " + w.approved + " · tổng " + w.total + " đơn", onclick: "exSend('" + kind + "','" + w.week + "')" });
    }).join("");
    lvSheet(kind === "shift" ? "Đổi ca: chọn tuần" : "Đăng ký nghỉ: chọn tuần", '<div class="grp">' + rows + '</div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button></div>');
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); closeLayer(); }
}
async function exSend(kind, week) {
  if (SHX.busy) return; SHX.busy = true;
  tap(); lvWait("Đang gửi file", "Đang tạo JSON và Excel rồi gửi vào nhóm test, mất khoảng 10-20 giây. Bạn không cần bấm lại.");
  try {
    const r = await api("exportSend", { kind: kind, week: week });
    if (r.ok) { haptic("success"); toast("Đã gửi JSON + Excel (" + r.data.count + " dòng đã duyệt) vào nhóm test"); SHX.init = null; }
    else { haptic("error"); toast(r.message || "Không gửi được"); }
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  SHX.busy = false; closeLayer();
}
async function shExport() {
  tap(); lvWait("Đang xuất dữ liệu", "Đang lấy các đơn đổi ca đã duyệt.");
  try {
    const r = await api("leaveShiftExport", {});
    if (!r.ok) { toast(r.message || "Không xuất được"); closeLayer(); return; }
    lvSheet("Đã duyệt: " + r.data.count + " dòng", '<div class="grp"><textarea class="inp" id="shJson" rows="10" readonly style="font-size:12px;font-family:monospace">' + esc(r.data.json) + '</textarea></div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button><button class="btn pri" onclick="shCopy()">Sao chép</button></div>');
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); closeLayer(); }
}
function shCopy() {
  const t = $("shJson"); if (!t) return;
  try { navigator.clipboard.writeText(t.value).then(function () { toast("Đã sao chép"); }, function () { t.select(); document.execCommand("copy"); toast("Đã sao chép"); }); }
  catch (e) { t.select(); try { document.execCommand("copy"); toast("Đã sao chép"); } catch (x) { toast("Hãy giữ và chọn Sao chép"); } }
}
