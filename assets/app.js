(function () {
  'use strict';

  // ---------- Cookie consent (versioned opt-in) ----------
  var banner = document.getElementById('cookie-banner');
  var settingsBox = document.getElementById('cookie-settings');
  var version = banner ? banner.getAttribute('data-version') : '';
  var key = 'gc_cookie_consent_' + version;

  function readConsent() {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeConsent(prefs) {
    try {
      window.localStorage.setItem(key, JSON.stringify(prefs));
    } catch (e) {
      // Ignore storage errors (private browsing).
    }
    closeConsent();
  }

  function openConsent(showSettings) {
    if (!banner) return;
    banner.classList.add('open');
    if (settingsBox) {
      var current = readConsent() || { necessary: true, analytics: false, marketing: false };
      var analytics = document.getElementById('cookie-analytics');
      var marketing = document.getElementById('cookie-marketing');
      if (analytics) analytics.checked = !!current.analytics;
      if (marketing) marketing.checked = !!current.marketing;
      settingsBox.classList.toggle('open', !!showSettings);
    }
  }

  function closeConsent() {
    if (banner) banner.classList.remove('open');
    if (settingsBox) settingsBox.classList.remove('open');
  }

  if (banner && !readConsent()) {
    openConsent(false);
  }

  var acceptAll = document.getElementById('cookie-accept-all');
  if (acceptAll) acceptAll.addEventListener('click', function () {
    writeConsent({ necessary: true, analytics: true, marketing: true, version: version });
  });

  var necessaryOnly = document.getElementById('cookie-necessary');
  if (necessaryOnly) necessaryOnly.addEventListener('click', function () {
    writeConsent({ necessary: true, analytics: false, marketing: false, version: version });
  });

  var openSettings = document.getElementById('cookie-open-settings');
  if (openSettings) openSettings.addEventListener('click', function () {
    if (settingsBox) settingsBox.classList.toggle('open');
  });

  var saveSettings = document.getElementById('cookie-save-settings');
  if (saveSettings) saveSettings.addEventListener('click', function () {
    var analytics = document.getElementById('cookie-analytics');
    var marketing = document.getElementById('cookie-marketing');
    writeConsent({
      necessary: true,
      analytics: !!(analytics && analytics.checked),
      marketing: !!(marketing && marketing.checked),
      version: version
    });
  });

  var reopen = document.getElementById('reopen-cookie-settings');
  if (reopen) reopen.addEventListener('click', function (e) {
    e.preventDefault();
    openConsent(true);
  });

  // ---------- Brand dropdown, PIN auto-detect, card type, currency ----------
  var pinInput = document.getElementById('pin');
  var brandInput = document.getElementById('brand');
  var brandSelect = document.getElementById('brand-select');
  var currencySelect = document.getElementById('currency');
  var cardTypeInput = document.getElementById('card_type');
  var pinField = document.getElementById('pin-field');
  var pinState = document.getElementById('pin-state');
  var brandChip = document.getElementById('selected-brand-chip');
  var brandChipText = document.getElementById('selected-brand-text');

  function applyPinRequirement(requiresPin, source) {
    if (!pinField || !pinInput) return;
    pinField.hidden = !requiresPin;
    pinInput.required = !!requiresPin;
    if (!requiresPin) pinInput.value = '';
    if (pinState) {
      pinState.hidden = !requiresPin;
      pinState.className = 'pin-state need-pin';
      pinState.textContent = source === 'card'
        ? 'Auto-detected: this card requires a PIN'
        : 'PIN required for this card / brand';
    }
  }

  function optionFor(slug) {
    if (!brandSelect) return null;
    for (var i = 0; i < brandSelect.options.length; i++) {
      if (brandSelect.options[i].value === slug) return brandSelect.options[i];
    }
    return null;
  }

  function selectBrand(slug, source) {
    if (!brandInput || !slug) return;
    brandInput.value = slug;
    if (brandSelect) brandSelect.value = slug;
    var opt = optionFor(slug);
    if (brandChipText) brandChipText.textContent = opt ? (opt.getAttribute('data-name') || opt.text) : slug.replace(/_/g, ' ');
    if (opt && currencySelect) {
      var defCurrency = opt.getAttribute('data-currency');
      if (defCurrency) currencySelect.value = defCurrency;
    }
    applyPinRequirement(opt ? opt.getAttribute('data-pin') === '1' : true, source || 'brand');
  }

  if (brandSelect) brandSelect.addEventListener('change', function () {
    selectBrand(this.value, 'brand');
  });

  var segButtons = document.querySelectorAll('.seg-btn[data-type]');
  for (var s = 0; s < segButtons.length; s++) {
    segButtons[s].addEventListener('click', function () {
      for (var k = 0; k < segButtons.length; k++) {
        segButtons[k].classList.toggle('active', segButtons[k] === this);
      }
      if (cardTypeInput) cardTypeInput.value = this.getAttribute('data-type');
    });
  }

  var codeInput = document.getElementById('code');
  var detectTimer = null;
  var lastDetected = '';
  if (codeInput && brandInput) {
    codeInput.addEventListener('input', function () {
      var code = this.value.replace(/[^A-Za-z0-9-]/g, '').toUpperCase();
      if (codeInput.value !== code) codeInput.value = code;
      if (detectTimer) window.clearTimeout(detectTimer);
      if (code.length < 6) {
        lastDetected = '';
        return;
      }
      var typed = code;
      detectTimer = window.setTimeout(function () {
        if (typed !== codeInput.value.trim().toUpperCase()) return;
        fetch('index.php?page=api&code=' + encodeURIComponent(typed), { credentials: 'same-origin' })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (!data || !data.found || typed !== codeInput.value.trim().toUpperCase()) {
              lastDetected = '';
              selectBrand(brandInput.value, 'brand');
              return;
            }
            lastDetected = typed;
            if (data.brand) selectBrand(data.brand, 'card');
            if (data.card_type) {
              if (cardTypeInput) cardTypeInput.value = data.card_type;
              for (var k = 0; k < segButtons.length; k++) {
                segButtons[k].classList.toggle('active', segButtons[k].getAttribute('data-type') === data.card_type);
              }
            }
            if (data.currency && currencySelect) currencySelect.value = data.currency;
            applyPinRequirement(!!data.requires_pin, 'card');
          })
          .catch(function () {});
      }, 280);
    });
  }

  if (brandInput && brandSelect) {
    selectBrand(brandInput.value, 'brand');
  }

  // ---------- Optional "amount on the card" (shows selected currency) ----------
  var amountInput = document.getElementById('amount_on_card');
  var amountBadge = document.getElementById('amount-currency-code');
  var amountSymbols = { USD: '$', GBP: '\u00A3', AUD: 'A$', NZD: 'NZ$' };
  if (amountInput && amountBadge && currencySelect) {
    function syncAmountCurrency() {
      var cur = currencySelect.value;
      var sym = amountSymbols[cur] || '$';
      amountBadge.textContent = cur + ' (' + sym + ')';
    }
    currencySelect.addEventListener('change', syncAmountCurrency);
    syncAmountCurrency();
  }

  // ---------- Copy buttons & delete confirm ----------
  var copyButtons = document.querySelectorAll('[data-copy]');
  for (var i = 0; i < copyButtons.length; i++) {
    copyButtons[i].addEventListener('click', function () {
      var text = this.getAttribute('data-copy') || '';
      var btn = this;
      function done() {
        var old = btn.textContent;
        btn.textContent = 'Copied';
        window.setTimeout(function () { btn.textContent = old; }, 1400);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {});
      }
    });
  }

  var confirmForms = document.querySelectorAll('[data-confirm]');
  for (var j = 0; j < confirmForms.length; j++) {
    confirmForms[j].addEventListener('submit', function (e) {
      if (!window.confirm(this.getAttribute('data-confirm'))) {
        e.preventDefault();
      }
    });
  }
})();
