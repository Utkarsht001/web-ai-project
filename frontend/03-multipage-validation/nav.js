(function () {
  const toggleBtn = document.getElementById('hamburgerBtn');
  const nav = document.getElementById('siteNav');
  if (toggleBtn && nav) {
    toggleBtn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', String(open));
    });
  }
})();
