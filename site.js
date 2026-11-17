// Wise Performance: scroll effects shared by every page.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Darken the menu bar and fill the progress bar as the page scrolls
  var nav = document.querySelector('nav');
  var bar = document.createElement('div');
  bar.className = 'scroll-progress';
  document.body.appendChild(bar);
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (nav) nav.classList.toggle('scrolled', y > 40);
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // Fade sections in as they scroll into view. Only things below the first
  // screen are hidden, so nothing visible on load ever blinks.
  if (reduce || !('IntersectionObserver' in window)) return;
  var selector = [
    '.section-label', '.section-title', '.section-sub',
    '.about-eyebrow', '.about-name', '.about-role', '.about-text', '.about-card',
    '.program-card', '.pricing-card', '.consult-banner', '.hiw-step',
    '.faq-item', '.product-card', '.free-section-left', '.free-section-right',
    '.form-wrap', '.contact-email-wrap',
    '.way', '.pillar', '.lab-get-item', '.coach-photo', '.coach-text'
  ].join(',');
  var els = Array.prototype.filter.call(document.querySelectorAll(selector), function (el) {
    return el.getBoundingClientRect().top > window.innerHeight;
  });
  els.forEach(function (el) {
    // stagger cards that sit side by side or in a list
    var kind = el.classList[0];
    var sibs = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.classList.contains(kind); });
    el.style.setProperty('--d', Math.min(sibs.indexOf(el), 4) * 0.08 + 's');
    el.classList.add('reveal');
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target;
      el.classList.add('in');
      io.unobserve(el);
      // hand control back to the normal hover transitions once it's in place
      el.addEventListener('transitionend', function done(ev) {
        if (ev.propertyName !== 'transform') return;
        el.classList.remove('reveal', 'in');
        el.style.removeProperty('--d');
        el.removeEventListener('transitionend', done);
      });
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  els.forEach(function (el) { io.observe(el); });
})();

// Result numbers count up from zero the first time they scroll into view.
// The page already holds the final values, so nothing breaks without this.
(function () {
  var els = document.querySelectorAll('[data-count]');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!els.length || reduce || !('IntersectionObserver' in window)) return;
  function show(el, v) {
    el.textContent = (el.dataset.prefix || '') + v.toFixed(+el.dataset.decimals || 0) + (el.dataset.suffix || '');
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target, end = parseFloat(el.dataset.count), t0 = null;
      io.unobserve(el);
      requestAnimationFrame(function step(t) {
        if (t0 === null) t0 = t;
        var p = Math.min((t - t0) / 1400, 1);
        show(el, end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      });
    });
  }, { threshold: 0.6 });
  Array.prototype.forEach.call(els, function (el) {
    if (el.getBoundingClientRect().top > window.innerHeight) show(el, 0);
    io.observe(el);
  });
})();

// Contact form: send to Formspree in the background and show a thank-you
// message instead of leaving the site. Falls back to a normal submit if
// fetch is not available.
(function () {
  var form = document.getElementById('contact-form');
  var thanks = document.getElementById('form-thanks');
  if (!form || !thanks || !window.fetch || !window.FormData) return;
  var btn = form.querySelector('.btn-submit');
  var err = form.querySelector('.form-error');
  var label = btn ? btn.innerHTML : '';
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (err) err.hidden = true;
    if (btn) { btn.disabled = true; btn.textContent = 'SENDING…'; }
    fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (res) {
        if (!res.ok) throw new Error('status ' + res.status);
        form.hidden = true;
        thanks.hidden = false;
        thanks.focus();
        if (window.gtag) window.gtag('event', 'generate_lead', { form: 'contact', plan: form.plan ? form.plan.value : '' });
      })
      .catch(function () {
        if (err) err.hidden = false;
        if (btn) { btn.disabled = false; btn.innerHTML = label; }
      });
  });
})();

// Free program form: sign up with Kit in the background and show a thank-you
// on the page. Without fetch, the form posts to Kit normally in a new tab.
(function () {
  var form = document.getElementById('free-form');
  var thanks = document.getElementById('free-thanks');
  if (!form || !thanks || !window.fetch || !window.FormData) return;
  var btn = form.querySelector('button');
  var err = form.parentElement.querySelector('.free-form-error');
  var label = btn ? btn.innerHTML : '';
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (err) err.hidden = true;
    if (btn) { btn.disabled = true; btn.textContent = 'SENDING…'; }
    fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (res) { return res.json().then(function (j) { return { ok: res.ok, j: j }; }); })
      .then(function (r) {
        var j = r.j || {};
        if (!r.ok) throw new Error('kit');
        if (j.status === 'quarantined' && j.url) {
          // Kit sometimes wants a quick "are you human" check before it sends the email
          thanks.querySelector('strong').textContent = 'One quick step';
          thanks.querySelector('span').innerHTML = 'Kit needs a quick check before it sends your program. <a href="' + j.url + '" target="_blank" rel="noopener">Confirm here &rarr;</a>';
        } else if (j.status !== 'success') throw new Error('kit');
        form.hidden = true;
        thanks.hidden = false;
        thanks.focus();
      })
      .catch(function () {
        if (btn) { btn.disabled = false; btn.innerHTML = label; }
        if (err) err.hidden = false;
      });
  });
})();

// Cards with data-href open their page when clicked anywhere,
// except on the buttons and links inside them, which keep doing their own thing.
(function () {
  document.querySelectorAll('[data-href]').forEach(function (card) {
    card.addEventListener('click', function (e) {
      if (e.target.closest('a, button')) return;
      window.location.href = card.dataset.href;
    });
  });
})();