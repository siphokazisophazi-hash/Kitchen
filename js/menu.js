(function () {
  "use strict";

  const tabs = document.getElementById("day-tabs");
  const sections = document.getElementById("menu-sections");
  const specials = document.getElementById("menu-specials");
  let selectedDay = getTodayKey();

  function makeBrushStroke() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.setAttribute("viewBox", "0 0 320 60");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.classList.add("brush-mark");
    path.setAttribute("d", "M8 13 42 8 93 11 151 7 204 11 310 8 303 21 318 31 301 48 244 44 187 49 126 45 14 51 20 37 3 28Z");
    svg.append(path);
    return svg;
  }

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

  function renderSpecials() {
    specials.replaceChildren();
    const active = MK.getActiveSpecials();
    if (!active.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No specials are active today.";
      specials.append(empty);
      return;
    }
    active.forEach(function (special) {
      const card = document.createElement("article");
      card.className = "content-card";
      const title = document.createElement("h3");
      title.textContent = special.title;
      const detail = document.createElement("p");
      detail.textContent = special.description;
      const price = document.createElement("p");
      price.className = "price";
      price.textContent = MK.formatMoney(special.price);
      card.append(title, detail, price);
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
      specials.append(card);
    });
  }

  function renderDish(dish, dayKey) {
    const card = document.createElement("article");
    card.className = "content-card";
    const title = document.createElement("h3");
    title.textContent = dish.name;
    const price = document.createElement("p");
    price.className = "price";
    const unitPrice = MK.getDishPrice(dish, dayKey);
    price.textContent = MK.formatMoney(unitPrice);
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
        unitPrice: unitPrice
      });
      MK.showToast(dish.name + " added to your cart.");
    }, !dish.available));
    return card;
  }

  function renderMenu() {
    tabs.replaceChildren();
    DAYS.forEach(function (day) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "day-tab";
      const label = document.createElement("span");
      label.textContent = day.label;
      button.append(makeBrushStroke(), label);
      button.setAttribute("aria-pressed", String(day.key === selectedDay));
      button.addEventListener("click", function () {
        selectedDay = day.key;
        renderMenu();
      });
      tabs.append(button);
    });
    const day = DAYS.find(function (item) { return item.key === selectedDay; });
    document.getElementById("menu-day-label").textContent = day.label + " menu";
    sections.replaceChildren();
    const dishes = MK.getDishes(selectedDay);
    const groups = groupByCategory(dishes);
    if (!groups.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No dishes are listed for this day.";
      sections.append(empty);
      return;
    }
    groups.forEach(function (group) {
      const section = document.createElement("section");
      section.className = "section-block category-section";
      const heading = document.createElement("h2");
      heading.className = "brush-heading";
      const title = document.createElement("span");
      title.textContent = group.title;
      heading.append(makeBrushStroke(), title);
      const cards = document.createElement("div");
      cards.className = "card-grid";
      group.items.forEach(function (dish) {
        cards.append(renderDish(dish, selectedDay));
      });
      section.append(heading, cards);
      sections.append(section);
    });
  }

  function setOfferContactLinks() {
    const phone = document.querySelector("[data-kitchen-phone]");
    const whatsapp = document.querySelector("[data-kitchen-whatsapp]");
    const digits = BUSINESS.phoneIntl.replace(/\D/g, "");
    phone.href = "tel:" + BUSINESS.phoneIntl;
    whatsapp.href = "https://wa.me/" + digits + "?text=" + encodeURIComponent("Hi Mnyovu's Kitchen, what is the price for Uphuthu/Pap & Braai today?");
  }

  setOfferContactLinks();
  renderSpecials();
  renderMenu();
  window.addEventListener("mk:storage", function (event) {
    const key = event.detail && event.detail.key;
    if (key === "mk_menu_overrides") renderMenu();
    if (key === "mk_specials") renderSpecials();
  });
}());
