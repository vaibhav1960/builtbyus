// Project Lead Modal & Serverless Submission Handler

function getSelectedServices() {
  const checkedBoxes = document.querySelectorAll('input[name="leadService"]:checked');
  const services = Array.from(checkedBoxes).map(cb => cb.value);
  return services.length > 0 ? services.join(', ') : '';
}

function openModal(preselectedService) {
  const modal = document.getElementById('projectModal');
  if (!modal) return;
  if (typeof preselectedService === 'string' && preselectedService.trim()) {
    const target = preselectedService.trim();
    document.querySelectorAll('input[name="leadService"]').forEach(cb => {
      cb.checked = cb.value === target;
    });
  }
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.body.style.overflow = 'hidden';

  const errBanner = document.getElementById('leadFormSubmitError');
  if (errBanner) {
    errBanner.classList.add('hidden');
    errBanner.textContent = '';
  }

  ['leadName', 'leadPhone', 'leadEmail'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('border-orange', 'ring-2', 'ring-orange');
  });
  ['leadNameError', 'leadPhoneError', 'leadEmailError', 'leadServiceError'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });

  setTimeout(() => {
    const nameInput = document.getElementById('leadName');
    if (nameInput) nameInput.focus();
  }, 100);
}

function closeModal() {
  const modal = document.getElementById('projectModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  document.body.style.overflow = '';
}

function validateLeadForm() {
  let isValid = true;
  let firstErrorEl = null;

  // 1. Name validation
  const nameInput = document.getElementById('leadName');
  const nameErr = document.getElementById('leadNameError');
  if (!nameInput.value.trim() || nameInput.value.trim().length < 2) {
    nameInput.classList.add('border-orange', 'ring-2', 'ring-orange');
    if (nameErr) nameErr.classList.remove('hidden');
    if (!firstErrorEl) firstErrorEl = nameInput;
    isValid = false;
  } else {
    nameInput.classList.remove('border-orange', 'ring-2', 'ring-orange');
    if (nameErr) nameErr.classList.add('hidden');
  }

  // 2. Phone validation
  const phoneInput = document.getElementById('leadPhone');
  const phoneErr = document.getElementById('leadPhoneError');
  const cleanPhone = phoneInput.value.replace(/\D/g, '');
  if (cleanPhone.length < 7) {
    phoneInput.classList.add('border-orange', 'ring-2', 'ring-orange');
    if (phoneErr) phoneErr.classList.remove('hidden');
    if (!firstErrorEl) firstErrorEl = phoneInput;
    isValid = false;
  } else {
    phoneInput.classList.remove('border-orange', 'ring-2', 'ring-orange');
    if (phoneErr) phoneErr.classList.add('hidden');
  }

  // 3. Email validation (if provided)
  const emailInput = document.getElementById('leadEmail');
  const emailErr = document.getElementById('leadEmailError');
  if (emailInput && emailInput.value.trim()) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(emailInput.value.trim())) {
      emailInput.classList.add('border-orange', 'ring-2', 'ring-orange');
      if (emailErr) emailErr.classList.remove('hidden');
      if (!firstErrorEl) firstErrorEl = emailInput;
      isValid = false;
    } else {
      emailInput.classList.remove('border-orange', 'ring-2', 'ring-orange');
      if (emailErr) emailErr.classList.add('hidden');
    }
  }

  // 4. Services validation
  const checkedBoxes = document.querySelectorAll('input[name="leadService"]:checked');
  const serviceErr = document.getElementById('leadServiceError');
  if (checkedBoxes.length === 0) {
    if (serviceErr) serviceErr.classList.remove('hidden');
    isValid = false;
  } else {
    if (serviceErr) serviceErr.classList.add('hidden');
  }

  if (firstErrorEl) {
    firstErrorEl.focus();
  }

  return isValid;
}

async function handleFormSubmit(e) {
  e.preventDefault();

  const errBanner = document.getElementById('leadFormSubmitError');
  if (errBanner) {
    errBanner.classList.add('hidden');
    errBanner.textContent = '';
  }

  if (!validateLeadForm()) {
    return;
  }

  const submitBtn = document.getElementById('leadSubmitBtn');
  const originalBtnText = submitBtn ? submitBtn.innerHTML : 'SEND PROJECT BRIEF →';

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'SAVING BRIEF...';
    submitBtn.classList.add('opacity-75', 'cursor-wait');
  }

  const name = document.getElementById('leadName').value.trim();
  const countryCode = document.getElementById('leadCountryCode')?.value || '+91';
  const phoneInputVal = document.getElementById('leadPhone').value.trim();
  const phone = `${countryCode} ${phoneInputVal}`;
  const email = document.getElementById('leadEmail')?.value.trim() || null;
  const service = getSelectedServices();
  const details = document.getElementById('leadDetails')?.value.trim() || null;

  const leadData = {
    name,
    phone,
    email: email || undefined,
    services: service || undefined,
    details: details || undefined
  };

  let submitSuccess = false;
  let errorDetails = '';

  // Primary Target: Netlify Serverless Function
  try {
    const netlifyEndpoint = '/.netlify/functions/submit-lead';
    const netlifyRes = await fetch(netlifyEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(leadData)
    });

    if (netlifyRes.ok || netlifyRes.status === 201 || netlifyRes.status === 200) {
      submitSuccess = true;
    } else {
      const resJson = await netlifyRes.json().catch(() => ({}));
      errorDetails = resJson.error || `Submission error (${netlifyRes.status})`;
    }
  } catch (fetchErr) {
    errorDetails = 'Unable to submit your brief right now. Please check your internet connection or email us directly at hello@builtbyus.co.in.';
  }

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnText;
    submitBtn.classList.remove('opacity-75', 'cursor-wait');
  }

  if (submitSuccess) {
    closeModal();
    const toast = document.getElementById('toast');
    if (toast) {
      toast.classList.remove('hidden');
      setTimeout(() => {
        toast.classList.add('hidden');
      }, 6000);
    }

    const form = document.getElementById('projectForm');
    if (form) {
      form.reset();
      const defaultSite = form.querySelector('input[name="leadService"][value="Website"]');
      if (defaultSite) defaultSite.checked = true;
    }
  } else {
    if (errBanner) {
      errBanner.classList.remove('hidden');
      errBanner.textContent = 'Submission error: ' + (errorDetails || 'Could not connect. Please retry or contact us directly.');
    } else {
      alert('Submission error: ' + (errorDetails || 'Could not connect. Please retry.'));
    }
  }
}

// Real-time validation clearance on typing
['leadName', 'leadPhone', 'leadEmail'].forEach(id => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener('input', () => {
      el.classList.remove('border-orange', 'ring-2', 'ring-orange');
      const err = document.getElementById(`${id}Error`);
      if (err) err.classList.add('hidden');
    });
  }
});

document.querySelectorAll('input[name="leadService"]').forEach(cb => {
  cb.addEventListener('change', () => {
    const err = document.getElementById('leadServiceError');
    if (err && document.querySelectorAll('input[name="leadService"]:checked').length > 0) {
      err.classList.add('hidden');
    }
  });
});

// Close modal on Escape
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});
