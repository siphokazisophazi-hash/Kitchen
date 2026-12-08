(function () {
  "use strict";

  const specialContainer = document.getElementById("home-specials");
  const previewContainer = document.getElementById("home-menu-preview");
  const dayKey = getTodayKey();

  function makeAddControl(options, addItem, unavailable) {
    const actions = document.createElement("div");
    actions.className = "item-actions";
    let selector = null;
    if (options.length) {
      selector = document.createElement("select");
      selector.setAttribute("aria-label", "Choose your side");
      const prompt = document.createElement("option");
      prompt.value = "";
      prompt.textContent = "Choose your side";
      selector.append(prompt);
      options.forEach(function (option) {
        const choice = document.createElement("option");
        choice.value = option;
        choice.textContent = option;
        selector.append(choice);
      });
      actions.append(selector);
    }
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = unavailable ? "Sold out" : "Add to cart";
    button.disabled = unavailable || Boolean(selector);
    if (selector && !unavailable) {
      selector.addEventListener("change", function () {
        button.disabled = selector.value === "";
      });
    }
    button.addEventListener("click", function () {
      if (selector && !selector.value) return;
      addItem(selector ? selector.value : "");
    });
    actions.append(button);
    return actions;
  }

  function makeDishCard(dish) {
    const card = document.createElement("article");
    card.className = "content-card";
    const title = document.createElement("h3");
    title.textContent = dish.name;
    const price = document.createElement("p");
    price.className = "price";
    price.textContent = MK.formatMoney(MK.getDishPrice(dish, dayKey));
    card.append(title, price);
    if (!dish.available) {
      const soldOut = document.createElement("p");
      soldOut.className = "sold-out";
      soldOut.textContent = "Sold out today";
      card.append(soldOut);
    }
    card.append(makeAddControl(dish.options || [], function (side) {
      MK.addToCart({
        itemType: "dish",
        dishId: dish.id,
        name: dish.name,
        side: side,
        unitPrice: MK.getDishPrice(dish, dayKey)
      });
      MK.showToast(dish.name + " added to your cart.");
    }, !dish.available));
    return card;
  }

  function makeSpecialCard(special) {
    const card = document.createElement("article");
    card.className = "content-card";
    const title = document.createElement("h3");
    title.textContent = special.title;
    const description = document.createElement("p");
    description.textContent = special.description;
    const price = document.createElement("p");
    price.className = "price";
    price.textContent = MK.formatMoney(special.price);
    card.append(title, description, price);
    const dish = special.dishId ? DISHES.find(function (item) { return item.id === special.dishId; }) : null;
    const options = special.options || (dish && dish.options) || [];
    card.append(makeAddControl(options, function (side) {
      MK.addToCart({
        itemType: "special",
        specialId: special.id,
        dishId: special.dishId || null,
        name: special.title,
        side: side,
        unitPrice: Number(special.price)
      });
      MK.showToast(special.title + " added to your cart.");
    }, false));
    return card;
  }

  function renderHome() {
    const status = isOpenNow();
    const badge = document.getElementById("open-status");
    badge.textContent = status.label;
    badge.classList.toggle("is-closed", !status.open);

    document.getElementById("hours-summary").textContent = BUSINESS.hoursDisplay.join(" · ");
    document.getElementById("today-label").textContent = DAYS.find(function (day) { return day.key === dayKey; }).label;

    specialContainer.replaceChildren();
    const specials = MK.getActiveSpecials();
    if (specials.length) {
      specials.forEach(function (special) {
        specialContainer.append(makeSpecialCard(special));
      });
    } else {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No specials are active today.";
      specialContainer.append(empty);
    }

    previewContainer.replaceChildren();
    const dishes = MK.getDishes(dayKey).slice(0, 3);
    if (dishes.length) {
      dishes.forEach(function (dish) {
        previewContainer.append(makeDishCard(dish));
      });
    } else {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Today's menu will be updated soon.";
      previewContainer.append(empty);
    }
  }

  function setOfferContactLinks() {
    const phone = document.querySelector("[data-kitchen-phone]");
    const whatsapp = document.querySelector("[data-kitchen-whatsapp]");
    const digits = BUSINESS.phoneIntl.replace(/\D/g, "");
    phone.href = "tel:" + BUSINESS.phoneIntl;
    whatsapp.href = "https://wa.me/" + digits + "?text=" + encodeURIComponent("Hi Mnyovu's Kitchen, what is the price for Uphuthu/Pap & Braai today?");
  }

  setOfferContactLinks();
  renderHome();
  window.addEventListener("mk:storage", function (event) {
    const key = event.detail && event.detail.key;
    if (key === "mk_menu_overrides" || key === "mk_specials") renderHome();
  });
}());
