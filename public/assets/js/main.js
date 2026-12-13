// Cookie Consent & Application Initialization Orchestrator

function initCookieConsent() {
  const consent = localStorage.getItem('cookie_consent');
  const banner = document.getElementById('cookieBanner');
  if (!consent) {
    setTimeout(() => {
      if (banner) banner.classList.remove('hidden');
    }, 1200);
  } else if (consent === 'accepted') {
    initAnalytics();
  }
}

function acceptCookies() {
  localStorage.setItem('cookie_consent', 'accepted');
  const banner = document.getElementById('cookieBanner');
  if (banner) banner.classList.add('hidden');
  initAnalytics();
}

function declineCookies() {
  localStorage.setItem('cookie_consent', 'declined');
  const banner = document.getElementById('cookieBanner');
  if (banner) banner.classList.add('hidden');
}

function initAnalytics() {
  if (window.__analyticsActive) return;
  window.__analyticsActive = true;
  console.log('Builtbyus Analytics: Enabled with verified consent.');
  window.dataLayer = window.dataLayer || [];
}

function bootstrapSite() {
  if (typeof initPageEntranceAnimation === 'function') initPageEntranceAnimation();
  if (typeof initScrollSplitCard === 'function') initScrollSplitCard();
  if (typeof initFlippingWordSwap === 'function') initFlippingWordSwap();
  initCookieConsent();
}

window.addEventListener('DOMContentLoaded', bootstrapSite);

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  bootstrapSite();
}
