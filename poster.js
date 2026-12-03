/* poster.js v2 - "Poster công việc" (chỉ Admin): chọn người theo cây, gửi ngay vào nhóm hoặc nhắn riêng, cài gửi định kỳ. Nạp sau sales.js.
Dùng: S, api, esc, toast, tap, haptic, render
v2: chọn nhóm nhận, nhắn riêng từng người (mặc định tắt), gửi định kỳ (bật tắt, giờ, nhóm, nhắn riêng). Mặc định nhóm nhận là Test bot WAP (mã TES1). */
const PS = { sel: {}, busy: false, max: 30, gsel: null, dm: false, cfg: null, saving: false };

function psData() { return (S.cache && S.cache.poster) || {}; }
function psPeople() { return psData().people || []; }
function psGroups() { return psData().groups || []; }
function psMax() { return psData().max || PS.max; }

function psInit() {
  const d = psData();
  if (!PS.gsel) { PS.gsel = {}; psGroups().forEach(function (g) { if (g.code === "TES1") PS.gsel[g.code] = 1; }); }
  if (!PS.cfg && d.cfg) {
    const c = d.cfg;
    PS.cfg = { on: !!c.on, time: c.time || "07:00", dm: !!c.dm, groups: {} };
    (c.groups || []).forEach(function (x) { PS.cfg.groups[x] = 1; });
  }
}

/* Dựng cây: gốc = người không có quản lý trong danh sách; vòng lặp quản lý (nếu có) cũng được đưa ra gốc */
function psTree() {
  const list = psPeople(), ids = {}, kids = {}, roots = [];
  list.forEach(function (p) { ids[p.id] = p; });
  list.forEach(function (p) {
    if (p.managerId && ids[p.managerId] && p.managerId !== p.id) { (kids[p.managerId] = kids[p.managerId] || []).push(p); }
    else roots.push(p);
  });
  const seen = {};
  function mark(id) { if (seen[id]) return; seen[id] = 1; (kids[id] || []).forEach(function (k) { mark(k.id); }); }
  roots.forEach(function (r) { mark(r.id); });
  list.forEach(function (p) { if (!seen[p.id]) { roots.push(p); mark(p.id); } });
  return { kids: kids, roots: roots };
}

function psBranch(id, kids, out, seen) {
  if (seen[id]) return out;
  seen[id] = 1; out.push(id);
  (kids[id] || []).forEach(function (k) { psBranch(k.id, kids, out, seen); });
  return out;
}

function psCount() { return Object.keys(PS.sel).length; }

/* Bấm 1 người: nếu có cấp dưới thì chọn hoặc bỏ cả nhánh; bấm lại vào 1 người cấp dưới để bỏ riêng */
function psTog(id) {
  tap();
  const t = psTree(), on = !PS.sel[id];
  psBranch(id, t.kids, [], {}).forEach(function (x) { if (on) PS.sel[x] = 1; else delete PS.sel[x]; });
  render();
}
function psAll(on) {
  tap(); PS.sel = {};
  if (on) psPeople().forEach(function (p) { PS.sel[p.id] = 1; });
  render();
}
function psGTog(code) { tap(); if (PS.gsel[code]) delete PS.gsel[code]; else PS.gsel[code] = 1; render(); }
function psDm() { tap(); PS.dm = !PS.dm; render(); }
function psCOn() { tap(); PS.cfg.on = !PS.cfg.on; render(); }
function psCG(code) { tap(); if (PS.cfg.groups[code]) delete PS.cfg.groups[code]; else PS.cfg.groups[code] = 1; render(); }
function psCDm() { tap(); PS.cfg.dm = !PS.cfg.dm; render(); }
function psTime(v) { if (PS.cfg) PS.cfg.time = v; }

function psBox(on) { return '<span style="font-size:20px;margin-right:10px;color:' + (on ? "var(--blue)" : "var(--sub)") + '">' + (on ? "\u2611" : "\u2610") + "</span>"; }

function psRow(p, depth, kids, seen) {
  if (seen[p.id]) return "";
  seen[p.id] = 1;
  const on = !!PS.sel[p.id], n = (kids[p.id] || []).length;
  let h = '<div class="cell" data-id="' + esc(p.id) + '" onclick="psTog(this.dataset.id)" style="padding-left:' + (16 + depth * 22) + 'px">' + psBox(on) +
    '<div class="txt"><div class="t">' + esc(p.name) + '</div>' + (n ? '<div class="s">' + n + " người cấp dưới</div>" : "") + '</div></div>';
  (kids[p.id] || []).forEach(function (k) { h += psRow(k, depth + 1, kids, seen); });
  return h;
}

function psGroupRows(sel, fn) {
  return psGroups().map(function (g) {
    return '<div class="cell" data-code="' + esc(g.code) + '" onclick="' + fn + '(this.dataset.code)">' + psBox(!!sel[g.code]) +
      '<div class="txt"><div class="t">' + esc(g.name) + '</div><div class="s">' + g.count + " thành viên</div></div></div>";
  }).join("");
}

