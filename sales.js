/* sales.js v3 - "Doanh số" (chỉ Admin): nhúng trang winmart-dashboard vào Mini App WAP. Nạp sau week.js.
   Dùng: S, tap, haptic, toast, $, esc, goTab
   Cách hoạt động: trang dashboard (~12 MB) nằm trong 1 lớp phủ #salesBox gắn vào <body>, KHÔNG nằm trong #app,
   vì render() ghi đè #app liên tục và sẽ làm iframe tải lại. Chỉ tải khi Admin bấm "Mở dashboard".
   Trang dashboard cùng tên miền (phitruongcd15-crypto.github.io) nên sau này Mini App đọc được dữ liệu trong khung (salesWin). */
const SALES_URL = "https://phitruongcd15-crypto.github.io/winmart-dashboard/";
const SALES_WIDE_W = 820; /* bề ngang "Xem rộng" (px): trang chạy bố cục máy tính bảng rồi thu nhỏ vừa màn hình */
const SL = { opened: false, t0: 0, tick: null, wide: false, blob: null, name: "" };

/* index.html gọi viewSales qua bảng hàm; nội dung thật do lớp phủ vẽ nên #app để trống */
function viewSales() { return ""; }

function salesIsAdmin() { return !!(S.me && S.me.isAdmin); }
function salesCanView() { return !!(S.me && (S.me.isAdmin || (S.me.perms || []).indexOf("viewSales") >= 0)); }

function salesBox() {
  let b = $("salesBox");
  if (b) return b;
  b = document.createElement("div");
  b.id = "salesBox";
  b.style.cssText = "position:fixed;left:0;right:0;top:0;bottom:0;z-index:30;display:none;flex-direction:column;background:var(--bg);color:var(--text)";
  b.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between;padding:calc(8px + env(safe-area-inset-top)) 16px 6px;min-height:40px;border-bottom:.5px solid var(--sep)">' +
      '<button onclick="salesBack()" style="border:none;background:none;color:var(--blue);font-size:17px;padding:6px 0">‹ Thêm</button>' +
      '<b style="font-size:16px">Doanh số</b>' +
      '<span style="display:flex;gap:16px"><button id="salesWide" onclick="salesWide()" style="border:none;background:none;color:var(--blue);font-size:15px;padding:6px 0;visibility:hidden">Xem rộng</button>' +
      '<button id="salesReload" onclick="salesReload()" style="border:none;background:none;color:var(--blue);font-size:15px;padding:6px 0;visibility:hidden">Tải lại</button></span>' +
    '</div>' +
    '<div id="salesBody" style="position:relative;flex:1;min-height:0;overflow:hidden"></div>';
  document.body.appendChild(b);
  salesStart();
  return b;
}

function salesStart() {
  const body = $("salesBody");
  if (!body) return;
  body.innerHTML =
    '<div style="padding:48px 32px;text-align:center">' +
      '<div style="font-size:20px;font-weight:700;margin-bottom:8px">Dashboard doanh số</div>' +
      '<div style="font-size:14px;color:var(--sub);line-height:1.45;margin-bottom:22px">Trang nặng khoảng 12 MB, chỉ tải khi bạn bấm nút. Lần đầu có thể mất vài giây.</div>' +
      '<button class="btn pri" style="flex:none;padding:12px 28px" onclick="salesOpen()">Mở dashboard</button>' +
    '</div>';
}

function salesOpen() {
  if (!salesCanView()) return;
  tap();
  const body = $("salesBody");
  if (!body) return;
  SL.opened = true; SL.t0 = Date.now();
  body.innerHTML =
    '<iframe id="salesFrame" title="Dashboard doanh số" style="position:absolute;left:0;top:0;width:100%;height:100%;border:0;background:var(--bg)"></iframe>' +
    '<div id="salesLoad" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:var(--bg);color:var(--sub);font-size:14px;text-align:center;padding:0 32px">' +
      '<div>Đang tải dashboard…</div><div id="salesSec" style="font-size:13px">0 giây</div></div>';
  const f = $("salesFrame");
  f.onload = function () {
    if (SL.tick) { clearInterval(SL.tick); SL.tick = null; }
    const sec = Math.round((Date.now() - SL.t0) / 100) / 10;
    const l = $("salesLoad"); if (l) l.style.display = "none";
    const r = $("salesReload"); if (r) r.style.visibility = "visible";
    const w = $("salesWide"); if (w) w.style.visibility = "visible";
    salesLayout();
    salesHook();
    toast("Đã tải xong sau " + sec + " giây");
  };
  salesLayout();
  f.src = SALES_URL;
  if (SL.tick) clearInterval(SL.tick);
  SL.tick = setInterval(function () {
    const s = $("salesSec"); if (s) s.textContent = Math.round((Date.now() - SL.t0) / 1000) + " giây";
  }, 500);
}

/* Chế độ thường: khung 100%. Chế độ rộng: khung SALES_WIDE_W px rồi thu nhỏ (scale) vừa bề ngang màn hình. */
function salesLayout() {
  const f = $("salesFrame"), body = $("salesBody");
  const b = $("salesWide"); if (b) b.textContent = SL.wide ? "Xem thường" : "Xem rộng";
  if (!f || !body) return;
  const w = body.clientWidth, h = body.clientHeight;
  if (SL.wide && w > 0 && h > 0) {
    const sc = w / SALES_WIDE_W;
    f.style.width = SALES_WIDE_W + "px"; f.style.height = Math.ceil(h / sc) + "px";
    f.style.transformOrigin = "0 0"; f.style.transform = "scale(" + sc + ")";
  } else {
    f.style.width = "100%"; f.style.height = "100%"; f.style.transform = "none";
  }
}
function salesWide() { tap(); SL.wide = !SL.wide; salesLayout(); }
window.addEventListener("resize", function () { salesLayout(); });

