const LIBHUB_QR_CONFIG = {
  BANK_ID: "MB",
  ACCOUNT_NO: "6767676767",
  ACCOUNT_NAME: "LibHub"
};

function ensureQrModalStyles() {
  if (document.getElementById("libhubQrModalStyles")) return;
  const style = document.createElement("style");
  style.id = "libhubQrModalStyles";
  style.textContent = `
    .lh-qr-backdrop{position:fixed;inset:0;z-index:300;background:rgba(15,23,42,.62);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px}
    .lh-qr-backdrop.hidden{display:none}
    .lh-qr-card{width:min(420px,95vw);background:#fff;border-radius:18px;padding:24px;box-shadow:0 22px 55px rgba(15,23,42,.34);text-align:center;position:relative;border-top:4px solid #141ED2;font-family:"Segoe UI",Arial,sans-serif}
    .lh-qr-close{position:absolute;top:14px;right:14px;width:32px;height:32px;border-radius:50%;border:0;background:#eef2ff;color:#141ED2;font-size:18px;cursor:pointer;display:grid;place-items:center;font-weight:700}
    .lh-qr-close:hover{background:#dbe4ff}
    .lh-qr-title{margin:0 0 6px;font-size:18px;font-weight:800;color:#141ED2;padding:0 26px}
    .lh-qr-sub{margin:0 0 14px;font-size:13px;color:#667085}
    .lh-qr-img-wrap{display:inline-flex;padding:10px;border:1.5px solid #dbe4ff;border-radius:14px;background:#f8faff;margin-bottom:14px}
    .lh-qr-img-wrap img{width:220px;height:auto;max-height:260px;object-fit:contain;display:block;border-radius:8px}
    .lh-qr-info{background:#f8faff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;margin-bottom:16px;text-align:left;font-size:13.5px;display:flex;flex-direction:column;gap:6px;color:#26334a}
    .lh-qr-info-row{display:flex;justify-content:space-between;gap:10px}
    .lh-qr-info-row span{color:#667085}
    .lh-qr-info-row strong{color:#172b55;text-align:right;word-break:break-word}
    .lh-qr-confirm{width:100%;padding:13px;border:0;border-radius:10px;background:#141ED2;color:#fff;font-weight:700;font-size:15px;cursor:pointer;transition:background .15s}
    .lh-qr-confirm:hover:not(:disabled){background:#0f17a8}
    .lh-qr-confirm:disabled{opacity:.65;cursor:not-allowed}
    .lh-qr-cancel{width:100%;margin-top:8px;padding:10px;border:1px solid #ccd3df;border-radius:10px;background:#fff;color:#475467;font-weight:700;font-size:14px;cursor:pointer}
    .lh-qr-cancel:hover:not(:disabled){background:#f8fafc;color:#172b55}
  `;
  document.head.appendChild(style);
}

function buildVietQrUrl(amount, addInfo) {
  const { BANK_ID, ACCOUNT_NO, ACCOUNT_NAME } = LIBHUB_QR_CONFIG;
  return `https://img.vietqr.io/image/${BANK_ID}-${ACCOUNT_NO}-compact2.png?amount=${Number(amount || 0)}&addInfo=${encodeURIComponent(addInfo || "")}&accountName=${encodeURIComponent(ACCOUNT_NAME)}`;
}

window.openQrPaymentModal = function ({ title, subtitle, feeLabel, itemLabel, amount = 10000, addInfo = "", onConfirm }) {
  ensureQrModalStyles();

  let backdrop = document.getElementById("sharedQrPaymentModal");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "sharedQrPaymentModal";
    backdrop.className = "lh-qr-backdrop hidden";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.innerHTML = `
      <div class="lh-qr-card">
        <button type="button" id="lhQrCloseBtn" class="lh-qr-close" aria-label="Đóng">×</button>
        <h2 id="lhQrTitle" class="lh-qr-title"></h2>
        <p class="lh-qr-sub">Quét mã VietQR bằng ứng dụng ngân hàng để thanh toán</p>
        <div class="lh-qr-img-wrap">
          <img id="lhQrImage" alt="Mã QR thanh toán MB Bank" onerror="this.onerror=null;this.src='img/qr-register.png'">
        </div>
        <div class="lh-qr-info">
          <div class="lh-qr-info-row"><span>Ngân hàng:</span><strong>MB Bank</strong></div>
          <div class="lh-qr-info-row"><span>Chủ tài khoản:</span><strong>${LIBHUB_QR_CONFIG.ACCOUNT_NAME}</strong></div>
          <div class="lh-qr-info-row"><span>Khoản thu:</span><strong id="lhQrFeeLabel"></strong></div>
          <div class="lh-qr-info-row"><span>Số tiền:</span><strong id="lhQrAmount" style="color:#141ED2"></strong></div>
          <div class="lh-qr-info-row"><span>Nội dung CK:</span><strong id="lhQrAddInfo"></strong></div>
        </div>
        <button type="button" id="lhQrConfirmBtn" class="lh-qr-confirm">Chuyển khoản thành công</button>
        <button type="button" id="lhQrCancelBtn" class="lh-qr-cancel">Huỷ</button>
      </div>`;
    document.body.appendChild(backdrop);
  }

  const titleEl = document.getElementById("lhQrTitle");
  const imgEl = document.getElementById("lhQrImage");
  const feeEl = document.getElementById("lhQrFeeLabel");
  const amountEl = document.getElementById("lhQrAmount");
  const addInfoEl = document.getElementById("lhQrAddInfo");
  const confirmBtn = document.getElementById("lhQrConfirmBtn");
  const cancelBtn = document.getElementById("lhQrCancelBtn");
  const closeBtn = document.getElementById("lhQrCloseBtn");

  titleEl.textContent = title || "Thanh toán QR - MB Bank";
  const subEl = backdrop.querySelector(".lh-qr-sub");
  if (subEl) {
    subEl.textContent = subtitle || "Quét mã VietQR bằng ứng dụng ngân hàng để thanh toán";
  }
  feeEl.textContent = feeLabel || itemLabel || "Phí dịch vụ thư viện";
  amountEl.textContent = `${Number(amount || 0).toLocaleString("vi-VN")} VNĐ`;
  addInfoEl.textContent = addInfo || "LIBHUB";
  imgEl.src = buildVietQrUrl(amount, addInfo);

  let isSubmitting = false;
  const closeModal = () => {
    if (isSubmitting) return;
    backdrop.classList.add("hidden");
  };

  closeBtn.onclick = closeModal;
  cancelBtn.onclick = closeModal;
  backdrop.onclick = e => {
    if (e.target === backdrop) closeModal();
  };

  confirmBtn.disabled = false;
  confirmBtn.textContent = "Chuyển khoản thành công";
  confirmBtn.onclick = async () => {
    if (isSubmitting) return;
    isSubmitting = true;
    confirmBtn.disabled = true;
    cancelBtn.disabled = true;
    confirmBtn.textContent = "Đang xử lý...";
    try {
      await onConfirm?.();
      backdrop.classList.add("hidden");
    } finally {
      isSubmitting = false;
      confirmBtn.disabled = false;
      cancelBtn.disabled = false;
      confirmBtn.textContent = "Chuyển khoản thành công";
    }
  };

  backdrop.classList.remove("hidden");
};
