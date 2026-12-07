/* leave.js v5 (nhãn vàng chờ LV1, thẻ đỏ ngày hạn chế/lễ) (tải trước danh sách chờ duyệt) (thêm segment Biểu đồ cho Admin, nối week.js) (thêm tab Đổi ca, nối shift.js) - Màn "Đăng ký nghỉ" của Mini App WAP. Nạp sau script chính trong index.html.
   Dùng các hàm có sẵn: S, api, esc, row, seg, toast, tap, haptic, navBar, render, closeLayer, $ */
const LV = { week: "", pend: null, adm: null, sel: {}, busy: false, type: "OFF" };
const LV_STATUS = { WAIT: ["Chờ duyệt", "orange"], APPROVED: ["Đã duyệt", "green"], REJECTED: ["Từ chối", "red"], CANCELED: ["Đã hủy", ""] };
const LV_WARN = "Thứ 7 và Chủ nhật là ngày hạn chế nghỉ. Hãy cân nhắc việc cá nhân trước khi xin.";

function lvSegs(d) {
  const items = [];
  if (!S.me.isAdmin) items.push({ k: "reg", label: "Đăng ký" });
  if (!S.me.isAdmin) items.push({ k: "shift", label: "Đổi ca" });
  if (S.me.isAdmin || S.me.canTeam) items.push({ k: "wait", label: "Chờ duyệt" + ((d.pending || 0) + (d.shiftPending || 0) ? " (" + ((d.pending || 0) + (d.shiftPending || 0)) + ")" : "") });
  if (S.me.isAdmin) items.push({ k: "chart", label: "Biểu đồ" });
  if (S.me.isAdmin) items.push({ k: "set", label: "Cài đặt" });
  return items;
}
/* Admin/giám sát: tải danh sách chờ duyệt (đơn nghỉ + đơn đổi ca) song song với leaveInit, đỡ phải chờ nối tiếp */
function lvPrefetch() {
  if (!(S.me.isAdmin || S.me.canTeam)) return;
  if (!LV.pend && !LV.pendLoading && !LV.pendErr) lvLoadPend();
  if (typeof SH !== "undefined" && !SH.pend && !SH.pendLoading && !SH.pendErr) shLoadPend();
}
function lvCur(d) {
  const items = lvSegs(d);
  if (!S.seg.lv || !items.some(function (x) { return x.k === S.seg.lv; })) S.seg.lv = items[0].k;
  return S.seg.lv;
}
function lvSeg(k) { tap(); S.seg.lv = k; LV.pendErr = false; LV.admErr = false; render(); }

