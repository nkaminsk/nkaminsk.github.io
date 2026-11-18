(() => {
  'use strict';

  const config = window.dougieSite;
  const isLive = location.protocol === 'https:' && config.liveHosts.includes(location.hostname);
  const deliversEstimates = isLive && config.estimateEmailEnabled === true;
  const measurementId = isLive && /^G-[A-Z\d]+$/.test(config.measurementId) ? config.measurementId : '';

  const campaign = {};
  const landing = new URL(location.href);
  if (window.parent !== window && landing.searchParams.get('view') === 'phone') {
    const comparison = document.querySelector('.preview-bar a');
    if (comparison) comparison.target = '_parent';
  }
  const cleanLocation = new URL(landing.href);
  cleanLocation.search = '';
  cleanLocation.hash = '';
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const value = landing.searchParams.get(key);
    if (!value || !/^[\w .+-]{1,120}$/.test(value)) continue;
    campaign[key] = value;
    cleanLocation.searchParams.set(key, value);
  }
  const referrer = document.referrer ? new URL(document.referrer) : null;
  const externalReferrer = referrer?.origin !== landing.origin ? referrer : null;

  if (measurementId) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: cleanLocation.href,
      page_referrer: externalReferrer?.origin || ''
    });

    const tag = document.createElement('script');
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    tag.async = true;
    document.head.append(tag);
  }

  function track(name, fields) {
    if (measurementId) window.gtag('event', name, fields);
  }

  const contacts = [
    ['phone', isLive && /^\+[1-9][0-9]{7,14}$/.test(config.contactPhone) ? 'tel:' + config.contactPhone : ''],
    ['email', isLive && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(config.contactEmail) ? 'mailto:' + config.contactEmail : '']
  ];
  for (const [kind, href] of contacts) {
    if (!href) continue;
    const anchor = document.querySelector('[data-contact="' + kind + '"]');
    anchor.href = href;
    anchor.hidden = false;
  }

  const form = document.querySelector('#estimate-form');
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.form-status');
  const contactTarget = form.elements.namedItem('project');

  document.querySelectorAll('[data-event]').forEach(anchor => {
    anchor.addEventListener('click', () => {
      if (anchor.dataset.project) contactTarget.value = anchor.dataset.project;
      track(anchor.dataset.event, { placement: anchor.dataset.placement });
    });
  });

  function showStatus(message, failed = false) {
    status.textContent = message;
    status.classList.toggle('form-error', failed);
  }

  if (deliversEstimates) {
    button.textContent = 'Send estimate request';
    document.querySelector('#preview-note').hidden = true;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;

    if (!deliversEstimates) {
      form.reset();
      showStatus('Demo complete. Your details stayed on this page.');
      return;
    }

    const body = { ...Object.fromEntries(new FormData(form)), ...campaign };
    if (externalReferrer) body.referrer_host = externalReferrer.hostname;

    button.disabled = true;
    button.textContent = 'Sending…';
    showStatus('Sending your estimate request…');
    try {
      const response = await fetch('/api/estimate', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' }
      });
      if (!response.ok || (await response.json()).accepted !== true) {
        showStatus(response.status === 429
          ? 'Too many requests. Please wait a moment and try again.'
          : 'We couldn’t send your request. Please try again.', true);
        return;
      }

      form.reset();
      showStatus('Your estimate request was sent.');
      track('generate_lead', { method: 'estimate_form' });
    } catch {
      showStatus('We couldn’t send your request. Please try again.', true);
    } finally {
      button.disabled = false;
      button.textContent = 'Send estimate request';
    }
  });

  button.disabled = false;

  const viewer = document.querySelector('#photo-viewer');
  if (viewer?.showModal) {
    const photo = viewer.querySelector('img');
    const title = viewer.querySelector('h2');
    const stage = viewer.querySelector('.viewer-stage');
    const original = viewer.querySelector('.viewer-original');
    const previous = viewer.querySelector('[aria-label="Previous photo"]');
    const next = viewer.querySelector('[aria-label="Next photo"]');
    const count = viewer.querySelector('.viewer-count');
    const angle = viewer.querySelector('.viewer-angle');
    const projectsByPhoto = new Map();
    document.querySelectorAll('[data-completed-project]').forEach(card => {
      const angles = Array.from(card.querySelectorAll('[data-photo]'));
      angles.forEach((link, index) => projectsByPhoto.set(link.href, { angles, index }));
    });
    let activeAngles = [];
    let currentIndex = 0;

    function sizePhoto() {
      if (viewer.open) photo.sizes = Math.ceil(stage.getBoundingClientRect().width) + 'px';
    }

    function display(index) {
      currentIndex = (index + activeAngles.length) % activeAngles.length;
      const link = activeAngles[currentIndex];
      const full = new URL(link.href);
      const name = full.pathname.split('/').pop().replace(/\.[^.]+$/, '');
      const fullWidth = name.startsWith('shower-') ? 1024 : 1086;
      const candidates = [328, 480, 704, 960].map(width =>
        new URL('thumbs/' + name + '-' + width + '.webp', full).href + ' ' + width + 'w'
      );
      title.textContent = link.dataset.photo;
      angle.textContent = link.dataset.angle;
      count.textContent = (currentIndex + 1) + ' of ' + activeAngles.length;
      original.href = link.href;
      photo.alt = link.querySelector('img')?.alt || link.dataset.photoAlt;
      sizePhoto();
      photo.srcset = [...candidates, full.href + ' ' + fullWidth + 'w'].join(', ');
      photo.src = full.href;
    }

    document.querySelectorAll('[data-photo]').forEach(link => {
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const project = projectsByPhoto.get(link.href);
        if (!project) return;
        event.preventDefault();
        activeAngles = project.angles;
        viewer.showModal();
        display(project.index);
      });
    });
    previous.addEventListener('click', () => display(currentIndex - 1));
    next.addEventListener('click', () => display(currentIndex + 1));
    viewer.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        display(currentIndex + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    window.addEventListener('resize', sizePhoto);
  }
})();
