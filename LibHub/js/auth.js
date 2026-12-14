const SESSION_KEY = 'libhub_session_v1';

function getSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
}
function logout() { location.href = 'logout.html'; }
function requireRole(role) {
  const s = getSession();
  if (!s) { location.replace('index.html'); return false; }
  if (role && s.role !== role) { location.replace(s.role === 'reader' ? 'reader-home.html' : 'admin.html'); return false; }
  return true;
}
function setupAuthUI() {
  const s = getSession(); if (!s) return;
  const user = document.querySelector('.topbar .user');
  if (user) {
    user.innerHTML = `👤 ${s.role === 'admin' ? 'Quản trị viên' : `Độc giả: ${escapeHTML(s.name || s.username)}`} <button type="button" class="auth-logout" onclick="logout()">Đăng xuất</button>`;
  }
}

function switchAuthTab(tab, preserveSuccess = false) {
  const isRegister = tab === 'register';
  const loginForm = document.getElementById('loginForm'), regForm = document.getElementById('registerForm');
  const subtitle = document.getElementById('authSubtitle'), loginErr = document.getElementById('loginError');
  const regErr = document.getElementById('registerError'), loginSuccess = document.getElementById('loginSuccess');
  if (!loginForm || !regForm) return;
  loginForm.classList.toggle('hidden', isRegister);
  regForm.classList.toggle('hidden', !isRegister);
  document.querySelectorAll('.auth-tab').forEach(btn => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  if (subtitle) subtitle.textContent = isRegister ? 'Đăng ký tài khoản độc giả' : 'Đăng nhập hệ thống thư viện';
  if (loginErr) loginErr.textContent = '';
  if (regErr) regErr.textContent = '';
  if (loginSuccess && !preserveSuccess) { loginSuccess.textContent = ''; loginSuccess.classList.add('hidden'); }
}

function initLogin() {
  const form = document.getElementById('loginForm'); if (!form) return;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    if (errEl) errEl.textContent = '';
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    try {
      const sessionData = await apiRequest('/Auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
      location.href = sessionData.role === 'admin' ? 'admin.html' : 'reader-home.html';
    } catch (err) {
      if (errEl) errEl.textContent = err.message || 'Tên đăng nhập hoặc mật khẩu không đúng.';
    }
  });
}

