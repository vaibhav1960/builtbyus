// Analytics Dashboard Logic (Client Auth via Public Anon Key + Data via Authorized Netlify Function)
// Reads public auth configuration injected via /assets/js/analytics-config.js
(() => {
const runtimeCfg = (typeof window !== 'undefined' && window.__BUILTBYUS_ANALYTICS_CONFIG__) || {};
const SUPABASE_URL = String(runtimeCfg.supabaseUrl || '').trim();
const SUPABASE_ANON_KEY = String(runtimeCfg.supabaseAnonKey || '').trim();

let supabaseClient = null;
let currentChartData = [];
let currentDays = 7;

const els = {
  loginState: document.getElementById('loginState'),
  loadingState: document.getElementById('loadingState'),
  dashboardState: document.getElementById('dashboardState'),
  loginForm: document.getElementById('loginForm'),
  loginError: document.getElementById('loginError'),
  logoutBtn: document.getElementById('logoutBtn'),
  chartContainer: document.getElementById('chartContainer'),
  emptyState: document.getElementById('emptyState'),
  btn7d: document.getElementById('btn-7d'),
  btn30d: document.getElementById('btn-30d'),
};

function showState(state) {
  els.loginState.classList.add('hidden');
  els.loadingState.classList.add('hidden');
  els.dashboardState.classList.add('hidden');
  els.logoutBtn.classList.add('hidden');

  if (state === 'login') els.loginState.classList.remove('hidden');
  if (state === 'loading') els.loadingState.classList.remove('hidden');
  if (state === 'dashboard') {
    els.dashboardState.classList.remove('hidden');
    els.dashboardState.classList.add('flex');
    els.logoutBtn.classList.remove('hidden');
  }
}

function showError(msg) {
  els.loginError.textContent = msg;
  els.loginError.classList.remove('hidden');
}

async function init() {
  const hasValidConfig =
    Boolean(SUPABASE_URL) &&
    /^https?:\/\//.test(SUPABASE_URL) &&
    !SUPABASE_URL.includes('YOUR_SUPABASE') &&
    Boolean(SUPABASE_ANON_KEY) &&
    !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE');

  if (!hasValidConfig || !window.supabase) {
    showError('Setup required: Configure SUPABASE_URL and SUPABASE_ANON_KEY in Netlify/local environment variables.');
    return;
  }

  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  if (supabaseClient) {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session) {
      fetchData(session.access_token);
    } else {
      showState('login');
    }
  }
}

els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!supabaseClient) return;
  els.loginError.classList.add('hidden');
  showState('loading');

  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

  if (error) {
    showState('login');
    showError(error.message);
  } else if (data.session) {
    fetchData(data.session.access_token);
  }
});

els.logoutBtn.addEventListener('click', async () => {
  if (supabaseClient) await supabaseClient.auth.signOut();
  showState('login');
  els.loginForm.reset();
});

async function fetchData(token) {
  showState('loading');
  try {
    const res = await fetch('/.netlify/functions/analytics', {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await res.json();

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        await supabaseClient.auth.signOut();
        showState('login');
        showError(data.error || 'Access Denied');
        return;
      }
      throw new Error(data.error || 'Failed to fetch data');
    }

    renderDashboard(data);
  } catch (err) {
    showState('login');
    showError(err.message);
  }
}

function renderDashboard(data) {
  showState('dashboard');

  document.getElementById('m-today-visitors').textContent = data.metrics.today.unique_visitors;
  document.getElementById('m-today-views').textContent = data.metrics.today.page_views;
  document.getElementById('m-7d-visitors').textContent = data.metrics.seven_days.unique_visitors;
  document.getElementById('m-7d-views').textContent = data.metrics.seven_days.page_views;

  currentChartData = data.chart_data;
  renderChart();
}

function renderChart() {
  els.chartContainer.innerHTML = '';
  if (!currentChartData || currentChartData.length === 0) {
    els.emptyState.classList.remove('hidden');
    return;
  }
  els.emptyState.classList.add('hidden');

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

  const chartDays = [];
  let maxViews = 0;

  for (let i = currentDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dayStr = formatter.format(d);

    const row = currentChartData.find(r => r.day === dayStr) || { page_views: 0, unique_visitors: 0 };
    if (row.page_views > maxViews) maxViews = row.page_views;
    chartDays.push({ date: dayStr, ...row });
  }

  if (maxViews === 0) maxViews = 1;

  chartDays.forEach(day => {
    const heightPct = Math.max((day.page_views / maxViews) * 100, 2);

    const wrapper = document.createElement('div');
    wrapper.className = 'bar-wrapper';

    const bar = document.createElement('div');
    bar.className = 'chart-bar w-full max-w-[40px]';
    bar.style.height = `${heightPct}%`;
    if (day.page_views === 0) bar.style.backgroundColor = '#334155';

    const tooltip = document.createElement('div');
    tooltip.className = 'tooltip';
    tooltip.innerHTML = `<strong>${day.date}</strong><br/>Views: ${day.page_views}<br/>Visitors: ${day.unique_visitors}`;

    const label = document.createElement('div');
    label.className = 'text-[10px] text-slate-500 mt-2 truncate w-full text-center hidden sm:block';
    label.textContent = day.date.substring(5);

    wrapper.appendChild(tooltip);
    wrapper.appendChild(bar);
    wrapper.appendChild(label);
    els.chartContainer.appendChild(wrapper);
  });
}

els.btn7d.addEventListener('click', () => {
  currentDays = 7;
  els.btn7d.className = 'px-4 py-1.5 text-sm font-medium rounded-md bg-slate-800 text-white shadow-sm';
  els.btn30d.className = 'px-4 py-1.5 text-sm font-medium rounded-md text-slate-400 hover:text-white transition-colors';
  renderChart();
});

els.btn30d.addEventListener('click', () => {
  currentDays = 30;
  els.btn30d.className = 'px-4 py-1.5 text-sm font-medium rounded-md bg-slate-800 text-white shadow-sm';
  els.btn7d.className = 'px-4 py-1.5 text-sm font-medium rounded-md text-slate-400 hover:text-white transition-colors';
  renderChart();
});

document.addEventListener('DOMContentLoaded', init);
})();
