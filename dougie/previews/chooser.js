(() => {
  const open = document.querySelector('.phone-preview-open');
  const dialog = document.querySelector('.phone-preview');
  if (!dialog?.showModal) return;

  const select = dialog.querySelector('select');
  const screen = dialog.querySelector('.phone-screen');
  for (const link of document.querySelectorAll('.choice')) {
    const label = document.getElementById(link.getAttribute('aria-labelledby')).firstChild.textContent.trim();
    select.add(new Option(label, link.href));
  }
  function showPage() {
    const frame = document.createElement('iframe');
    frame.title = select.selectedOptions[0].text + ' at phone width';
    const preview = new URL(select.value);
    preview.searchParams.set('view', 'phone');
    frame.src = preview.href;
    screen.replaceChildren(frame);
  }

  open.hidden = false;
  open.addEventListener('click', () => {
    dialog.showModal();
    showPage();
  });
  select.addEventListener('change', showPage);
  dialog.addEventListener('close', () => screen.replaceChildren());
})();
