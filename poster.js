/* poster.js v1 - "Poster công việc" (chỉ Admin): chọn người theo cây, bấm Gửi ngay để gửi ảnh timeline vào nhóm Test. Nạp sau sales.js.
Dùng: S, api, esc, toast, tap, haptic, render
Đợt 2: chỉ gửi vào nhóm Test. Chọn nhóm khác, gửi riêng từng người và gửi định kỳ sẽ làm ở Đợt 3. */
const PS = { sel: {}, busy: false, max: 30 };

function psPeople() { const d = S.cache && S.cache.poster; return d && d.people ? d.people : []; }
function psMax() { const d = S.cache && S.cache.poster; return d && d.max ? d.max : PS.max; }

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

function psRow(p, depth, kids, seen) {
  if (seen[p.id]) return "";
  seen[p.id] = 1;
  const on = !!PS.sel[p.id], n = (kids[p.id] || []).length;
  let h = '<div class="cell" data-id="' + esc(p.id) + '" onclick="psTog(this.dataset.id)" style="padding-left:' + (16 + depth * 22) + 'px">' +
    '<span style="font-size:20px;margin-right:10px;color:' + (on ? "var(--blue)" : "var(--sub)") + '">' + (on ? "\u2611" : "\u2610") + '</span>' +
    '<div class="txt"><div class="t">' + esc(p.name) + '</div>' + (n ? '<div class="s">' + n + " người cấp dưới</div>" : "") + '</div></div>';
  (kids[p.id] || []).forEach(function (k) { h += psRow(k, depth + 1, kids, seen); });
  return h;
}

function viewPoster() {
  if (!S.me || !S.me.isAdmin) return '<div class="empty"><b>Chỉ Admin</b>Mục này chỉ dành cho Admin.</div>';
  const list = psPeople();
  if (!list.length) return '<div class="empty"><b>Chưa có danh sách nhân viên</b>Đổi tab rồi quay lại để thử lại.</div>';
  const t = psTree(), seen = {}, c = psCount(), max = psMax();
  let h = '<div class="subt">Chọn người cần vẽ timeline công việc. Chọn 1 trưởng nhóm sẽ chọn cả nhánh, bấm từng người để bỏ riêng. Đợt này ảnh gửi vào nhóm Test.</div>';
  h += '<div style="display:flex;gap:8px;margin:0 16px 10px">' +
    '<button class="chip" style="min-height:36px;padding:6px 14px" onclick="psAll(true)">Chọn tất</button>' +
    '<button class="chip" style="min-height:36px;padding:6px 14px" onclick="psAll(false)">Bỏ tất</button>' +
    '<span style="margin-left:auto;align-self:center;font-size:13px;color:' + (c > max ? "#D9483B" : "var(--sub)") + '">Đã chọn ' + c + "/" + max + "</span></div>";
  h += '<div class="grp">';
  t.roots.forEach(function (r) { h += psRow(r, 0, t.kids, seen); });
  h += "</div>";
  h += '<div class="grp"><button class="btn pri wide" onclick="psSend()"' + (PS.busy || !c || c > max ? " disabled" : "") + ">" + (PS.busy ? "Đang vẽ và gửi…" : "Gửi ngay vào nhóm Test") + "</button></div>";
  h += '<div class="ft">Mỗi ảnh tối đa 8 người. Việc đang chờ duyệt báo cáo không hiện trên poster. Vẽ ảnh mất khoảng nửa phút, vui lòng đợi.</div>';
  return h;
}

async function psSend() {
  if (PS.busy) return;
  const ids = Object.keys(PS.sel);
  if (!ids.length) { toast("Chưa chọn người nào"); return; }
  if (ids.length > psMax()) { toast("Tối đa " + psMax() + " người mỗi lần"); return; }
  tap(); PS.busy = true; render();
  try {
    const r = await api("posterSend", { userIds: ids });
    if (r && r.ok) { haptic("success"); toast(r.message || "Đã gửi"); }
    else { haptic("error"); toast((r && r.message) || "Gửi lỗi"); }
  } catch (e) { haptic("error"); if (!e || e.message !== "stop") toast("Không kết nối được máy chủ"); }
  PS.busy = false; render();
}