function initRegister() {
  const regForm = document.getElementById('registerForm'); if (!regForm) return;
  const tabParam = new URLSearchParams(location.search).get('tab');
  if (tabParam === 'register') switchAuthTab('register');
  document.querySelectorAll('[data-tab],[data-switch-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab || btn.dataset.switchTab;
      if (target) switchAuthTab(target);
    });
  });

  let pendingRegisterData = null;
  let isSubmittingRegister = false;
  const qrModal = document.getElementById('qrPaymentModal');
  const closeQrBtn = document.getElementById('closeQrModalBtn');
  const cancelQrBtn = document.getElementById('cancelQrModalBtn');
  const confirmQrBtn = document.getElementById('confirmQrPaymentBtn');

  const closeQrModal = () => {
    if (isSubmittingRegister) return;
    qrModal?.classList.add('hidden');
  };
  closeQrBtn?.addEventListener('click', closeQrModal);
  cancelQrBtn?.addEventListener('click', closeQrModal);
  qrModal?.addEventListener('click', e => {
    if (e.target === qrModal) closeQrModal();
  });

  const errEl = document.getElementById('registerError');
  const setErr = msg => { if (errEl) errEl.textContent = msg; };

  const todayStr = getLocalTodayISO();
  const dobInput = document.getElementById('regDob');
  if (dobInput) dobInput.max = todayStr;

  const regFields = [
    {
      id: 'regName',
      errId: 'regNameError',
      validate: el => {
        const v = el.value.trim();
        return (!v || !/^[\p{L}\s]+$/u.test(v))
          ? 'Họ và tên không được để trống, không được chứa số hoặc ký tự đặc biệt.'
          : '';
      }
    },
    {
      id: 'regPhone',
      errId: 'regPhoneError',
      validate: el => /^\d{10}$/.test(el.value.trim())
        ? ''
        : 'Số điện thoại phải bao gồm đúng 10 chữ số.'
    },
    {
      id: 'regDob',
      errId: 'regDobError',
      validate: el => validateDobValue(el.value)
    },
    {
      id: 'regEmail',
      errId: 'regEmailError',
      validate: el => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim())
        ? ''
        : 'Email không đúng cú pháp (ví dụ hợp lệ: example@gmail.com).'
    },
    {
      id: 'regUsername',
      errId: 'regUsernameError',
      validate: el => {
        const v = el.value.trim();
        return (v.length < 3 || !/^[a-zA-Z0-9]+$/.test(v))
          ? 'Tên đăng nhập phải từ 3 ký tự trở lên, viết liền không dấu và không chứa ký tự đặc biệt.'
          : '';
      }
    },
    {
      id: 'regPassword',
      errId: 'regPasswordError',
      validate: el => /^(?=.*[^a-zA-Z0-9\s]).{5,}$/.test(el.value)
        ? ''
        : 'Mật khẩu phải có tối thiểu 5 ký tự và chứa ít nhất 1 ký tự đặc biệt.'
    },
    {
      id: 'regConfirmPassword',
      errId: 'regConfirmPasswordError',
      validate: el => {
        const passVal = document.getElementById('regPassword')?.value || '';
        return (!el.value || el.value !== passVal) ? 'Mật khẩu xác nhận không khớp.' : '';
      }
    }
  ];

  const validateField = (field) => {
    const inputEl = document.getElementById(field.id);
    const fieldErrEl = document.getElementById(field.errId);
    if (!inputEl) return '';
    const msg = field.validate(inputEl);
    if (fieldErrEl) fieldErrEl.textContent = msg;
    inputEl.classList.toggle('input-error', Boolean(msg));
    inputEl.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return msg;
  };

  const clearAllFieldErrors = () => {
    setErr('');
    regFields.forEach(f => {
      const inputEl = document.getElementById(f.id);
      const fieldErrEl = document.getElementById(f.errId);
      if (fieldErrEl) fieldErrEl.textContent = '';
      if (inputEl) {
        inputEl.classList.remove('input-error');
        inputEl.removeAttribute('aria-invalid');
      }
    });
  };

  regFields.forEach(field => {
    const inputEl = document.getElementById(field.id);
    if (!inputEl) return;
    inputEl.addEventListener('blur', () => validateField(field));
    inputEl.addEventListener('input', () => {
      if (inputEl.classList.contains('input-error') || field.id === 'regDob') {
        validateField(field);
      }
      if (field.id === 'regPassword') {
        const confirmEl = document.getElementById('regConfirmPassword');
        if (confirmEl && (confirmEl.value || confirmEl.classList.contains('input-error'))) {
          const confirmField = regFields.find(f => f.id === 'regConfirmPassword');
          if (confirmField) validateField(confirmField);
        }
      }
    });
    if (field.id === 'regDob') {
      inputEl.addEventListener('change', () => validateField(field));
    }
  });

  regForm.addEventListener('submit', e => {
    e.preventDefault();
    setErr('');

    let firstInvalidEl = null;
    let firstErrorMsg = '';
    regFields.forEach(field => {
      const msg = validateField(field);
      if (msg && !firstInvalidEl) {
        firstInvalidEl = document.getElementById(field.id);
        firstErrorMsg = msg;
      }
    });

    if (firstInvalidEl) {
      setErr(firstErrorMsg);
      firstInvalidEl.focus();
      return;
    }

    const name = document.getElementById('regName').value.trim();
    const phone = document.getElementById('regPhone').value.trim();
    const dob = document.getElementById('regDob').value;
    const email = document.getElementById('regEmail').value.trim();
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value;

    pendingRegisterData = { name, phone, dob, email, username, password };
    if (typeof openQrPaymentModal === 'function') {
      openQrPaymentModal({
        title: 'Thanh toán lệ phí đăng ký tài khoản',
        subtitle: 'Lệ phí mở thẻ độc giả: 10.000 VNĐ. Vui lòng quét mã QR bên dưới rồi bấm xác nhận.',
        bankName: 'Vietcombank',
        accountName: 'LIBHUB THU VIEN',
        itemLabel: 'Phí đăng ký tài khoản',
        amount: 10000,
        addInfo: `DK LIBHUB ${username}`,
        qrImageUrl: 'img/qr-register.png',
        onConfirm: async () => {
          try {
            const submittedUsername = pendingRegisterData.username;
            const res = await apiRequest('/Auth/register', {
              method: 'POST',
              body: JSON.stringify(pendingRegisterData)
            });
            await syncDatabaseFromApi();
            pendingRegisterData = null;
            regForm.reset();
            clearAllFieldErrors();

            const loginSuccess = document.getElementById('loginSuccess');
            if (loginSuccess) {
              loginSuccess.textContent = `Đã đăng ký tài khoản thành công. ${res.message || ''} Hãy đăng nhập ngay.`;
              loginSuccess.classList.remove('hidden');
            }
            switchAuthTab('login', true);
            const userEl = document.getElementById('username'), passEl = document.getElementById('password');
            if (userEl) userEl.value = submittedUsername;
            if (passEl) { passEl.value = ''; passEl.focus(); }
          } catch (err) {
            setErr(err.message);
          }
        }
      });
    } else if (qrModal) {
      qrModal.classList.remove('hidden');
    } else {
      confirmQrBtn?.click();
    }
  });

  confirmQrBtn?.addEventListener('click', async () => {
    if (!pendingRegisterData || isSubmittingRegister) return;
    const errEl = document.getElementById('registerError');
    const setErr = msg => { if (errEl) errEl.textContent = msg; };

    isSubmittingRegister = true;
    confirmQrBtn.disabled = true;
    confirmQrBtn.textContent = 'Đang xử lý...';

    try {
      const submittedUsername = pendingRegisterData.username;
      const res = await apiRequest('/Auth/register', {
        method: 'POST',
        body: JSON.stringify(pendingRegisterData)
      });
      await syncDatabaseFromApi();
      pendingRegisterData = null;
      qrModal?.classList.add('hidden');
      regForm.reset();

      const loginSuccess = document.getElementById('loginSuccess');
      if (loginSuccess) {
        loginSuccess.textContent = `Đã đăng ký tài khoản thành công. ${res.message || ''} Hãy đăng nhập ngay.`;
        loginSuccess.classList.remove('hidden');
      }
      switchAuthTab('login', true);
      const userEl = document.getElementById('username'), passEl = document.getElementById('password');
      if (userEl) userEl.value = submittedUsername;
      if (passEl) { passEl.value = ''; passEl.focus(); }
    } catch (err) {
      qrModal?.classList.add('hidden');
      setErr(err.message);
    } finally {
      isSubmittingRegister = false;
      confirmQrBtn.disabled = false;
      confirmQrBtn.textContent = 'Chuyển khoản thành công';
    }
  });
}