async function lvReload(week) {
  try {
    const r = await api("leaveInit", { week: week === undefined ? (LV.week || "") : week });
    if (!r.ok) { toast(r.message || "Lỗi tải dữ liệu"); return; }
    S.cache.leave = r.data; LV.week = r.data.week; render();
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
}
async function lvLoadPend() {
  LV.pendLoading = true;
  try {
    const r = await api("leaveList", {});
    if (r.ok) { LV.pend = r.data || []; LV.sel = {}; } else { LV.pendErr = true; toast(r.message || "Lỗi"); }
  } catch (e) { LV.pendErr = true; if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  LV.pendLoading = false; render();
}
async function lvLoadAdm(week) {
  LV.admLoading = true;
  try {
    const r = await api("leaveAdmin", { week: week === undefined ? (LV.admWeek || "") : week });
    if (r.ok) { LV.adm = r.data; LV.admWeek = r.data.week; } else { LV.admErr = true; toast(r.message || "Lỗi"); }
  } catch (e) { LV.admErr = true; if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  LV.admLoading = false; render();
}

function viewLeave(d) {
  const cur = lvCur(d);
  let h = navBar() + '<div class="lt">Đăng ký nghỉ</div>';
  const items = lvSegs(d);
  if (items.length > 1) h += seg("lv", items).replace(/setSeg\('lv','(\w+)'\)/g, "lvSeg('$1')");
  if (cur === "reg") return h + lvViewReg(d);
  if (cur === "shift") return h + shView();
  if (cur === "chart") return h + wcView();
  if (cur === "wait") { if (!LV.pend && !LV.pendLoading && !LV.pendErr) lvLoadPend(); return h + lvViewWait() + shViewWait(); }
  if (!LV.adm && !LV.admLoading && !LV.admErr) lvLoadAdm();
  return h + lvViewSet() + shViewAdmin();
}

/* ---- Đăng ký ---- */
function lvViewReg(d) {
  let h = "";
  if (d.weeks && d.weeks.length > 1) {
    h += '<div class="chips two">' + d.weeks.map(function (w) { return '<button class="chip ' + (w.week === d.week ? "on" : "") + '" onclick="lvReload(\'' + w.week + '\')">' + esc(w.label) + '</button>'; }).join("") + '</div>';
  }
  if (!d.week) return h + '<div class="empty"><b>Chưa mở đăng ký</b>Khi có tuần mở, bạn sẽ thấy ở đây.</div>';
  const stTxt = { open: "Đang mở · khóa " + d.lockAt, locked: "Đã khóa đăng ký", closed: "Đã khóa đăng ký", notyet: "Chưa mở đăng ký" }[d.state] || "";
  h += '<div class="subt">Tuần ' + esc(d.weekLabel) + ' · ' + esc(stTxt) + '</div>';
  if (!d.block) return h + '<div class="empty"><b>Chưa có khối</b>Bạn chưa được xếp vào khối nào. Nhờ Admin kiểm tra mã nhân viên.</div>';
  h += '<div class="grp">' + d.days.map(function (x, i) {
    const m = x.mine;
    let right = "", tone = "", sub = "";
    if (m) { const s = LV_STATUS[m.status] || [m.status, ""]; right = m.typeLabel + " · " + s[0]; tone = s[1]; sub = m.status === "WAIT" && m.waiting ? "Đang chờ " + m.waiting : ""; }
    else if (x.blocked) { right = "Không nhận đăng ký"; tone = "red"; }
    else if (x.used >= x.slots) { right = "Đã đủ " + x.used + "/" + x.slots; tone = "red"; }
    else { right = "Còn " + (x.slots - x.used) + "/" + x.slots; tone = x.weekend ? "orange" : "green"; }
    if (x.weekend && !m) sub = sub || "Ngày hạn chế nghỉ";
    const can = d.canRegister && !m && !x.blocked && x.used < x.slots;
    return row({ title: x.label, sub: sub, right: right, tone: tone, onclick: m ? "lvOpenMine(" + i + ")" : (can ? "lvPick(" + i + ")" : "") });
  }).join("") + '</div>';
  h += '<div class="ft">Khối ' + esc(d.block.name) + ': mỗi ngày tối đa ' + d.block.slots + ' người. Mỗi tuần chỉ đăng ký ' + d.maxPerWeek + ' ngày nghỉ. Đơn chờ duyệt vẫn giữ ô.</div>';
  if (d.history && d.history.length) {
    h += '<div class="hd">Gần đây</div><div class="grp">' + d.history.map(function (x) {
      const s = LV_STATUS[x.status] || [x.status, ""];
      return row({ title: x.label + " · " + x.typeLabel, sub: x.note || "", right: s[0], tone: s[1], wrap: true });
    }).join("") + '</div>';
  }
  return h;
}
function lvWait(title, msg) {
  if (!document.getElementById("lvCss")) { const st = document.createElement("style"); st.id = "lvCss"; st.textContent = "@keyframes lvspin{to{transform:rotate(360deg)}}.lvsp{width:38px;height:38px;border:4px solid var(--fill);border-top-color:var(--blue);border-radius:50%;animation:lvspin .8s linear infinite;margin:0 auto}"; document.head.appendChild(st); }
  lvSheet(esc(title), '<div class="grp"><div class="blk" style="text-align:center;padding:26px 16px"><div class="lvsp"></div><div style="margin-top:14px;font-size:15px;color:var(--sub);line-height:1.45">' + esc(msg || "Đang xử lý, mất vài giây. Bạn không cần bấm lại.") + '</div></div></div>');
}
function lvSheet(title, body) {
  $("layer").innerHTML = '<div class="ov" onclick="if(event.target===this)closeLayer()"><div class="sheet"><div class="grab"></div><div class="sh">' + title + '</div>' + body + '</div></div>';
}
function lvPick(i) {
  tap();
  const d = S.cache.leave, x = d.days[i];
  LV.day = x; LV.type = "OFF";
  lvSheet(esc(x.label), lvPickBody());
}
function lvPickBody() {
  const x = LV.day;
  const types = Object.keys(S.cache.leave.types);
  let h = '';
  if (x.weekend) h += '<div class="errbox" style="background:rgba(255,149,0,.15);color:var(--orange)">⚠️ ' + esc(LV_WARN) + '</div>';
  h += '<div class="chips ' + (types.length === 2 ? "two" : "") + '" style="margin-top:6px">' + types.map(function (k) {
    return '<button class="chip ' + (LV.type === k ? "on" : "") + '" onclick="lvType(\'' + k + '\')">' + esc(S.cache.leave.types[k]) + '</button>';
  }).join("") + '</div>';
  h += '<div class="grp"><textarea class="inp" id="lvReason" rows="3" placeholder="' + (x.weekend ? "Lý do (bắt buộc với Thứ 7, Chủ nhật)" : "Lý do (không bắt buộc)") + '">' + esc(LV.reason || "") + '</textarea></div>';
  h += '<div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button><button class="btn pri" id="lvSend" onclick="lvSubmit()">Gửi đăng ký</button></div>';
  return h;
}
function lvType(k) { tap(); const t = $("lvReason"); LV.reason = t ? t.value : ""; LV.type = k; lvSheet(esc(LV.day.label), lvPickBody()); }
async function lvSubmit() {
  if (LV.busy) return;
  const x = LV.day, reason = ($("lvReason") || {}).value || "";
  if (x.weekend && reason.trim().length < 3) { toast("Cần ghi lý do cho Thứ 7, Chủ nhật"); return; }
  LV.busy = true; LV.reason = reason;
  lvWait("Đang gửi đăng ký", "Đang gửi tới cấp trên, mất vài giây. Bạn không cần bấm lại.");
  try {
    const r = await api("leaveCreate", { week: S.cache.leave.week, date: x.date, type: LV.type, reason: reason });
    if (r.ok) { haptic("success"); LV.reason = ""; S.cache.leave = r.data; LV.busy = false; render(); lvSent(x, r.data); return; }
    haptic("error"); toast(r.message || "Không gửi được"); lvSheet(esc(x.label), lvPickBody());
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); lvSheet(esc(x.label), lvPickBody()); }
  LV.busy = false;
}
function lvSent(x, d) {
  const day = d.days.filter(function (k) { return k.date === x.date; })[0];
  const to = day && day.mine && day.mine.waiting ? day.mine.waiting : "cấp trên";
  lvSheet("Đã gửi đăng ký", '<div class="grp"><div class="blk" style="text-align:center;padding:22px 16px"><div style="font-size:44px;line-height:1">✅</div><div style="font-size:17px;font-weight:600;margin-top:10px">' + esc(x.label) + '</div><div style="margin-top:8px;color:var(--sub);font-size:15px;line-height:1.45">Đăng ký của bạn đã được gửi đến <b style="color:var(--text)">' + esc(to) + '</b>.<br>Khi có kết quả, bạn sẽ nhận thông báo qua Telegram. Bạn có thể tắt ứng dụng.</div></div></div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Xem lại</button><button class="btn pri" onclick="lvClose()">Tắt ứng dụng</button></div>');
}
function lvClose() { closeLayer(); try { tg.close(); } catch (e) {} }
function lvOpenMine(i) {
  tap();
  const x = S.cache.leave.days[i], m = x.mine, s = LV_STATUS[m.status] || [m.status, ""];
  let body = '<div class="grp"><div class="blk kv"><span>Loại</span><span>' + esc(m.typeLabel) + '</span></div><div class="blk kv"><span>Trạng thái</span><span class="' + s[1] + '">' + esc(s[0]) + '</span></div>' + (m.waiting ? '<div class="blk kv"><span>Đang chờ</span><span>' + esc(m.waiting) + '</span></div>' : '') + '</div>';
  body += '<div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button>' + (m.status === "WAIT" || m.status === "APPROVED" ? '<button class="btn no" onclick="lvCancel(\'' + esc(m.id) + '\')">Hủy đăng ký</button>' : '') + '</div>';
  lvSheet(esc(x.label), body);
}
function lvConfirm(msg, fn) { try { tg.showConfirm(msg, function (ok) { if (ok) fn(); }); } catch (e) { if (confirm(msg)) fn(); } }
function lvCancel(id) {
  lvConfirm("Hủy đăng ký này? Ô nghỉ sẽ được nhả cho người khác.", async function () {
    if (LV.busy) return; LV.busy = true;
    lvWait("Đang hủy đăng ký", "Đang xử lý, mất vài giây. Bạn không cần bấm lại.");
    try {
      const r = await api("leaveCancel", { id: id });
      if (r.ok) { haptic("success"); toast(r.message || "Đã hủy"); S.cache.leave = r.data; LV.pend = null; }
      else toast(r.message || "Không hủy được");
    } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
    LV.busy = false; closeLayer(); render();
  });
}

/* ---- Duyệt ---- */

/* Nhãn cho dòng chờ duyệt: thẻ đỏ (Thứ 7, Chủ nhật, Ngày lễ), nền vàng khi Admin xem đơn còn chờ LV1 */
function lvTag(x) {
  return x.flag ? ' <span style="font-size:12px;font-weight:600;color:var(--red);background:rgba(255,59,48,.12);padding:1px 6px;border-radius:6px;margin-left:4px">' + esc(x.flag.short) + '</span>' : "";
}
function lvYellow(x) { return !!(S.me.isAdmin && x.stage === "Giám sát"); }
function lvHrs(x) { return x.hrs >= 1 ? " · " + Math.floor(x.hrs) + " giờ" : ""; }
function lvViewWait() {
  if (!LV.pend) return LV.pendErr ? '<div class="empty"><b>Không tải được</b>Chạm Tải lại hoặc đổi tab rồi quay lại.</div>' : '<div class="grp"><div class="cell"><div class="txt"><div class="sk" style="width:60%"></div></div></div></div>';
  if (!LV.pend.length) return '<div class="empty"><b>Không có đơn chờ</b>Các đơn đến lượt bạn sẽ hiện ở đây.</div>';
  const n = Object.keys(LV.sel).filter(function (k) { return LV.sel[k]; }).length;
  let h = '<div class="grp">' + LV.pend.map(function (x, i) {
    const on = !!LV.sel[x.id];
    return '<button class="cell" onclick="lvTick(' + i + ')"' + (lvYellow(x) ? ' style="background:rgba(255,204,0,.2)"' : '') + '><div class="txt"><div class="t">' + (on ? "☑︎ " : "☐ ") + esc(x.name) + ' · ' + esc(x.label) + lvTag(x) + '</div><div class="s wrap">' + esc(x.typeLabel + " · " + x.block + (x.reason ? " · " + x.reason : "") + (lvYellow(x) ? " · 🟡 Chờ LV1 " + x.waiting + lvHrs(x) : (x.mineTurn ? "" : " · đang chờ " + x.waiting))) + (x.flag ? "\n🔴 " + esc(x.flag.text) : "") + '</div></div></button>';
  }).join("") + '</div>';
  h += '<div class="acts" style="padding:0 16px 8px"><button class="btn ok" onclick="lvDecide(\'sel\')"' + (n ? "" : " disabled") + '>Duyệt đã chọn' + (n ? " (" + n + ")" : "") + '</button><button class="btn no" onclick="lvReject()"' + (n ? "" : " disabled") + '>Từ chối</button></div>';
  h += '<div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="lvDecide(\'all\')">Duyệt tất cả (' + LV.pend.length + ')</button></div>';
  return h + '<div class="ft">Chạm từng dòng để chọn. Mỗi dòng là một ngày nghỉ.</div>';
}
function lvTick(i) { tap(); const x = LV.pend[i]; LV.sel[x.id] = !LV.sel[x.id]; render(); }
function lvIds(mode) { return mode === "all" ? LV.pend.map(function (x) { return x.id; }) : Object.keys(LV.sel).filter(function (k) { return LV.sel[k]; }); }
function lvDecide(mode) {
  const ids = lvIds(mode);
  if (!ids.length) return;
  lvConfirm("Duyệt " + ids.length + " đơn?", async function () { lvSendDecision(ids, "approve", ""); });
}
function lvReject() {
  const ids = lvIds("sel");
  if (!ids.length) return;
  lvSheet("Từ chối " + ids.length + " đơn", '<div class="grp"><textarea class="inp" id="lvNote" rows="3" placeholder="Lý do từ chối"></textarea></div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button><button class="btn no" onclick="lvRejectGo()">Từ chối</button></div>');
}
function lvRejectGo() {
  const note = (($("lvNote") || {}).value || "").trim();
  if (note.length < 2) { toast("Hãy ghi lý do từ chối"); return; }
  const ids = lvIds("sel"); closeLayer(); lvSendDecision(ids, "reject", note);
}
async function lvSendDecision(ids, decision, note) {
  if (LV.busy) return; LV.busy = true;
  lvWait(decision === "approve" ? "Đang duyệt" : "Đang từ chối", "Đang xử lý " + ids.length + " đơn và báo cho nhân viên, mất vài giây. Bạn không cần bấm lại.");
  try {
    const r = await api("leaveDecide", { ids: ids, decision: decision, note: note });
    if (r.ok) { haptic("success"); toast(r.message || "Đã xử lý"); LV.pend = r.data || []; LV.sel = {}; if (S.cache.leave) S.cache.leave.pending = LV.pend.length; LV.adm = null; }
    else { haptic("error"); toast(r.message || "Không xử lý được"); LV.pend = null; }
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  LV.busy = false; closeLayer(); render();
}

/* ---- Cài đặt (Admin) ---- */
function lvViewSet() {
  const a = LV.adm;
  if (!a) return '<div class="grp"><div class="cell"><div class="txt"><div class="sk" style="width:60%"></div></div></div></div>';
  const MODE = { PILOT: "Chỉ tài khoản thử", ALL: "Mọi nhân viên", OFF: "Tắt" };
  let h = '<div class="hd">Chế độ</div><div class="grp">' + row({ title: "Ai dùng được", right: MODE[a.mode], tone: a.mode === "ALL" ? "green" : "orange", onclick: "lvMode()" }) + '</div>';
  h += '<div class="hd">Tuần đăng ký</div><div class="chips two">' + a.weeks.map(function (w) { return '<button class="chip ' + (w.week === a.week ? "on" : "") + '" onclick="lvLoadAdm(\'' + w.week + '\')">' + esc(w.label) + '</button>'; }).join("") + '</div>';
  const cw = a.weeks.filter(function (w) { return w.week === a.week; })[0];
  const STN = { open: "Đang mở", locked: "Đã khóa", closed: "Đã khóa tay", notyet: "Chưa mở" };
  if (cw) {
    h += '<div class="grp">' + row({ title: "Trạng thái", right: STN[cw.state] || cw.state, tone: cw.state === "open" ? "green" : "" }) +
      row({ title: "Mở lúc", right: cw.openAt }) + row({ title: "Khóa lúc", right: cw.lockAt, onclick: "lvLockSheet()" }) + '</div>';
    h += '<div class="acts" style="padding:0 16px 8px">' + (cw.state === "open" ? '<button class="btn no" onclick="lvWeek(\'closeWeek\')">Khóa tuần ngay</button>' : '<button class="btn ok" onclick="lvWeek(\'openWeek\')">Mở tuần ngay</button>') + '<button class="btn plain" onclick="lvWeek(\'resetWeek\')">Về mặc định</button></div>';
  }
  h += '<div class="grp">' + row({ title: "Tạm dừng mở các tuần sau", sub: "Tuần đang mở vẫn chạy bình thường", right: a.paused ? "Đang dừng" : "Tắt", tone: a.paused ? "red" : "", onclick: "lvPause()" }) + '</div>';
  h += '<div class="hd">Ngày cấm đăng ký nghỉ</div><div class="grp">' + a.days.map(function (x, i) {
    return row({ title: x.label, sub: x.weekend ? "Ngày hạn chế" : "", right: x.blocked ? "Cấm" : "Mở", tone: x.blocked ? "red" : "green", onclick: "lvToggle(" + i + ")" });
  }).join("") + '</div>';
  h += '<div class="grp">' + row({ title: "Cấm hoặc mở theo khoảng ngày", sub: a.blockedAll.length ? "Đang cấm " + a.blockedAll.length + " ngày" : "Chưa cấm ngày nào", onclick: "lvRangeSheet()" }) + '</div>';
  h += '<div class="hd">Đơn tuần này</div><div class="grp">' + row({ title: "Chờ duyệt", right: String(a.stats.wait) }) + row({ title: "Đã duyệt", right: String(a.stats.approved), tone: "green" }) + row({ title: "Từ chối / Hủy", right: a.stats.rejected + " / " + a.stats.canceled }) + '</div>';
  h += '<div class="hd">Khối và số ô mỗi ngày</div><div class="grp">' + a.blocks.map(function (b) { return row({ title: b.name, right: b.slots + " người" }); }).join("") + '</div>';
  h += '<div class="ft">Tài khoản thử: ' + esc(a.testUsers.map(function (u) { return u.name; }).join(", ") || "chưa có") + '</div>';
  return h;
}
async function lvSet(p, keepWeek) {
  if (LV.busy) return; LV.busy = true;
  lvWait("Đang lưu", "Đang lưu cài đặt, mất vài giây.");
  try {
    p.week = p.week || LV.admWeek || "";
    const r = await api("leaveAdminSet", p);
    if (r.ok) { haptic("success"); toast(r.message || "Đã lưu"); LV.adm = r.data; LV.admWeek = r.data.week; S.cache.leave = null; render(); if (!S.cache.leave) lvReload(""); }
    else { haptic("error"); toast(r.message || "Không lưu được"); }
  } catch (e) { if (e.message !== "stop") toast("Không kết nối được máy chủ"); }
  LV.busy = false; closeLayer();
}
function lvToggle(i) { tap(); lvSet({ kind: "toggleDate", date: LV.adm.days[i].date }); }
function lvWeek(kind) {
  const msg = { closeWeek: "Khóa tuần này ngay? Nhân viên sẽ không đăng ký hoặc tự hủy được nữa.", openWeek: "Mở tuần này ngay, bất kể lịch mặc định?", resetWeek: "Đưa tuần này về lịch mở và khóa mặc định?" }[kind];
  lvConfirm(msg, function () { lvSet({ kind: kind, week: LV.adm.week }); });
}
function lvPause() {
  const on = !LV.adm.paused;
  lvConfirm(on ? "Tạm dừng mở các tuần sau? Tuần đang mở không bị ảnh hưởng." : "Tiếp tục mở tuần theo lịch?", function () { lvSet({ kind: "pause", on: on }); });
}
function lvMode() {
  lvSheet("Ai dùng được", '<div class="grp">' + [["PILOT", "Chỉ tài khoản thử"], ["ALL", "Mọi nhân viên"], ["OFF", "Tắt (chỉ Admin)"]].map(function (m) {
    return row({ title: m[1], right: LV.adm.mode === m[0] ? "✓" : "", tone: "blue", onclick: "lvModeSet('" + m[0] + "')" });
  }).join("") + '</div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button></div>');
}
function lvModeSet(m) {
  closeLayer();
  if (m === "ALL") lvConfirm("Mở đăng ký nghỉ cho TẤT CẢ nhân viên có mã nhân viên?", function () { lvSet({ kind: "mode", mode: m }); });
  else lvSet({ kind: "mode", mode: m });
}
function lvLockSheet() {
  const cw = LV.adm.weeks.filter(function (w) { return w.week === LV.adm.week; })[0];
  lvSheet("Gia hạn hoặc đổi giờ khóa", '<div class="grp"><div class="cell"><div class="txt"><div class="t">Khóa lúc</div></div><input type="datetime-local" id="lvLockAt" value="' + esc(cw ? cw.lockAtInput : "") + '" style="border:none;background:none;color:var(--blue);font:inherit;font-size:16px"></div></div><div class="acts" style="padding:0 16px 12px"><button class="btn plain" onclick="closeLayer()">Đóng</button><button class="btn pri" onclick="lvLockGo()">Lưu</button></div>');
}
function lvLockGo() {
  const v = ($("lvLockAt") || {}).value || "";
  if (!v) { toast("Chưa chọn giờ"); return; }
  closeLayer(); lvSet({ kind: "setLock", week: LV.adm.week, lockAt: v.slice(0, 16) });
}
function lvRangeSheet() {
  const a = LV.adm, base = a.week || "";
  lvSheet("Cấm theo khoảng ngày", '<div class="grp"><div class="cell"><div class="txt"><div class="t">Từ ngày</div></div><input type="date" id="lvFrom" value="' + esc(base) + '" style="border:none;background:none;color:var(--blue);font:inherit;font-size:16px"></div><div class="cell"><div class="txt"><div class="t">Đến ngày</div></div><input type="date" id="lvTo" value="' + esc(base) + '" style="border:none;background:none;color:var(--blue);font:inherit;font-size:16px"></div></div>' +
    (a.blockedAll.length ? '<div class="ft" style="text-align:left">Đang cấm: ' + esc(a.blockedAll.map(function (d) { return d.slice(8) + "/" + d.slice(5, 7); }).join(", ")) + '</div>' : '') +
    '<div class="acts" style="padding:0 16px 12px"><button class="btn no" onclick="lvRangeGo(true)">Cấm</button><button class="btn ok" onclick="lvRangeGo(false)">Bỏ cấm</button></div>');
}
function lvRangeGo(on) {
  const f = ($("lvFrom") || {}).value, t = ($("lvTo") || {}).value;
  if (!f || !t || t < f) { toast("Khoảng ngày chưa đúng"); return; }
  closeLayer(); lvSet({ kind: "blockRange", from: f, to: t, on: on });
}
