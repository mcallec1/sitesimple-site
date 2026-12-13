const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');

function setMenuOpen(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
}

menu.addEventListener('click', () => setMenuOpen(!nav.classList.contains('open')));
nav.addEventListener('click', event => {
  if (event.target.closest('a')) setMenuOpen(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenuOpen(false);
    menu.focus();
  }
});
matchMedia('(min-width: 901px)').addEventListener('change', () => setMenuOpen(false));

const business = document.getElementById('business');
const comparisons = document.querySelectorAll('.case-panel');
const position = document.getElementById('position');
const previews = document.querySelector('.makeover-thumbs');
const thumbnails = Array.from(comparisons, (panel, index) => {
  const label = document.createElement('label');
  label.title = panel.getAttribute('aria-label');
  const radio = document.createElement('input');
  radio.type = 'radio';
  radio.name = 'makeover';
  radio.setAttribute('aria-label', label.title);
  radio.addEventListener('change', () => showMakeover(index));
  const image = new Image(240, 154);
  image.alt = '';
  image.loading = 'lazy';
  image.src = panel.querySelector('.case-image:last-child img').src.replace('/proof/', '/proof/thumbs/');
  label.append(radio, image);
  previews.append(label);
  return radio;
});

function showMakeover(index) {
  const selected = (index + comparisons.length) % comparisons.length;
  business.selectedIndex = selected;
  thumbnails[selected].checked = true;
  comparisons.forEach((panel, number) => {
    panel.hidden = number !== selected;
  });
  position.textContent = String(selected + 1).padStart(2, '0');
}

business.addEventListener('change', () => showMakeover(business.selectedIndex));
document.querySelector('.prev').addEventListener('click', () => showMakeover(business.selectedIndex - 1));
document.querySelector('.next').addEventListener('click', () => showMakeover(business.selectedIndex + 1));
showMakeover(business.selectedIndex);

const viewer = document.getElementById('proof-viewer');
const fullImage = viewer.querySelector('img');
const scroller = viewer.querySelector('.proof-scroll');
document.querySelector('#examples').addEventListener('click', event => {
  const link = event.target.closest('.case-image');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  fullImage.src = link.href;
  fullImage.alt = link.querySelector('img').alt;
  document.getElementById('proof-title').textContent = fullImage.alt;
  viewer.showModal();
  scroller.scrollTop = 0;
  scroller.focus();
});

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

const dialog = document.getElementById('request-dialog');
const form = document.getElementById('request-form');
const submit = form.querySelector('button[type="submit"]');
const result = dialog.querySelector('.form-result');
const error = document.getElementById('request-error');
const local = !['sitesimple.au', 'www.sitesimple.au'].includes(location.hostname);
const endpoint = local ? '/submit' : 'https://api.sitesimple.au/submit';

for (const trigger of document.querySelectorAll('[data-open-request]')) {
  trigger.addEventListener('click', () => {
    setMenuOpen(false);
    if (form.hidden) {
      form.hidden = false;
      result.hidden = true;
    }
    dialog.showModal();
  });
}

const website = form.elements.currentWebsite;
website.addEventListener('input', () => website.setCustomValidity(''));
form.elements.name.addEventListener('input', () => form.elements.name.setCustomValidity(''));

function websiteAddress(value) {
  const address = value.trim();
  const hasScheme = /^[a-z][\w+.-]*:/i.test(address);
  try {
    const url = new URL(hasScheme ? address : 'https://' + address);
    if (['https:', 'http:'].includes(url.protocol) && url.hostname.includes('.') &&
        !url.username && !url.password) return url.href;
  } catch {
    // Show a field-level validation message below.
  }
  return '';
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const address = websiteAddress(website.value);
  website.setCustomValidity(address ? '' : 'Enter a website address, such as yourbusiness.com.au.');
  const name = form.elements.name.value.trim();
  form.elements.name.setCustomValidity(name ? '' : 'Enter your name.');
  if (!form.reportValidity()) return;

  const data = new FormData(form);
  const fields = {
    'Website address': address,
    'Name': name,
    'Email address': data.get('email').trim(),
    'Message': 'Request for a one-off AUD $49 website makeover.',
    'Requested changes': data.get('notes').trim()
  };

  submit.disabled = true;
  submit.textContent = 'Sending…';
  form.setAttribute('aria-busy', 'true');
  error.textContent = '';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        siteSlug: 'sitesimple', business: 'SiteSimple', page: location.pathname,
        website: data.get('website'), fields
      })
    });
    const receipt = await response.json();
    const saved = local ? receipt.saved === true : receipt.email === 'sent';
    if (!response.ok || !receipt.ok || !saved) throw new Error('Unconfirmed submission');
    result.textContent = local
      ? 'Test request saved on this computer. No email or payment was sent.'
      : 'Your makeover request has been sent to SiteSimple. No payment was taken.';
    form.reset();
    form.hidden = true;
    result.hidden = false;
    if (dialog.open) result.focus();
  } catch {
    error.textContent = local
      ? 'Your local request could not be confirmed. Check that the SiteSimple preview server is running and try again.'
      : 'We couldn’t confirm delivery. Your details are still here. Try again or email marc@sitesimple.au.';
  } finally {
    submit.disabled = false;
    submit.textContent = 'Send makeover request';
    form.removeAttribute('aria-busy');
  }
});