function viewPoster() {
  if (!S.me || !S.me.isAdmin) return '<div class="empty"><b>Chỉ Admin</b>Mục này chỉ dành cho Admin.</div>';
  const list = psPeople();
  if (!list.length) return '<div class="empty"><b>Chưa có danh sách nhân viên</b>Đổi tab rồi quay lại để thử lại.</div>';
  psInit();
  const t = psTree(), seen = {}, c = psCount(), max = psMax(), ng = Object.keys(PS.gsel).length;
  const can = !PS.busy && c > 0 && c <= max && (ng > 0 || PS.dm);
  let h = '<div class="hd">1. Chọn người</div><div class="subt">Chọn 1 trưởng nhóm sẽ chọn cả nhánh, bấm từng người để bỏ riêng.</div>';
  h += '<div style="display:flex;gap:8px;margin:0 16px 10px">' +
    '<button class="chip" style="min-height:36px;padding:6px 14px" onclick="psAll(true)">Chọn tất</button>' +
    '<button class="chip" style="min-height:36px;padding:6px 14px" onclick="psAll(false)">Bỏ tất</button>' +
    '<span style="margin-left:auto;align-self:center;font-size:13px;color:' + (c > max ? "#D9483B" : "var(--sub)") + '">Đã chọn ' + c + "/" + max + "</span></div>";
  h += '<div class="grp">';
  t.roots.forEach(function (r) { h += psRow(r, 0, t.kids, seen); });
  h += "</div>";
  h += '<div class="hd">2. Gửi tới</div><div class="grp">' + psGroupRows(PS.gsel, "psGTog") +
    '<div class="cell" onclick="psDm()">' + psBox(PS.dm) + '<div class="txt"><div class="t">Nhắn riêng từng người đã chọn</div><div class="s wrap">Mỗi người nhận poster của chính mình. Ai chưa nhắn bot sẽ bị bỏ qua và báo lại.</div></div></div></div>';
  h += '<div class="grp"><button class="btn pri wide" onclick="psSend()"' + (can ? "" : " disabled") + ">" + (PS.busy ? "Đang vẽ và gửi…" : "Gửi ngay") + "</button></div>";
  h += '<div class="ft">Mỗi ảnh tối đa 8 người. Việc đang chờ duyệt báo cáo không hiện trên poster. Mỗi nhóm chỉ nhận poster của thành viên nhóm đó (người quản lý nhóm và cấp dưới). Vẽ ảnh mất khoảng nửa phút, vui lòng đợi.</div>';
  if (PS.cfg) {
    h += '<div class="hd">Gửi định kỳ mỗi ngày</div><div class="grp">' +
      '<div class="cell" onclick="psCOn()">' + psBox(PS.cfg.on) + '<div class="txt"><div class="t">Bật gửi định kỳ</div><div class="s">' + (PS.cfg.on ? "Đang bật" : "Đang tắt") + "</div></div></div>" +
      '<div class="cell"><div class="txt"><div class="t">Giờ gửi</div></div><input type="time" value="' + esc(PS.cfg.time) + '" onchange="psTime(this.value)" style="font-size:17px;border:none;background:var(--fill);color:var(--text);border-radius:8px;padding:6px 8px"></div></div>';
    h += '<div class="hd">Nhóm nhận poster định kỳ</div><div class="grp">' + psGroupRows(PS.cfg.groups, "psCG") +
      '<div class="cell" onclick="psCDm()">' + psBox(PS.cfg.dm) + '<div class="txt"><div class="t">Nhắn riêng từng thành viên</div><div class="s wrap">Mặc định tắt. Ai chưa nhắn bot sẽ bị bỏ qua và báo Admin.</div></div></div></div>';
    h += '<div class="grp"><button class="btn pri wide" onclick="psSave()"' + (PS.saving ? " disabled" : "") + ">" + (PS.saving ? "Đang lưu…" : "Lưu cài đặt định kỳ") + "</button></div>";
    h += '<div class="ft">Mỗi nhóm nhận poster của toàn bộ thành viên nhóm (chỉ người đang có việc). Đến giờ cài, bot tự gửi 1 lần mỗi ngày. Lưu lại cài đặt thì hôm nay gửi lại từ đầu nếu chưa quá 3 giờ sau giờ cài.</div>';
  }
  return h;
}

async function psSend() {
  if (PS.busy) return;
  const ids = Object.keys(PS.sel), gs = Object.keys(PS.gsel);
  if (!ids.length) { toast("Chưa chọn người nào"); return; }
  if (ids.length > psMax()) { toast("Tối đa " + psMax() + " người mỗi lần"); return; }
  if (!gs.length && !PS.dm) { toast("Chưa chọn nơi gửi"); return; }
  tap(); PS.busy = true; render();
  try {
    const r = await api("posterSend", { userIds: ids, groups: gs, dm: PS.dm });
    if (r && r.ok) { haptic("success"); toast(r.message || "Đã gửi"); }
    else { haptic("error"); toast((r && r.message) || "Gửi lỗi"); }
  } catch (e) { haptic("error"); if (!e || e.message !== "stop") toast("Không kết nối được máy chủ"); }
  PS.busy = false; render();
}

async function psSave() {
  if (PS.saving || !PS.cfg) return;
  if (!/^\d{1,2}:\d{2}$/.test(String(PS.cfg.time || ""))) { toast("Chọn giờ gửi"); return; }
  tap(); PS.saving = true; render();
  try {
    const r = await api("posterSave", { on: PS.cfg.on, time: PS.cfg.time, groups: Object.keys(PS.cfg.groups), dm: PS.cfg.dm });
    if (r && r.ok) { haptic("success"); toast(r.message || "Đã lưu"); if (S.cache.poster) S.cache.poster.cfg = r.data; }
    else { haptic("error"); toast((r && r.message) || "Lưu lỗi"); }
  } catch (e) { haptic("error"); if (!e || e.message !== "stop") toast("Không kết nối được máy chủ"); }
  PS.saving = false; render();
}