function salesReload() {
  tap();
  if (!salesCanView()) return;
  salesOpen();
}

function salesBack() { goTab(S.me && S.me.isAdmin ? "more" : "mine"); }

/* Cửa sổ của trang dashboard (cùng tên miền) để các bước sau đọc dữ liệu trong khung; null nếu chưa mở */
function salesWin() {
  const f = $("salesFrame");
  try { return f && f.contentWindow && f.contentWindow.document ? f.contentWindow : null; } catch (e) { return null; }
}


/* ===== v3: nút "tải PNG" của Dashboard trong Mini App =====
   Trên iPhone, thẻ <a download> làm khung Dashboard kẹt. Ở đây chặn việc tải file PNG trong khung, thay bằng:
   gửi ảnh vào NHÓM TEST (qua Apps Script, action salesPhoto, chỉ Admin) + nút "Lưu vào Ảnh" (chia sẻ của hệ điều hành).
   Không sửa code Dashboard: chỉ móc vào cửa sổ khung (cùng tên miền) mỗi lần khung tải xong. */
function salesHook() {
  const w = salesWin();
  if (!w || w.__wapHook) return;
  try {
    const blobs = {};
    const oc = w.URL.createObjectURL.bind(w.URL);
    w.URL.createObjectURL = function (b) { const u = oc(b); try { blobs[u] = b; } catch (e) {} return u; };
    const A = w.HTMLAnchorElement.prototype, oclick = A.click;
    A.click = function () {
      const href = String(this.href || ""), b = blobs[href];
      if (this.download && b && /image\/png/.test(b.type || "") ) { if (!salesIsAdmin()) { toast("Chỉ Admin dùng được nút tải ảnh"); return; } salesPhotoSend(b, this.download); return; }
      return oclick.apply(this, arguments);
    };
    w.__wapHook = true;
  } catch (e) {}
}

function salesBlobB64(b) {
  return new Promise(function (ok, bad) {
    const r = new FileReader();
    r.onload = function () { ok(String(r.result || "")); };
    r.onerror = function () { bad(new Error("read")); };
    r.readAsDataURL(b);
  });
}

async function salesPhotoSend(b, name) {
  SL.blob = b; SL.name = name || "dashboard.png";
  salesBar("Đang gửi ảnh vào nhóm test…", false);
  try {
    const dataUrl = await salesBlobB64(b);
    const r = await api("salesPhoto", { png: dataUrl, cap: "📊 Ảnh từ Dashboard (Mini App) · " + SL.name });
    if (r && r.ok) { haptic("success"); salesBar("✓ Đã gửi vào nhóm test", true); }
    else { haptic("error"); salesBar("Gửi lỗi: " + ((r && r.message) || "không rõ"), true); }
  } catch (e) {
    haptic("error"); salesBar("Gửi lỗi: " + (e && e.message ? e.message : "mạng"), true);
  }
}

/* Thanh nhỏ phía dưới khung: trạng thái gửi + nút Lưu vào Ảnh + Đóng */
function salesBar(msg, done) {
  let bar = $("salesBar");
  const body = $("salesBody");
  if (!body) return;
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "salesBar";
    bar.style.cssText = "position:absolute;left:10px;right:10px;bottom:10px;z-index:5;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--card,#fff);color:var(--text);box-shadow:0 2px 12px rgba(0,0,0,.25);font-size:14px";
    body.appendChild(bar);
  }
  let canShare = false;
  try {
    const f = new File([SL.blob], SL.name || "dashboard.png", { type: "image/png" });
    canShare = !!(navigator.canShare && navigator.canShare({ files: [f] }));
  } catch (e) {}
  bar.innerHTML = '<span style="flex:1">' + esc(msg) + '</span>' +
    (done && SL.blob && canShare ? '<button onclick="salesShare()" style="border:none;background:none;color:var(--blue);font-size:15px;padding:4px 6px">Lưu vào Ảnh</button>' : '') +
    (done ? '<button onclick="salesBarClose()" style="border:none;background:none;color:var(--blue);font-size:15px;padding:4px 6px">Đóng</button>' : '');
}
function salesBarClose() { const b = $("salesBar"); if (b) b.remove(); }

/* Phải gọi từ thao tác bấm nút (iOS yêu cầu) */
async function salesShare() {
  tap();
  try {
    const f = new File([SL.blob], SL.name || "dashboard.png", { type: "image/png" });
    await navigator.share({ files: [f] });
  } catch (e) {
    if (!e || e.name !== "AbortError") toast("Máy không cho chia sẻ ảnh từ đây. Giữ ảnh trong nhóm test rồi chọn Lưu.");
  }
}

/* Gọi sau mỗi lần render(): hiện lớp phủ khi đang ở tab Doanh số (Admin), ẩn ở nơi khác. Iframe vẫn giữ nguyên. */
function salesSync() {
  const on = salesCanView() && S.tab === "sales" && !S.stack.length;
  if (!on) { const b = $("salesBox"); if (b) b.style.display = "none"; return; }
  const b = salesBox();
  const tb = document.querySelector(".tabbar");
  b.style.bottom = (tb ? tb.offsetHeight : 0) + "px";
  b.style.display = "flex";
  salesLayout();
}
