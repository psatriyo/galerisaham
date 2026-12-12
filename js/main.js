/* GaleriSaham — site script (no dependencies)
 * - Language toggle: Indonesian is the page's real content. Any element with a
 *   `data-en` attribute swaps its text to English; `data-en-label` swaps aria-label.
 *   <title data-en="..."> is handled the same way.
 * - Accessible mobile menu
 * - Reveal-on-scroll (content stays visible without JS)
 * - Analytics hooks: WhatsApp, sign-up and form events (no tracker until GA4_ID is set)
 * - "Ask about a program" form: opens WhatsApp with the message filled in
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var STORAGE_KEY = 'galerisaham-lang';

  /* Analytics: paste your GA4 measurement ID (for example 'G-XXXXXXXXXX') to turn on
   * Google Analytics on every page. Leave empty to load no tracker at all.
   * Events still go to window.dataLayer / window.plausible if you add those yourself. */
  var GA4_ID = '';

  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { /* storage blocked: ignore */ }
    return null;
  }

  /* ---------- Language ---------- */
  var Lang = {
    current: 'id',

    init: function () {
      var saved = store(STORAGE_KEY);
      var buttons = document.querySelectorAll('[data-set-lang]');
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].addEventListener('click', this.onClick.bind(this));
      }
      this.apply(saved === 'en' ? 'en' : 'id');
    },

    onClick: function (e) {
      var lang = e.currentTarget.getAttribute('data-set-lang');
      if (lang !== this.current) {
        this.apply(lang);
        store(STORAGE_KEY, lang);
      }
    },

    apply: function (lang) {
      this.current = lang;
      root.setAttribute('lang', lang);

      var els = document.querySelectorAll('[data-en]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.tagName === 'TITLE') continue;
        if (el.getAttribute('data-id') === null) el.setAttribute('data-id', el.textContent);
        el.textContent = lang === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-id');
      }

      var labelled = document.querySelectorAll('[data-en-label]');
      for (var j = 0; j < labelled.length; j++) {
        var l = labelled[j];
        if (l.getAttribute('data-id-label') === null) l.setAttribute('data-id-label', l.getAttribute('aria-label') || '');
        l.setAttribute('aria-label', lang === 'en' ? l.getAttribute('data-en-label') : l.getAttribute('data-id-label'));
      }

      var title = document.querySelector('title[data-en]');
      if (title) {
        if (!title.getAttribute('data-id')) title.setAttribute('data-id', document.title);
        document.title = lang === 'en' ? title.getAttribute('data-en') : title.getAttribute('data-id');
      }

      var buttons = document.querySelectorAll('[data-set-lang]');
      for (var k = 0; k < buttons.length; k++) {
        buttons[k].setAttribute('aria-pressed', String(buttons[k].getAttribute('data-set-lang') === lang));
      }
    }
  };

  /* ---------- Mobile menu ---------- */
  var Menu = {
    init: function () {
      this.toggle = document.querySelector('.menu-toggle');
      this.nav = document.getElementById('site-nav');
      if (!this.toggle || !this.nav) return;

      var self = this;
      this.toggle.addEventListener('click', function () {
        self.set(self.toggle.getAttribute('aria-expanded') !== 'true');
      });
      this.nav.addEventListener('click', function (e) {
        if (e.target.closest('a')) self.set(false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && self.toggle.getAttribute('aria-expanded') === 'true') {
          self.set(false);
          self.toggle.focus();
        }
      });
      window.matchMedia('(min-width: 1081px)').addEventListener('change', function (mq) {
        if (mq.matches) self.set(false);
      });
    },

    set: function (open) {
      this.toggle.setAttribute('aria-expanded', String(open));
      this.nav.classList.toggle('open', open);
      document.body.classList.toggle('menu-open', open);
    }
  };

  /* ---------- Reveal on scroll ---------- */
  var Reveal = {
    init: function () {
      var items = document.querySelectorAll('.reveal');
      if (!items.length) return;
      if (!('IntersectionObserver' in window)) {
        for (var i = 0; i < items.length; i++) items[i].classList.add('visible');
        return;
      }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -40px 0px', threshold: 0.08 });
      for (var j = 0; j < items.length; j++) io.observe(items[j]);
    }
  };


  /* ---------- Analytics ---------- */
  var Track = {
    init: function () {
      if (GA4_ID) {
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', GA4_ID, { anonymize_ip: true });
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA4_ID);
        document.head.appendChild(s);
      }
      document.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('a') : null;
        if (!a) return;
        var href = a.getAttribute('href') || '';
        var name = a.getAttribute('data-track');
        if (!name && href.indexOf('wa.me/') !== -1) name = 'whatsapp_click';
        if (!name) return;
        Track.send(name, {
          place: a.getAttribute('data-track-place') || Track.place(a),
          page: window.location.pathname
        });
      });
    },
    place: function (el) {
      var section = el.closest('section, header, footer, .mobile-cta');
      if (!section) return 'page';
      return section.id || section.className.split(' ')[0] || section.tagName.toLowerCase();
    },
    send: function (name, params) {
      try {
        if (typeof window.gtag === 'function') window.gtag('event', name, params);
        if (typeof window.plausible === 'function') window.plausible(name, { props: params });
        if (Array.isArray(window.dataLayer) && typeof window.gtag !== 'function') {
          window.dataLayer.push({ event: name, place: params.place, page: params.page });
        }
      } catch (err) { /* never break the page for analytics */ }
    }
  };

  /* ---------- "Ask about a program" form ---------- */
  var SignupForm = {
    init: function () {
      var form = document.getElementById('signup-form');
      if (!form) return;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = form.elements.name;
        var error = document.getElementById('su-error');
        var value = (name.value || '').trim();
        if (!value) {
          name.setAttribute('aria-invalid', 'true');
          if (error) error.hidden = false;
          name.focus();
          return;
        }
        name.removeAttribute('aria-invalid');
        if (error) error.hidden = true;
        var interest = form.elements.interest.value;
        var level = form.elements.level.value;
        var text = 'Halo GaleriSaham, saya ' + value + '. Saya tertarik dengan ' + interest +
          '. Pengalaman trading saya: ' + level + '. Boleh minta info lebih lanjut?';
        var url = 'https://wa.me/' + form.getAttribute('data-wa') + '?text=' + encodeURIComponent(text);
        Track.send('signup_form_submit', { place: 'signup', interest: interest, page: window.location.pathname });
        var win = window.open(url, '_blank');
        if (win) { win.opener = null; } else { window.location.href = url; }
      });
    }
  };

  function init() {
    window.GS_READY = true;
    Lang.init();
    Menu.init();
    Reveal.init();
    Track.init();
    SignupForm.init();
    var year = document.querySelectorAll('[data-year]');
    for (var i = 0; i < year.length; i++) year[i].textContent = new Date().getFullYear();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