function initAccountManager() { renderAccounts(); }

function renderAccounts() {
  const body = document.getElementById('accountTable'); if (!body) return;
  const q = (document.getElementById('searchAccount')?.value || '').toLocaleLowerCase('vi');
  const list = (db.accounts || []).filter(x =>
    [x.readerId, x.name, x.username].some(v => String(v || '').toLocaleLowerCase('vi').includes(q))
  );
  body.innerHTML = list.length
    ? list.map(x => `<tr><td>${escapeHTML(x.readerId)}</td><td>${escapeHTML(x.name)}</td><td>${escapeHTML(x.username)}</td><td><button class="delete" onclick="deleteReaderAccount('${encodeURIComponent(x.readerId)}')">Xóa tài khoản</button></td></tr>`).join('')
    : '<tr><td colspan="4">Chưa có tài khoản độc giả</td></tr>';
}

async function deleteReaderAccount(id) {
  id = decodeURIComponent(id);
  if (!confirm('Xóa tài khoản đăng nhập của độc giả này?')) return;
  try {
    await apiRequest(`/Auth/accounts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await syncDatabaseFromApi();
  } catch (err) {
    alert(err.message);
  }
}

function initForgotPassword() {
  const openBtn = document.getElementById('forgotPasswordBtn');
  const modal = document.getElementById('forgotPasswordModal');
  if (!openBtn || !modal) return;

  const step1 = document.getElementById('forgotStep1');
  const step2 = document.getElementById('forgotStep2');
  const otpForm = document.getElementById('forgotOtpForm');
  const resetForm = document.getElementById('resetPasswordForm');
  const emailInput = document.getElementById('forgotEmail');
  const otpInput = document.getElementById('forgotOtp');
  const resendOtpBtn = document.getElementById('resendOtpBtn');
  const step2Info = document.getElementById('forgotStep2Info');
  const step1Err = document.getElementById('forgotStep1Error');
  const step2Err = document.getElementById('forgotStep2Error');
  const sendOtpBtn = document.getElementById('sendOtpBtn');
  const resetPasswordBtn = document.getElementById('resetPasswordBtn');
  const newPassInput = document.getElementById('forgotNewPassword');
  const confirmPassInput = document.getElementById('forgotConfirmPassword');

  let verifiedEmail = '';
  let resendTimerId = null;
  let resendSecondsLeft = 0;

  const stopResendCountdown = () => {
    if (resendTimerId) {
      clearInterval(resendTimerId);
      resendTimerId = null;
    }
    resendSecondsLeft = 0;
    if (resendOtpBtn) {
      resendOtpBtn.disabled = false;
      resendOtpBtn.textContent = 'Gửi lại mã';
    }
  };

  const startResendCountdown = (seconds = 60) => {
    if (resendTimerId) {
      clearInterval(resendTimerId);
      resendTimerId = null;
    }
    resendSecondsLeft = Math.max(1, Number(seconds) || 60);
    if (resendOtpBtn) {
      resendOtpBtn.disabled = true;
      resendOtpBtn.textContent = `Gửi lại (${resendSecondsLeft}s)`;
    }
    resendTimerId = setInterval(() => {
      resendSecondsLeft -= 1;
      if (resendSecondsLeft <= 0) {
        stopResendCountdown();
      } else if (resendOtpBtn) {
        resendOtpBtn.disabled = true;
        resendOtpBtn.textContent = `Gửi lại (${resendSecondsLeft}s)`;
      }
    }, 1000);
  };

  const showStep = (num) => {
    step1?.classList.toggle('hidden', num !== 1);
    step2?.classList.toggle('hidden', num !== 2);
  };

  const resetModalState = () => {
    verifiedEmail = '';
    stopResendCountdown();
    otpForm?.reset();
    resetForm?.reset();
    step2Info?.classList.add('hidden');
    if (step2Info) step2Info.textContent = '';
    if (step1Err) step1Err.textContent = '';
    if (step2Err) step2Err.textContent = '';
    if (sendOtpBtn) {
      sendOtpBtn.disabled = false;
      sendOtpBtn.textContent = 'Gửi mã OTP';
    }
    if (resendOtpBtn) {
      resendOtpBtn.disabled = true;
      resendOtpBtn.textContent = 'Gửi lại (60s)';
    }
    showStep(1);
  };

  const closeModal = () => {
    modal.classList.add('hidden');
    resetModalState();
  };

  openBtn.addEventListener('click', () => {
    resetModalState();
    modal.classList.remove('hidden');
    emailInput?.focus();
  });

  document.getElementById('closeForgotModalBtn')?.addEventListener('click', closeModal);
  document.getElementById('cancelForgotStep1Btn')?.addEventListener('click', closeModal);
  document.getElementById('backToOtpBtn')?.addEventListener('click', () => {
    if (step2Err) step2Err.textContent = '';
    showStep(1);
  });
  modal.addEventListener('click', e => {
    if (e.target === modal) closeModal();
  });

  otpForm?.addEventListener('submit', async e => {
    e.preventDefault();
    if (step1Err) step1Err.textContent = '';

    const email = (emailInput?.value || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (step1Err) step1Err.textContent = 'Vui lòng nhập địa chỉ Gmail hợp lệ.';
      emailInput?.focus();
      return;
    }

    if (sendOtpBtn) {
      sendOtpBtn.disabled = true;
      sendOtpBtn.textContent = 'Đang gửi...';
    }
    try {
      const res = await apiRequest('/Auth/forgot-password/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email })
      });
      verifiedEmail = email;
      if (step2Info) {
        step2Info.textContent = res.demoOtp
          ? `Đã gửi OTP tới ${email} (Mã gợi ý: ${res.demoOtp}).`
          : (res.message || `Mã OTP đã được gửi tới ${email}.`);
        step2Info.classList.remove('hidden');
      }
      showStep(2);
      startResendCountdown(60);
      otpInput?.focus();
    } catch (err) {
      if (step1Err) step1Err.textContent = err.message || 'Không tìm thấy Gmail đã đăng ký.';
    } finally {
      if (sendOtpBtn) {
        sendOtpBtn.disabled = false;
        sendOtpBtn.textContent = 'Gửi mã OTP';
      }
    }
  });

  resendOtpBtn?.addEventListener('click', async () => {
    if (!verifiedEmail || resendSecondsLeft > 0) return;
    if (step2Err) step2Err.textContent = '';

    resendOtpBtn.disabled = true;
    resendOtpBtn.textContent = 'Đang gửi...';

    try {
      const res = await apiRequest('/Auth/forgot-password/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: verifiedEmail })
      });
      if (step2Info) {
        step2Info.textContent = res.demoOtp
          ? `Đã gửi lại OTP tới ${verifiedEmail} (Mã gợi ý: ${res.demoOtp}).`
          : (res.message || `Mã OTP mới đã được gửi tới ${verifiedEmail}.`);
        step2Info.classList.remove('hidden');
      }
      if (otpInput) {
        otpInput.value = '';
        otpInput.focus();
      }
      startResendCountdown(60);
    } catch (err) {
      const msg = err.message || 'Không thể gửi lại mã OTP.';
      if (step2Err) step2Err.textContent = msg;
      const match = msg.match(/(\d+)\s*giây/);
      const waitSec = err.retryAfterSeconds || (match ? parseInt(match[1], 10) : 0);
      if (waitSec > 0) {
        startResendCountdown(waitSec);
      } else {
        resendOtpBtn.disabled = false;
        resendOtpBtn.textContent = 'Gửi lại mã';
      }
    }
  });

  resetForm?.addEventListener('submit', async e => {
    e.preventDefault();
    if (step2Err) step2Err.textContent = '';

    const otp = (otpInput?.value || '').trim();
    const newPassword = newPassInput?.value || '';
    const confirmPassword = confirmPassInput?.value || '';

    if (!otp) {
      if (step2Err) step2Err.textContent = 'Vui lòng nhập mã OTP.';
      otpInput?.focus();
      return;
    }
    if (newPassword.length < 6) {
      if (step2Err) step2Err.textContent = 'Mật khẩu mới phải có ít nhất 6 ký tự.';
      newPassInput?.focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      if (step2Err) step2Err.textContent = 'Mật khẩu xác nhận không khớp.';
      confirmPassInput?.focus();
      return;
    }

    if (resetPasswordBtn) {
      resetPasswordBtn.disabled = true;
      resetPasswordBtn.textContent = 'Đang cập nhật...';
    }
    try {
      const res = await apiRequest('/Auth/forgot-password/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: verifiedEmail,
          otp,
          newPassword
        })
      });
      closeModal();
      const loginSuccess = document.getElementById('loginSuccess');
      if (loginSuccess) {
        loginSuccess.textContent = res.message || 'Đổi mật khẩu thành công! Vui lòng đăng nhập lại.';
        loginSuccess.classList.remove('hidden');
      }
      switchAuthTab('login', true);
      const userEl = document.getElementById('username');
      const passEl = document.getElementById('password');
      if (userEl && res.username) userEl.value = res.username;
      if (passEl) {
        passEl.value = '';
        passEl.focus();
      }
    } catch (err) {
      if (step2Err) step2Err.textContent = err.message || 'Không thể đổi mật khẩu.';
    } finally {
      if (resetPasswordBtn) {
        resetPasswordBtn.disabled = false;
        resetPasswordBtn.textContent = 'Xác nhận đổi mật khẩu';
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initLogin();
  initRegister();
  initForgotPassword();
  if (location.pathname.endsWith('/login.html') || location.pathname.endsWith('login.html')) return;
  if (document.body.dataset.role === 'public') return;
  const s = getSession();
  if (!s) { location.replace('index.html'); return; }
  setupAuthUI();
  if (document.body.dataset.role === 'admin' && s.role !== 'admin') { location.replace('reader-home.html'); return; }
  if (document.body.dataset.role === 'reader' && s.role !== 'reader') { location.replace('admin.html'); return; }
  initAccountManager();
  if (typeof initReaderHome === 'function') initReaderHome();
});