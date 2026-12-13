// Navbar Scroll Detach Animation & Mobile Menu Toggle
const mainHeader = document.getElementById('mainHeader');

function handleNavbarDetach() {
  if (!mainHeader) return;
  if (window.scrollY > 35) {
    mainHeader.classList.add('nav-detached');
  } else {
    mainHeader.classList.remove('nav-detached');
  }
}

window.addEventListener('scroll', handleNavbarDetach, { passive: true });
handleNavbarDetach();

function toggleMobileMenu() {
  const menu = document.getElementById('mobileMenu');
  if (!menu) return;
  menu.classList.toggle('hidden');
  if (mainHeader) {
    if (!menu.classList.contains('hidden')) {
      mainHeader.classList.add('menu-open');
    } else {
      mainHeader.classList.remove('menu-open');
    }
  }
}
