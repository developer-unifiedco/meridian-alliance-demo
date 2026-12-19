(() => {
  const products = catalogue.flatMap(group => group.products);
  const items = new Map(products.map(product => [product.code, product]));
  const search = document.querySelector('#search-panel');
  const productDialog = document.querySelector('#product-panel');
  const quote = document.querySelector('#quote-panel');
  const mobile = document.querySelector('#mobile-panel');
  const searchInput = document.querySelector('#product-search');
  const announcement = document.querySelector('#feedback');
  const quoteStorageKey = 'meridian-quote-v1';
  const email = 'meridianallianceuae@gmail.com';
  const phone = '971589061925';
  const dialogTriggers = new WeakMap();
  let detailsCode;
  let quoteItems = new Map();
  let market = 'UAE';
  const announcements = [
    ['Wholesale sweets & snacks for the UAE and export', '#wholesale'],
    ['Browse the Russian confectionery catalogue', 'assets/Meridian_Russian_Catalogue_Without_Prices.pdf'],
    ['Mixed assortment enquiries welcome', '#wholesale'],
  ];
  let activeAnnouncement = 0;

  try {
    const stored = JSON.parse(localStorage.getItem(quoteStorageKey) ?? '[]');
    if (Array.isArray(stored)) {
      quoteItems = new Map(stored.filter(entry => Array.isArray(entry)
        && items.has(entry[0]) && Number.isInteger(entry[1]) && entry[1] > 0 && entry[1] <= 999));
    }
  } catch {
    // The quote list still works when browser storage is unavailable.
  }

  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  const productImage = (product, className = '') => `<img src="${product.image}" alt="" class="${className}" width="720" height="540" loading="lazy" decoding="async">`;

  const featuredRows = [
    { id: 'milk-candies', title: 'Milk candies', products: catalogue[0].products },
    { id: 'pralines', title: 'Chocolate & snacks', products: [...catalogue[3].products, ...catalogue[2].products] },
    { id: 'fruit-jellies', title: 'Fruit jellies', products: catalogue[1].products },
  ];

  function productCard(product) {
    return `<li class="product-card"${product.code === 'A521' ? ' id="parkur-mini"' : ''}>
      <button type="button" class="product-photo" data-product="${product.code}" aria-label="View ${product.name}">${productImage(product)}</button>
      <div class="product-info">
        <p class="product-brand">${product.brand}</p>
        <h3><button type="button" data-product="${product.code}">${product.name}</button></h3>
        <div class="product-order">
          <details class="case-picker" data-flyout data-case-picker>
            <summary aria-label="Case quantity for ${product.name}, 1 case"><span>1 case</span>${icon('down')}</summary>
            <div>${[1, 2, 3, 5, 10].map(quantity => `<button type="button" data-case="${quantity}" aria-pressed="${quantity === 1}">${quantity} ${quantity === 1 ? 'case' : 'cases'}</button>`).join('')}</div>
          </details>
          <strong>${product.weight} net</strong>
        </div>
        <p class="product-pack">${product.pack} per case</p>
        <button type="button" class="add-button" data-add="${product.code}" aria-label="Add ${product.name} to quote">
          <span class="add-button-icon" aria-hidden="true">${icon('plus')}${icon('check')}</span><span class="add-button-label">Add</span>
        </button>
      </div>
    </li>`;
  }

  document.querySelector('#product-rows').innerHTML = featuredRows.map(group => `
    <section class="product-section page-width" id="${group.id}" aria-labelledby="${group.id}-heading" data-rail>
      <div class="section-heading">
        <div class="section-title">
          <h2 id="${group.id}-heading">${group.title}</h2>
          <button type="button" class="text-link" data-category-search="${group.id}">View all</button>
        </div>
        <div class="rail-actions">
          <button type="button" class="rail-arrow" data-scroll="-1" aria-label="Previous ${group.title} products" disabled>${icon('left')}</button>
          <button type="button" class="rail-arrow" data-scroll="1" aria-label="Next ${group.title} products" disabled>${icon('right')}</button>
        </div>
      </div>
      <ul class="product-rail">${group.products.map(productCard).join('')}</ul>
    </section>`).join('');

  document.querySelectorAll('[data-rail]').forEach(section => {
    const rail = section.querySelector('.product-rail');
    const [previous, next] = section.querySelectorAll('[data-scroll]');
    const update = () => {
      previous.disabled = rail.scrollLeft < 2;
      next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
    };
    [previous, next].forEach(button => button.addEventListener('click', () => {
      const cardWidth = rail.firstElementChild.getBoundingClientRect().width;
      rail.scrollBy({
        left: Number(button.dataset.scroll) * (cardWidth + parseFloat(getComputedStyle(rail).columnGap)),
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }));
    rail.addEventListener('scroll', update, { passive: true });
    new ResizeObserver(update).observe(rail);
    update();
  });

  const prefetchRail = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(({ target }) => {
      target.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
      prefetchRail.unobserve(target);
    });
  }, { rootMargin: '400px 0px' });

  document.querySelectorAll('[data-rail]').forEach(rail => prefetchRail.observe(rail));

  const backToTop = document.querySelector('.back-to-top');
  const observeHero = new IntersectionObserver(([entry]) => {
    backToTop.hidden = entry.isIntersecting;
  });
  observeHero.observe(document.querySelector('.home-hero'));

  function showDialog(dialog, trigger) {
    const previous = document.querySelector('dialog[open]');
    dialogTriggers.set(dialog, previous ? dialogTriggers.get(previous) : trigger);
    if (previous && previous !== dialog) previous.close();
    if (!dialog.open) dialog.showModal();
  }

  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (!document.querySelector('dialog[open]')) dialogTriggers.get(dialog)?.focus();
    });
  });

  let categoryFilter = null;

  function updateSearch() {
    const tokens = searchInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (categoryFilter?.products ?? products).filter(product => {
      const text = `${product.name} ${product.brand} ${product.category} ${product.code}`.toLowerCase();
      return tokens.every(token => text.includes(token));
    });
    document.querySelector('#search-summary').textContent = matches.length
      ? `${matches.length} ${matches.length === 1 ? 'product' : 'products'}`
      : 'No products found. Try a different name, brand, or item code.';
    document.querySelector('#search-results').innerHTML = matches.map(product => `
      <li><button class="search-result" type="button" data-product="${product.code}">
        ${productImage(product)}
        <span><strong>${product.name}</strong><small>${product.brand} · ${product.pack} · ${product.code}</small></span>
        ${icon('right')}
      </button></li>`).join('');
  }

  function openSearch(trigger, group = null) {
    categoryFilter = group;
    searchInput.value = '';
    document.querySelector('#search-heading').textContent = group?.title ?? 'Search products';
    updateSearch();
    showDialog(search, trigger);
    if (matchMedia('(pointer: fine)').matches) searchInput.focus();
  }
  searchInput.addEventListener('input', updateSearch);

  function showProduct(code, trigger) {
    const product = items.get(code);
    detailsCode = code;
    document.querySelector('#product-heading').textContent = product.name;
    document.querySelector('#product-detail').innerHTML = `
      <div class="detail-photo">${productImage(product)}</div>
      <dl class="product-facts">
        <div><dt>Brand</dt><dd>${product.brand}</dd></div>
        <div><dt>${code.length === 13 ? 'GTIN' : 'Item code'}</dt><dd>${code}</dd></div>
        <div><dt>Case format</dt><dd>${product.pack}</dd></div>
        <div><dt>Net weight</dt><dd>${product.weight}</dd></div>
      </dl>`;
    showDialog(productDialog, trigger);
  }

  function messageText() {
    const lines = [...quoteItems].map(([code, quantity]) => {
      const product = items.get(code);
      return `• ${product.name} (${code}), ${product.pack} × ${quantity} ${quantity === 1 ? 'case' : 'cases'}`;
    });
    return [
      'Hello Meridian Alliance,',
      '',
      'I would like a wholesale quote and current availability.',
      `Market: ${market}`,
      ...lines,
      '',
      'Company:',
      'Delivery destination:',
    ].join('\n');
  }

  function paintQuote() {
    const quantity = [...quoteItems.values()].reduce((total, count) => total + count, 0);
    const count = document.querySelector('#quote-count');
    count.textContent = quantity;
    count.hidden = !quantity;
    document.querySelector('#dock-quote-count').textContent = quantity;
    document.querySelectorAll('.quote-trigger').forEach(button => {
      button.setAttribute('aria-label', `Quote list, ${quantity} ${quantity === 1 ? 'case' : 'cases'}`);
    });
    document.querySelector('#quote-empty').hidden = Boolean(quantity);
    document.querySelector('#quote-list').innerHTML = [...quoteItems].map(([code, units]) => {
      const product = items.get(code);
      return `<li class="quote-item">
        ${productImage(product)}
        <div><strong>${product.name}</strong><small>${product.pack} per case</small>
          <div class="quantity-controls">
            <button type="button" data-change="-1" data-code="${code}" aria-label="Remove one case of ${product.name}">${icon('minus')}</button>
            <span>${units}</span>
            <button type="button" data-change="1" data-code="${code}" aria-label="Add one case of ${product.name}" ${units === 999 ? 'disabled' : ''}>${icon('plus')}</button>
          </div>
        </div>
      </li>`;
    }).join('');
    const message = encodeURIComponent(messageText());
    document.querySelector('#quote-email').href = `mailto:${email}?subject=Wholesale%20quote%20request&body=${message}`;
    document.querySelector('#quote-whatsapp').href = `https://wa.me/${phone}?text=${message}`;
  }

  function changeQuantity(code, step) {
    const count = Math.min(999, (quoteItems.get(code) ?? 0) + step);
    if (count > 0) quoteItems.set(code, count);
    else quoteItems.delete(code);
    try {
      localStorage.setItem(quoteStorageKey, JSON.stringify([...quoteItems]));
    } catch {
      // The latest quantities remain available for the current visit.
    }
    paintQuote();
  }

  const flyouts = [...document.querySelectorAll('[data-flyout]')];
  const mainNav = document.querySelector('.main-nav');
  let activeMega = null;
  let clickedMega = null;
  let megaCloseTimer;

  function setMega(trigger = null, keyboard = false) {
    clearTimeout(megaCloseTimer);
    if (activeMega === trigger) return;
    clickedMega = null;
    if (activeMega) {
      activeMega.setAttribute('aria-expanded', 'false');
      const panel = activeMega.nextElementSibling;
      panel.inert = true;
      panel.removeAttribute('data-open');
      panel.toggleAttribute('data-instant', keyboard);
    }
    activeMega = trigger;
    mainNav.toggleAttribute('data-expanded', Boolean(trigger));
    if (trigger) {
      const panel = trigger.nextElementSibling;
      trigger.setAttribute('aria-expanded', 'true');
      panel.inert = false;
      panel.setAttribute('data-open', '');
      panel.toggleAttribute('data-instant', keyboard);
    }
  }

  mainNav.querySelectorAll('.nav-item, :scope > a').forEach(item => {
    item.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(megaCloseTimer);
      if (activeMega?.nextElementSibling.contains(document.activeElement)) return;
      setMega(item.querySelector('.nav-toggle'));
    });
  });

  mainNav.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse' || activeMega?.nextElementSibling.contains(document.activeElement)) return;
    megaCloseTimer = setTimeout(() => setMega(), 100);
  });

  mainNav.addEventListener('focusout', event => {
    if (!mainNav.contains(event.relatedTarget)) setMega(null, true);
  });

  mainNav.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' || !event.target.matches('.nav-toggle')) return;
    event.preventDefault();
    setMega(event.target, true);
    event.target.nextElementSibling.querySelector('a, button')?.focus();
  });

  document.querySelectorAll('[data-mobile-menu]').forEach(details => {
    const links = document.getElementById(details.dataset.mobileMenu).querySelector('.mega-links').cloneNode(true);
    links.classList.add('mobile-menu-content');
    details.append(links);
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (activeMega) {
      const trigger = activeMega;
      const restoreFocus = mainNav.contains(document.activeElement);
      setMega(null, true);
      if (restoreFocus) trigger.focus();
      return;
    }
    const active = flyouts.find(flyout => flyout.open);
    if (active) {
      active.open = false;
      active.querySelector('summary').focus();
    }
  });

  flyouts.forEach(flyout => flyout.addEventListener('toggle', () => {
    if (flyout.open) flyouts.filter(other => other !== flyout).forEach(other => { other.open = false; });
  }));

  const feedbackTimers = new WeakMap();
  function addProduct(code, trigger) {
    const picker = trigger.closest('.product-card')?.querySelector('[data-case][aria-pressed="true"]');
    changeQuantity(code, Number(picker?.dataset.case ?? 1));
    announcement.textContent = `${items.get(code).name} added to your quote list.`;
    const label = trigger.querySelector('.add-button-label') ?? trigger.querySelector('span');
    if (!label) return;
    const original = trigger.matches('[data-add-detail]') ? 'Add to quote' : 'Add';
    label.textContent = 'Added';
    trigger.setAttribute('data-added', '');
    clearTimeout(feedbackTimers.get(trigger));
    feedbackTimers.set(trigger, setTimeout(() => {
      label.textContent = original;
      trigger.removeAttribute('data-added');
    }, 1200));
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest('button, a, summary');
    flyouts.forEach(flyout => {
      if (!flyout.contains(event.target) || trigger?.matches('a')) flyout.open = false;
    });
    if (!mainNav.contains(event.target)) setMega();
    if (!trigger) return;
    if (trigger.matches('.nav-toggle')) {
      const keyboard = event.detail === 0;
      if (activeMega === trigger && (clickedMega === trigger || keyboard)) {
        setMega(null, keyboard);
      } else {
        setMega(trigger, keyboard);
        clickedMega = trigger;
      }
      return;
    }
    const megaTrigger = trigger.closest('.nav-item')?.querySelector('.nav-toggle');
    if (megaTrigger || mainNav.contains(trigger)) setMega();
    const returnFocus = megaTrigger ?? trigger.closest('.wholesale-picker')?.querySelector('summary') ?? trigger;
    const { open, product, add, market: selectedMarket, categorySearch, change, code, announcement: direction, case: caseQuantity } = trigger.dataset;
    if (direction) {
      activeAnnouncement = (activeAnnouncement + Number(direction) + announcements.length) % announcements.length;
      const [label, href] = announcements[activeAnnouncement];
      const message = document.querySelector('#announcement-message');
      message.textContent = label;
      message.setAttribute('href', href);
    }
    if (caseQuantity) {
      const picker = trigger.closest('[data-case-picker]');
      const summary = picker.querySelector('summary');
      const name = items.get(picker.closest('.product-card').querySelector('[data-add]').dataset.add).name;
      summary.querySelector('span').textContent = trigger.textContent;
      summary.setAttribute('aria-label', `Case quantity for ${name}, ${trigger.textContent}`);
      picker.querySelectorAll('[data-case]').forEach(button => button.setAttribute('aria-pressed', String(button === trigger)));
      picker.open = false;
      summary.focus();
    }
    if (open === 'search') openSearch(trigger);
    if (open === 'quote') {
      const picker = trigger.closest('.wholesale-picker');
      if (picker) picker.open = false;
      showDialog(quote, returnFocus);
    }
    if (open === 'menu') showDialog(mobile, trigger);
    if (categorySearch) openSearch(trigger, featuredRows.find(group => group.id === categorySearch));
    if (trigger.dataset.browse) {
      const { browse, field, browseTitle } = trigger.dataset;
      const codes = browse.split(' ');
      openSearch(returnFocus, {
        title: browseTitle ?? trigger.textContent.trim(),
        products: products.filter(item => field ? item[field].includes(browse) : codes.includes(item.code)),
      });
    }
    if (product) showProduct(product, trigger);
    if (add) addProduct(add, trigger);
    if (trigger.matches('[data-add-detail]')) addProduct(detailsCode, trigger);
    if (change) {
      changeQuantity(code, Number(change));
      quote.querySelector(`[data-code="${code}"][data-change="${change}"]:enabled`)?.focus();
      if (!quote.contains(document.activeElement)) quote.querySelector('[data-change]:enabled, #quote-email').focus();
    }
    if (selectedMarket) {
      market = selectedMarket;
      document.querySelector('#market-label').textContent = `${market} / EN`;
      document.querySelectorAll('[data-market]').forEach(button => button.setAttribute('aria-pressed', String(button === trigger)));
      trigger.closest('details').open = false;
      trigger.closest('details').querySelector('summary').focus();
      paintQuote();
    }
    if (trigger.matches('[data-close]')) trigger.closest('dialog').close();
    if (trigger.matches('#mobile-panel a')) mobile.close();
  });

  document.querySelector('#trade-updates').addEventListener('submit', event => {
    event.preventDefault();
    const replyAddress = new FormData(event.currentTarget).get('email');
    const message = encodeURIComponent(`Hello Meridian Alliance,\n\nPlease send me information about your wholesale range.\n\nEmail: ${replyAddress}`);
    document.querySelector('#trade-updates-status').textContent = 'Opening a draft in your email app.';
    location.href = `mailto:${email}?subject=Wholesale%20range%20updates&body=${message}`;
  });

  paintQuote();
})();
