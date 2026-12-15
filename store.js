const products = [
  { id: 'camp-mug', name: 'Camp mug', cents: 1800, image: 'mug.svg', description: 'An enamel-style mug for slow mornings outside.' },
  { id: 'trail-tote', name: 'Trail tote', cents: 2400, image: 'tote.svg', description: 'A canvas-style carryall for a morning at the market or a day at the park.' },
];
const maxQuantity = 99;
const storageKey = `trail-supply-demo:v1:${new URL('.', location.href).pathname}`;
const currencyCode = 'USD';
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode });
const money = (cents) => currency.format(cents / 100);
const get = (id) => document.getElementById(id);

function lines(items) {
  return products.flatMap((product) => {
    const quantity = items?.[product.id];
    return Number.isInteger(quantity) && quantity >= 1 && quantity <= maxQuantity
      ? [{ ...product, quantity, subtotal: product.cents * quantity }]
      : [];
  });
}

function read() {
  try {
    const state = JSON.parse(localStorage.getItem(storageKey));
    return {
      cart: state?.cart ?? {},
      receipt: state?.receipt ?? null,
    };
  } catch {
    return { cart: {}, receipt: null };
  }
}

function update(state) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    showCount(state.cart);
    return true;
  } catch {
    announce('Could not save your demo cart. Enable browser storage and try again.');
    return false;
  }
}

function announce(message) {
  const status = document.querySelector('[data-status]');
  if (status) status.textContent = message;
}

function showCount(cart) {
  const count = lines(cart).reduce((sum, item) => sum + item.quantity, 0);
  for (const badge of document.querySelectorAll('[data-cart-count]')) {
    badge.textContent = count;
  }
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function changeQuantity(id, delta) {
  const state = read();
  const cart = Object.fromEntries(lines(state.cart).map(({ id, quantity }) => [id, quantity]));
  const quantity = delta === 'remove' ? 0 : (cart[id] ?? 0) + delta;
  const name = products.find((product) => product.id === id).name;
  if (quantity > maxQuantity) {
    announce(`Limit: ${maxQuantity} per product.`);
    return false;
  }
  if (quantity > 0) cart[id] = quantity;
  else delete cart[id];
  if (!update({ ...state, cart })) return false;
  announce(quantity > 0 ? `${name}: ${quantity} in your cart.` : `${name} removed from your cart.`);
  return true;
}

function addProduct(product) {
  changeQuantity(product.id, 1);
}

function renderShop() {
  for (const product of products) {
    const card = el('article', undefined, 'product');
    const link = el('a', undefined, 'product-link');
    link.href = `${product.id}.html`;
    const image = el('img');
    image.src = product.image;
    image.alt = '';
    image.width = 480;
    image.height = 300;
    const content = el('div', undefined, 'product-body');
    const heading = el('div', undefined, 'product-heading');
    heading.append(el('h3', product.name), el('strong', money(product.cents)));
    const button = el('button', 'Add to cart');
    button.type = 'button';
    button.setAttribute('aria-label', `Add ${product.name.toLowerCase()} to cart`);
    button.addEventListener('click', () => addProduct(product));
    link.append(image, heading);
    content.append(el('p', product.description), button);
    card.append(link, content);
    get('products').append(card);
  }
}

function setupProduct() {
  const product = products.find(({ id }) => id === document.body.dataset.productId);
  if (!product) return;
  const price = get('detail-price');
  price.textContent = money(product.cents);
  price.hidden = false;
  const button = get('detail-add');
  button.addEventListener('click', () => addProduct(product));
  button.hidden = false;
}

function renderSummary(prefix, items) {
  const rows = items.map((item) => {
    const row = el('li');
    row.append(el('span', `${item.name} × ${item.quantity}`), el('strong', money(item.subtotal)));
    return row;
  });
  get(`${prefix}-items`).replaceChildren(...rows);
  get(`${prefix}-total`).textContent = money(items.reduce((sum, item) => sum + item.subtotal, 0));
}

function renderCart(cart) {
  const items = lines(cart);
  const panel = get('cart-panel');
  panel.hidden = false;
  get('cart-empty').hidden = items.length > 0;
  get('cart-filled').hidden = items.length === 0;
  renderSummary('cart', items);
  const rows = get('cart-items').children;
  items.forEach((item, index) => {
    const controls = el('div', undefined, 'quantity');
    for (const [delta, text, label] of [[-1, '−', 'Decrease quantity of'], [1, '+', 'Increase quantity of'], ['remove', 'Remove', 'Remove']]) {
      const button = el('button', text, 'secondary');
      button.type = 'button';
      button.id = `${item.id}-${delta}`;
      button.setAttribute('aria-label', `${label} ${item.name.toLowerCase()}`);
      button.addEventListener('click', () => {
        if (changeQuantity(item.id, delta)) {
          renderCart(read().cart);
          (get(button.id) ?? get('cart-items').querySelector('button') ?? panel).focus();
        }
      });
      controls.append(button);
    }
    rows[index].insertBefore(controls, rows[index].lastElementChild);
  });
}

function renderCheckout(cart) {
  const items = lines(cart);
  get('checkout-empty').hidden = items.length > 0;
  get('checkout-summary').hidden = items.length === 0;
  renderSummary('checkout', items);
  get('checkout-form').querySelector('button').disabled = items.length === 0;
}

function renderReceipt(receipt) {
  const items = lines(receipt);
  get('receipt').hidden = items.length === 0;
  get('receipt-empty').hidden = items.length > 0;
  renderSummary('receipt', items);
}

const page = document.body.dataset.page;
if (page === 'shop') renderShop();
if (page === 'product') setupProduct();
if (page === 'checkout') {
  get('checkout-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const state = read();
    const items = lines(state.cart);
    if (!items.length) {
      renderCheckout(state.cart);
      return;
    }
    const receipt = Object.fromEntries(items.map(({ id, quantity }) => [id, quantity]));
    if (!update({ cart: {}, receipt })) return;
    location.assign('complete.html');
  });
}

function refresh() {
  const { cart, receipt } = read();
  showCount(cart);
  if (page === 'cart') renderCart(cart);
  if (page === 'checkout') renderCheckout(cart);
  if (page === 'complete') renderReceipt(receipt);
}

refresh();
window.addEventListener('pageshow', (event) => { if (event.persisted) refresh(); });
window.addEventListener('storage', (event) => { if (event.key === storageKey || event.key === null) refresh(); });
