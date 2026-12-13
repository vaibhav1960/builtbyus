// Shared Navigation Highlight, Project Modal, Toast & Cookie Banner Loader
// Used on subpages (/services, /work, /why-us, /about) so modal/banner markup stays in one canonical place.
(function () {
  function highlightActiveNav() {
    const rawPath = (window.location.pathname || '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    document.querySelectorAll('header nav a[href], #mobileMenu a[href]').forEach((link) => {
      const href = (link.getAttribute('href') || '').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
      if (href === rawPath && href !== '/') {
        link.classList.add('text-orange');
        link.setAttribute('aria-current', 'page');
      }
    });
  }

  function injectSharedChrome() {
    if (!document.getElementById('projectModal')) {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = `
  <div id="projectModal" class="fixed inset-0 z-[100] hidden items-center justify-center bg-black/65 p-4 backdrop-blur-sm overflow-y-auto">
    <div class="relative my-auto w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-[2rem] border-2 border-ink bg-[#e8e6df] p-5 sm:p-7 shadow-[8px_8px_0_0_#141414]">
      <button onclick="closeModal()" type="button" class="absolute right-4 top-4 sm:right-6 sm:top-6 grid size-9 sm:size-10 place-items-center rounded-full border-2 border-ink bg-paper text-ink font-black hover:bg-ink hover:text-cream transition-colors z-10" aria-label="Close modal">
        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <line x1="6" y1="6" x2="18" y2="18"></line>
          <line x1="6" y1="18" x2="18" y2="6"></line>
        </svg>
      </button>

      <div class="pr-10">
        <p class="font-display text-[0.65rem] sm:text-xs font-black tracking-[0.2em] text-orange uppercase">START A PROJECT</p>
        <h3 class="mt-1 font-display text-2xl font-black uppercase leading-[1.05] tracking-tight sm:text-3xl text-ink">
          TELL US ABOUT YOUR PROJECT
        </h3>
        <p class="mt-1 text-xs sm:text-sm font-medium text-ink/80">
          Fill in the details below. We'll review your project and get back within 24 hours.
        </p>
      </div>

      <form id="projectForm" onsubmit="handleFormSubmit(event)" novalidate class="mt-5 space-y-4">
        <div>
          <label for="leadName" class="block font-display text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-ink">
            Your Name <span class="text-orange">*</span>
          </label>
          <div class="mt-1.5">
            <input
              id="leadName"
              type="text"
              required
              minlength="2"
              maxlength="100"
              placeholder="e.g. Vaibhav Chawda"
              autocomplete="name"
              class="w-full rounded-xl sm:rounded-2xl border-2 border-ink bg-paper px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base font-bold text-ink outline-none shadow-[2px_2px_0_0_#141414] focus:shadow-[3px_3px_0_0_#ff4d00] focus:border-orange transition-all placeholder:text-ink/50"
            />
            <p id="leadNameError" class="mt-1 hidden text-xs font-bold text-orange">Please enter your name (at least 2 letters).</p>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label for="leadPhone" class="block font-display text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-ink">
              Phone / WhatsApp <span class="text-orange">*</span>
            </label>
            <div class="mt-1.5 flex gap-1.5">
              <select id="leadCountryCode" aria-label="Country code" class="rounded-xl sm:rounded-2xl border-2 border-ink bg-paper px-2 sm:px-2.5 py-2.5 sm:py-3 font-display text-xs sm:text-sm font-bold text-ink outline-none shadow-[2px_2px_0_0_#141414] cursor-pointer shrink-0">
                <option value="+91" selected>IN +91</option>
                <option value="+1">US +1</option>
                <option value="+44">UK +44</option>
                <option value="+971">AE +971</option>
                <option value="+61">AU +61</option>
                <option value="+65">SG +65</option>
                <option value="+1 ">CA +1</option>
                <option value="+49">DE +49</option>
                <option value="+33">FR +33</option>
                <option value="+81">JP +81</option>
                <option value="+966">SA +966</option>
                <option value="">Other</option>
              </select>
              <input
                id="leadPhone"
                type="tel"
                required
                placeholder="98765 43210"
                autocomplete="tel"
                class="w-full min-w-0 rounded-xl sm:rounded-2xl border-2 border-ink bg-paper px-3 sm:px-3.5 py-2.5 sm:py-3 text-sm sm:text-base font-bold text-ink outline-none shadow-[2px_2px_0_0_#141414] focus:shadow-[3px_3px_0_0_#ff4d00] focus:border-orange transition-all placeholder:text-ink/50"
              />
            </div>
            <p id="leadPhoneError" class="mt-1 hidden text-xs font-bold text-orange">Valid phone required (7+ digits).</p>
          </div>

          <div>
            <label for="leadEmail" class="block font-display text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-ink">
              Email <span class="font-sans text-[11px] font-normal normal-case text-ink/60">(optional)</span>
            </label>
            <div class="mt-1.5">
              <input
                id="leadEmail"
                type="email"
                placeholder="you@domain.com"
                autocomplete="email"
                class="w-full rounded-xl sm:rounded-2xl border-2 border-ink bg-paper px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-base font-bold text-ink outline-none shadow-[2px_2px_0_0_#141414] focus:shadow-[3px_3px_0_0_#ff4d00] focus:border-orange transition-all placeholder:text-ink/50"
              />
              <p id="leadEmailError" class="mt-1 hidden text-xs font-bold text-orange">Please enter a valid email address.</p>
            </div>
          </div>
        </div>

        <div>
          <label class="block font-display text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-ink">
            What are you looking for? <span class="text-orange">*</span>
          </label>
          <div class="mt-2 flex flex-wrap gap-2">
            <label class="cursor-pointer inline-flex items-center select-none">
              <input type="checkbox" name="leadService" value="Website" class="peer sr-only" checked />
              <span class="rounded-full border-2 border-ink bg-paper px-4 py-1.5 sm:px-5 sm:py-2 font-display text-xs sm:text-sm font-black text-ink transition-all peer-checked:bg-yellow peer-checked:shadow-[2px_2px_0_0_#141414] hover:bg-yellow/40">Website</span>
            </label>
            <label class="cursor-pointer inline-flex items-center select-none">
              <input type="checkbox" name="leadService" value="Social ads" class="peer sr-only" />
              <span class="rounded-full border-2 border-ink bg-paper px-4 py-1.5 sm:px-5 sm:py-2 font-display text-xs sm:text-sm font-black text-ink transition-all peer-checked:bg-yellow peer-checked:shadow-[2px_2px_0_0_#141414] hover:bg-yellow/40">Social ads</span>
            </label>
            <label class="cursor-pointer inline-flex items-center select-none">
              <input type="checkbox" name="leadService" value="Google ads" class="peer sr-only" />
              <span class="rounded-full border-2 border-ink bg-paper px-4 py-1.5 sm:px-5 sm:py-2 font-display text-xs sm:text-sm font-black text-ink transition-all peer-checked:bg-yellow peer-checked:shadow-[2px_2px_0_0_#141414] hover:bg-yellow/40">Google ads</span>
            </label>
            <label class="cursor-pointer inline-flex items-center select-none">
              <input type="checkbox" name="leadService" value="Logo & branding" class="peer sr-only" />
              <span class="rounded-full border-2 border-ink bg-paper px-4 py-1.5 sm:px-5 sm:py-2 font-display text-xs sm:text-sm font-black text-ink transition-all peer-checked:bg-yellow peer-checked:shadow-[2px_2px_0_0_#141414] hover:bg-yellow/40">Logo &amp; branding</span>
            </label>
          </div>
          <p id="leadServiceError" class="mt-1 hidden text-xs font-bold text-orange">Please pick at least one service.</p>
        </div>

        <div>
          <label for="leadDetails" class="block font-display text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-ink">
            Tell Us About Your Project <span class="font-sans text-[11px] font-normal normal-case text-ink/60">(optional)</span>
          </label>
          <div class="mt-1.5">
            <textarea
              id="leadDetails"
              rows="3"
              maxlength="2000"
              placeholder="Tell us what you sell, what you want to achieve, any timeline, reference sites..."
              class="w-full resize-none rounded-xl sm:rounded-2xl border-2 border-ink bg-paper p-3 sm:p-3.5 text-xs sm:text-sm font-medium text-ink outline-none shadow-[2px_2px_0_0_#141414] focus:shadow-[3px_3px_0_0_#ff4d00] focus:border-orange transition-all placeholder:text-ink/50"
            ></textarea>
          </div>
        </div>

        <div id="leadFormSubmitError" class="hidden rounded-xl border-2 border-orange bg-orange/10 p-3 text-xs font-bold text-orange text-center"></div>

        <button
          type="submit"
          id="leadSubmitBtn"
          class="mt-2 w-full rounded-full border-2 border-ink bg-orange py-3.5 sm:py-4 font-display text-base font-black tracking-wide text-cream shadow-[4px_4px_0_0_#141414] transition-all hover:-translate-y-0.5 hover:bg-orange/95 active:translate-y-0"
        >
          SEND PROJECT BRIEF →
        </button>

        <p class="text-center font-display text-[0.62rem] sm:text-[0.7rem] font-bold uppercase tracking-wider text-ink/60">
          🔒 1+ YEAR EXPERIENCE • 7 DAYS DELIVERY • FREE DEMO • &lt; 24H RESPONSE
        </p>
      </form>
    </div>
  </div>`;
      while (wrapper.firstElementChild) {
        document.body.appendChild(wrapper.firstElementChild);
      }
    }

    if (!document.getElementById('toast')) {
      const toastWrap = document.createElement('div');
      toastWrap.innerHTML = `
  <div id="toast" class="fixed bottom-6 right-6 z-[110] hidden rounded-2xl border-2 border-ink bg-yellow px-6 py-4 font-display font-black text-ink shadow-[5px_5px_0_0_#141414] max-w-sm">
    <div class="flex items-center gap-3">
      <span class="grid size-7 place-items-center rounded-full bg-ink text-cream text-xs font-bold">✓</span>
      <div>
        <p class="text-sm font-black uppercase">Project Brief Received!</p>
        <p class="text-xs font-medium text-ink/80 mt-0.5">We'll review and reply within 24 hours. 🔥</p>
      </div>
    </div>
  </div>`;
      document.body.appendChild(toastWrap.firstElementChild);
    }

    if (!document.getElementById('cookieBanner')) {
      const bannerWrap = document.createElement('div');
      bannerWrap.innerHTML = `
  <aside id="cookieBanner" role="dialog" aria-labelledby="cookieBannerTitle" class="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-[95] hidden rounded-2xl border-2 border-ink bg-paper p-4 sm:p-5 shadow-[6px_6px_0px_0px_#141414] transition-all duration-300">
    <div class="flex items-start gap-3.5">
      <div class="grid size-10 shrink-0 place-items-center rounded-xl border-2 border-ink bg-yellow font-display text-xl shadow-[2px_2px_0px_0px_#141414] select-none">
        🍪
      </div>
      <div class="flex-1">
        <h4 id="cookieBannerTitle" class="font-display text-sm font-black uppercase tracking-tight text-ink">COOKIE PREFERENCES</h4>
        <p class="mt-1 text-xs font-medium text-ink/85 leading-relaxed">
          We use strictly essential cookies for site security and performance. No invasive tracking. Read our <a href="/privacy.html" class="underline font-bold text-orange hover:text-ink">Privacy Policy</a>.
        </p>
        <div class="mt-3.5 flex items-center gap-2.5">
          <button onclick="acceptCookies()" type="button" class="rounded-full border-2 border-ink bg-ink px-4 py-1.5 font-display text-xs font-bold text-cream shadow-[2px_2px_0px_0px_#ff4d00] hover:bg-orange hover:text-cream transition-all">
            ACCEPT
          </button>
          <button onclick="declineCookies()" type="button" class="rounded-full border-2 border-ink bg-paper px-4 py-1.5 font-display text-xs font-bold text-ink shadow-[2px_2px_0px_0px_#141414] hover:bg-yellow transition-all">
            DECLINE
          </button>
        </div>
      </div>
    </div>
  </aside>`;
      document.body.appendChild(bannerWrap.firstElementChild);
    }
  }

  injectSharedChrome();
  highlightActiveNav();
})();
