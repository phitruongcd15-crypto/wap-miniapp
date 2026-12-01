/* sales.js v2 - "Doanh số" (chỉ Admin): nhúng trang winmart-dashboard vào Mini App WAP. Nạp sau week.js.
   Dùng: S, tap, haptic, toast, $, esc, goTab
   Cách hoạt động: trang dashboard (~12 MB) nằm trong 1 lớp phủ #salesBox gắn vào <body>, KHÔNG nằm trong #app,
   vì render() ghi đè #app liên tục và sẽ làm iframe tải lại. Chỉ tải khi Admin bấm "Mở dashboard".
   Trang dashboard cùng tên miền (phitruongcd15-crypto.github.io) nên sau này Mini App đọc được dữ liệu trong khung (salesWin). */
const SALES_URL = "https://phitruongcd15-crypto.github.io/winmart-dashboard/";
const SALES_WIDE_W = 820; /* bề ngang "Xem rộng" (px): trang chạy bố cục máy tính bảng rồi thu nhỏ vừa màn hình */
const SL = { opened: false, t0: 0, tick: null, wide: false };

/* index.html gọi viewSales qua bảng hàm; nội dung thật do lớp phủ vẽ nên #app để trống */
function viewSales() { return ""; }

function salesIsAdmin() { return !!(S.me && S.me.isAdmin); }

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
  if (!salesIsAdmin()) return;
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
  if (!salesIsAdmin()) return;
  salesOpen();
}

function salesBack() { goTab("more"); }

/* Cửa sổ của trang dashboard (cùng tên miền) để các bước sau đọc dữ liệu trong khung; null nếu chưa mở */
function salesWin() {
  const f = $("salesFrame");
  try { return f && f.contentWindow && f.contentWindow.document ? f.contentWindow : null; } catch (e) { return null; }
}

/* Gọi sau mỗi lần render(): hiện lớp phủ khi đang ở tab Doanh số (Admin), ẩn ở nơi khác. Iframe vẫn giữ nguyên. */
function salesSync() {
  const on = salesIsAdmin() && S.tab === "sales" && !S.stack.length;
  if (!on) { const b = $("salesBox"); if (b) b.style.display = "none"; return; }
  const b = salesBox();
  const tb = document.querySelector(".tabbar");
  b.style.bottom = (tb ? tb.offsetHeight : 0) + "px";
  b.style.display = "flex";
  salesLayout();
}
