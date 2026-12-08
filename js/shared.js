(function () {
  "use strict";

  const PREFIX = "mk_";

  function getStorageKey(name) {
    if (!name || typeof name !== "string") {
      throw new TypeError("A storage key name is required.");
    }
    return PREFIX + name;
  }

  function read(name, fallback) {
    const value = localStorage.getItem(getStorageKey(name));
    return value === null ? fallback : JSON.parse(value);
  }

  function write(name, value) {
    const key = getStorageKey(name);
    const serialized = JSON.stringify(value);
    localStorage.setItem(key, serialized);
    window.dispatchEvent(new CustomEvent("mk:storage", {
      detail: { key: key, newValue: serialized }
    }));
  }

  function remove(name) {
    const key = getStorageKey(name);
    localStorage.removeItem(key);
    window.dispatchEvent(new CustomEvent("mk:storage", {
      detail: { key: key, newValue: null }
    }));
  }

  function getTodayISO() {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  }

  function getMenuOverrides() {
    return read("menu_overrides", {});
  }

  function getDishes(dayKey) {
    if (typeof DISHES === "undefined") return [];
    const overrides = getMenuOverrides();
    return DISHES.filter(function (dish) {
      return dish.days.indexOf(dayKey) !== -1;
    }).map(function (dish) {
      const override = overrides[dish.id] || {};
      return Object.assign({}, dish, {
        available: override.available !== false,
        price: override.price == null ? dish.price : override.price,
        priceByDay: Object.assign({}, dish.priceByDay || {}, override.priceByDay || {})
      });
    });
  }

  function getDishPrice(dish, dayKey) {
    const override = getMenuOverrides()[dish.id] || {};
    if (override.priceByDay && override.priceByDay[dayKey] != null) {
      return override.priceByDay[dayKey];
    }
    if (override.price != null) return override.price;
    return typeof getPrice === "function" ? getPrice(dish, dayKey) : dish.price;
  }

  function getActiveSpecialsForToday() {
    if (typeof SPECIALS === "undefined") return [];
    const specials = read("specials", SPECIALS);
    const today = getTodayISO();
    return specials.filter(function (special) {
      return special.start <= today && today <= special.end;
    });
  }

  function getCart() {
    return read("cart", []);
  }

  function addToCart(item) {
    const cart = getCart();
    cart.push(Object.assign({
      id: "cart-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
      quantity: 1
    }, item));
    write("cart", cart);
    return cart;
  }

  function formatMoney(amount) {
    return "R" + Number(amount).toFixed(2).replace(/\.00$/, "");
  }

  function getCartTotals(cart) {
    const items = cart || getCart();
    return items.reduce(function (totals, item) {
      totals.count += Number(item.quantity || 1);
      if (item.unitPrice != null) totals.total += Number(item.unitPrice) * Number(item.quantity || 1);
      return totals;
    }, { count: 0, total: 0 });
  }

  function updateCartIndicators() {
    const totals = getCartTotals();
    document.querySelectorAll("[data-cart-count]").forEach(function (element) {
      element.textContent = String(totals.count);
    });
    document.querySelectorAll("[data-cart-total]").forEach(function (element) {
      element.textContent = formatMoney(totals.total);
    });
  }

  function renderCartDialog(dialog) {
    const list = dialog.querySelector("[data-cart-items]");
    const empty = dialog.querySelector("[data-cart-empty]");
    const cart = getCart();
    list.replaceChildren();
    empty.hidden = cart.length > 0;
    cart.forEach(function (item) {
      const row = document.createElement("li");
      const name = document.createElement("span");
      const price = document.createElement("strong");
      const description = [item.side, item.note].filter(Boolean).join(" - ");
      name.textContent = (item.quantity > 1 ? item.quantity + " x " : "") + item.name + (description ? " (" + description + ")" : "");
      price.textContent = item.unitPrice == null ? "Price to be confirmed" : formatMoney(item.unitPrice * (item.quantity || 1));
      row.append(name, price);
      list.append(row);
    });
  }

  function showToast(message) {
    let toast = document.querySelector("[data-toast]");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      toast.dataset.toast = "";
      document.body.append(toast);
    }
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toast.hideTimer);
    toast.hideTimer = window.setTimeout(function () {
      toast.hidden = true;
    }, 3200);
  }

  function bindDailyOffer(dialog) {
    const closeButton = dialog.querySelector("[data-offer-close]");
    const addButton = dialog.querySelector("[data-offer-add]");
    const enquiryForm = dialog.querySelector("[data-enquiry-form]");
    closeButton.addEventListener("click", function () {
      dialog.close();
    });
    addButton.addEventListener("click", function () {
      addToCart({
        itemType: "daily-offer",
        name: DAILY_OFFER.name,
        side: "",
        unitPrice: null,
        note: "The kitchen will confirm the price."
      });
      dialog.close();
      showToast("Added to your order. The kitchen will confirm the price.");
    });
    enquiryForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const values = new FormData(enquiryForm);
      const enquiries = read("enquiries", []);
      enquiries.push({
        id: "enquiry-" + Date.now(),
        createdAt: new Date().toISOString(),
        name: String(values.get("name")).trim(),
        phone: String(values.get("phone")).trim(),
        message: String(values.get("message")).trim(),
        demo: true
      });
      write("enquiries", enquiries);
      enquiryForm.reset();
      dialog.close();
      showToast("Enquiry saved in this browser (demo).");
    });
  }

  function initSharedPage() {
    initLogoFallbacks(document);
    document.querySelectorAll("[data-image-fallback]").forEach(function (image) {
      const fallback = image.parentElement.querySelector(".photo-fallback");
      if (!fallback) return;
      function showFallback() {
        image.hidden = true;
        fallback.hidden = false;
      }
      image.addEventListener("error", showFallback, { once: true });
      if (image.complete && image.naturalWidth === 0) showFallback();
      if (image.complete && image.naturalWidth > 0) fallback.hidden = true;
    });
    document.querySelectorAll("[data-cart-dialog]").forEach(function (dialog) {
      const opener = document.querySelector("[data-open-cart]");
      if (opener) {
        opener.addEventListener("click", function () {
          renderCartDialog(dialog);
          dialog.showModal();
        });
      }
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });
    });
    document.querySelectorAll("[data-offer-dialog]").forEach(function (dialog) {
      document.querySelectorAll("[data-open-offer]").forEach(function (opener) {
        opener.addEventListener("click", function () {
          dialog.showModal();
        });
      });
      bindDailyOffer(dialog);
    });
    updateCartIndicators();
  }

  function initLogoFallbacks(root) {
    const scope = root || document;
    scope.querySelectorAll("[data-logo-fallback]").forEach(function (image) {
      const fallback = image.parentElement.querySelector(".wordmark");
      if (!fallback) return;

      function showFallback() {
        image.hidden = true;
        fallback.hidden = false;
      }

      image.addEventListener("error", showFallback, { once: true });
      if (image.complete && image.naturalWidth === 0) showFallback();
      if (image.complete && image.naturalWidth > 0) fallback.hidden = true;
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initSharedPage();
  });

  window.addEventListener("storage", function (event) {
    if (event.key && event.key.indexOf(PREFIX) === 0) {
      window.dispatchEvent(new CustomEvent("mk:storage", {
        detail: { key: event.key, newValue: event.newValue }
      }));
    }
  });
  window.addEventListener("mk:storage", updateCartIndicators);

  window.MK = Object.freeze({
    prefix: PREFIX,
    read: read,
    write: write,
    remove: remove,
    initLogoFallbacks: initLogoFallbacks,
    getTodayISO: getTodayISO,
    getDishes: getDishes,
    getDishPrice: getDishPrice,
    getActiveSpecials: getActiveSpecialsForToday,
    getCart: getCart,
    addToCart: addToCart,
    getCartTotals: getCartTotals,
    formatMoney: formatMoney,
    showToast: showToast
  });
}());
