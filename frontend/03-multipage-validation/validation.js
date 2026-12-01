(function () {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const phoneRegex = /^\+?[0-9\s\-()]{10,15}$/;

  function setStatus(input, feedbackEl, valid, message) {
    input.classList.remove('is-valid', 'is-invalid');
    input.classList.add(valid ? 'is-valid' : 'is-invalid');
    if (feedbackEl) {
      feedbackEl.className = `feedback ${valid ? 'ok' : 'err'}`;
      feedbackEl.textContent = message;
    }
    return valid;
  }

  function evaluatePassword(pw) {
    let score = 0;
    if (pw.length >= 8) score += 1;
    if (/[A-Z]/.test(pw)) score += 1;
    if (/[a-z]/.test(pw)) score += 1;
    if (/[0-9]/.test(pw)) score += 1;
    if (/[^A-Za-z0-9]/.test(pw)) score += 1;
    return score;
  }

  // Contact Form Validation
  const contactForm = document.getElementById('contactForm');
  if (contactForm) {
    const nameIn = document.getElementById('cName');
    const emailIn = document.getElementById('cEmail');
    const phoneIn = document.getElementById('cPhone');
    const msgIn = document.getElementById('cMessage');

    const checkName = () =>
      setStatus(
        nameIn,
        document.getElementById('cNameMsg'),
        nameIn.value.trim().length >= 2,
        nameIn.value.trim().length >= 2 ? 'Looks good!' : 'Full name must be at least 2 characters.'
      );
    const checkEmail = () =>
      setStatus(
        emailIn,
        document.getElementById('cEmailMsg'),
        emailRegex.test(emailIn.value.trim()),
        emailRegex.test(emailIn.value.trim()) ? 'Valid email address.' : 'Enter a valid email (e.g., name@domain.com).'
      );
    const checkPhone = () =>
      setStatus(
        phoneIn,
        document.getElementById('cPhoneMsg'),
        phoneRegex.test(phoneIn.value.trim()),
        phoneRegex.test(phoneIn.value.trim()) ? 'Valid phone number.' : 'Enter 10–15 digits (optional + or -).'
      );
    const checkMsg = () =>
      setStatus(
        msgIn,
        document.getElementById('cMessageMsg'),
        msgIn.value.trim().length >= 10,
        msgIn.value.trim().length >= 10 ? 'Message length is good.' : 'Please enter at least 10 characters.'
      );

    nameIn.addEventListener('input', checkName);
    emailIn.addEventListener('input', checkEmail);
    phoneIn.addEventListener('input', checkPhone);
    msgIn.addEventListener('input', checkMsg);

    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = [checkName(), checkEmail(), checkPhone(), checkMsg()].every(Boolean);
      const banner = document.getElementById('contactResult');
      if (ok) {
        banner.hidden = false;
        contactForm.reset();
        [nameIn, emailIn, phoneIn, msgIn].forEach((el) => el.classList.remove('is-valid', 'is-invalid'));
      } else {
        banner.hidden = true;
      }
    });
  }

  // Registration Form Validation
  const regForm = document.getElementById('registerForm');
  if (regForm) {
    const fullName = document.getElementById('rName');
    const email = document.getElementById('rEmail');
    const phone = document.getElementById('rPhone');
    const password = document.getElementById('rPassword');
    const confirm = document.getElementById('rConfirm');
    const strengthFill = document.getElementById('strengthFill');

    const vName = () =>
      setStatus(
        fullName,
        document.getElementById('rNameMsg'),
        fullName.value.trim().length >= 3,
        fullName.value.trim().length >= 3 ? 'Name verified.' : 'Minimum 3 characters required.'
      );
    const vEmail = () =>
      setStatus(
        email,
        document.getElementById('rEmailMsg'),
        emailRegex.test(email.value.trim()),
        emailRegex.test(email.value.trim()) ? 'Valid email format.' : 'Invalid email address.'
      );
    const vPhone = () =>
      setStatus(
        phone,
        document.getElementById('rPhoneMsg'),
        phoneRegex.test(phone.value.trim()),
        phoneRegex.test(phone.value.trim()) ? 'Valid phone number.' : 'Enter a valid 10–15 digit phone number.'
      );
    const vPassword = () => {
      const pw = password.value;
      const score = evaluatePassword(pw);
      const pct = (score / 5) * 100;
      strengthFill.style.width = `${pct}%`;
      strengthFill.style.background = score <= 2 ? '#dc2626' : score <= 3 ? '#d97706' : '#16a34a';
      const label = score <= 2 ? 'Weak' : score <= 3 ? 'Moderate' : 'Strong';
      const valid = score >= 4;
      return setStatus(
        password,
        document.getElementById('rPasswordMsg'),
        valid,
        valid
          ? `Password strength: ${label}`
          : `${label}: Use 8+ chars with uppercase, lowercase, number & symbol.`
      );
    };
    const vConfirm = () =>
      setStatus(
        confirm,
        document.getElementById('rConfirmMsg'),
        confirm.value.length > 0 && confirm.value === password.value,
        confirm.value === password.value && confirm.value.length > 0
          ? 'Passwords match!'
          : 'Passwords do not match.'
      );

    fullName.addEventListener('input', vName);
    email.addEventListener('input', vEmail);
    phone.addEventListener('input', vPhone);
    password.addEventListener('input', () => {
      vPassword();
      if (confirm.value) vConfirm();
    });
    confirm.addEventListener('input', vConfirm);

    regForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = [vName(), vEmail(), vPhone(), vPassword(), vConfirm()].every(Boolean);
      const banner = document.getElementById('regResult');
      if (ok) {
        banner.hidden = false;
        regForm.reset();
        strengthFill.style.width = '0%';
        [fullName, email, phone, password, confirm].forEach((el) =>
          el.classList.remove('is-valid', 'is-invalid')
        );
      } else {
        banner.hidden = true;
      }
    });
  }
})();
