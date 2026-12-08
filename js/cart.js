(function () {
  "use strict";

  const COORDINATES = {
    Jeppestown: { x: 0.8, y: 0.2 },
    Maboneng: { x: 1.3, y: 1.3 },
    Doornfontein: { x: 1.5, y: 2.1 },
    "Johannesburg CBD": { x: 2.5, y: 2.8 },
    Troyeville: { x: 1.1, y: -0.5 },
    Bertrams: { x: 1.2, y: 0.8 },
    Kensington: { x: 3.4, y: -0.2 },
    Cyrildene: { x: 5, y: 2.3 },
    "Bez Valley": { x: 3.9, y: 1.1 },
    Berea: { x: 3.1, y: 2.7 },
    Malvern: { x: 4, y: -0.6 },
    Yeoville: { x: 3.3, y: 2.9 },
    Hillbrow: { x: 3.5, y: 3.8 },
    Fordsburg: { x: -4.2, y: 1.9 },
    Newtown: { x: -2, y: 2.1 },
    Bedfordview: { x: 9.5, y: -1 },
    Edenvale: { x: 14.2, y: 1.8 },
    Germiston: { x: 11.4, y: -5.7 },
    Sandton: { x: 14.5, y: 11 },
    Rosebank: { x: 7.2, y: 8 },
    Soweto: { x: -15, y: -12 },
    Alexandra: { x: 12.5, y: 7.5 }
  };
  const DIRECTION_VECTORS = {
    N: { x: 0, y: 1 },
    NE: { x: Math.SQRT1_2, y: Math.SQRT1_2 },
    E: { x: 1, y: 0 },
    SE: { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
    S: { x: 0, y: -1 },
    SW: { x: -Math.SQRT1_2, y: -Math.SQRT1_2 },
    W: { x: -1, y: 0 },
    NW: { x: -Math.SQRT1_2, y: Math.SQRT1_2 }
  };
  const WEEKDAYS = [
    { key: "mon", label: "Monday" },
    { key: "tue", label: "Tuesday" },
    { key: "wed", label: "Wednesday" },
    { key: "thu", label: "Thursday" },
    { key: "fri", label: "Friday" },
    { key: "sat", label: "Saturday" },
    { key: "sun", label: "Sunday" }
  ];

  const itemsList = document.getElementById("cart-items");
  const summaryList = document.getElementById("summary-items");
  const extrasList = document.getElementById("extras-list");
  const form = document.getElementById("checkout-form");
  const suburbSelect = document.getElementById("suburb");
  const streetInput = document.getElementById("street-address");
  const otherFields = document.getElementById("other-area-fields");
  const otherDistance = document.getElementById("other-distance");
  const otherDirection = document.getElementById("other-direction");
  const orderStatus = document.getElementById("kitchen-order-status");
  const placeOrderButton = document.getElementById("place-order-button");
  const fulfillmentInputs = Array.from(form.querySelectorAll('input[name="fulfilment"]'));
  const paymentInputs = Array.from(form.querySelectorAll('input[name="paymentMethod"]'));
  const orderNo = createOrderNumber();
  let deliveryFee = 0;
  let destination = null;
  let selectedDistance = 0;
  let paidAmount = null;
  let processingPayment = false;

  function createOrderNumber() {
    const date = new Date();
    const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("");
    const orders = MK.read("orders", []);
    let candidate;
    do {
      const suffix = Math.floor(Math.random() * 9000) + 1000;
      candidate = "MK-" + day + "-" + suffix;
    } while (orders.some(function (order) { return order.orderNo === candidate; }));
    return candidate;
  }

  function currentCart() {
    return MK.getCart();
  }

  function getSubtotal() {
    return MK.getCartTotals(currentCart()).total;
  }

  function getGrandTotal() {
    return getSubtotal() + deliveryFee;
  }

  function getFulfilment() {
    const selected = fulfillmentInputs.find(function (input) { return input.checked; });
    return selected ? selected.value : "delivery";
  }

  function getPaymentMethod() {
    const selected = paymentInputs.find(function (input) { return input.checked; });
    return selected ? selected.value : "cash";
  }

  function updateOrderSummary() {
    const cart = currentCart();
    itemsList.replaceChildren();
    summaryList.replaceChildren();
    document.getElementById("empty-cart-message").hidden = cart.length > 0;

    cart.forEach(function (item) {
      const description = [item.side, item.note].filter(Boolean).join(" - ");
      const priceText = item.unitPrice == null
        ? "Price to be confirmed"
        : MK.formatMoney(Number(item.unitPrice) * Number(item.quantity || 1));

      const line = document.createElement("li");
      line.className = "order-summary-row";
      const detail = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = (item.quantity || 1) + " x " + item.name;
      const note = document.createElement("div");
      note.className = "muted";
      note.textContent = description;
      const price = document.createElement("strong");
      price.textContent = priceText;
      detail.append(name);
      if (description) detail.append(note);

      const controls = document.createElement("div");
      controls.className = "quantity-controls";
      const minus = document.createElement("button");
      minus.type = "button";
      minus.className = "secondary";
      minus.textContent = "-";
      minus.setAttribute("aria-label", "Remove one " + item.name);
      minus.addEventListener("click", function () {
        changeQuantity(item.id, -1);
      });
      const quantity = document.createElement("span");
      quantity.textContent = String(item.quantity || 1);
      const plus = document.createElement("button");
      plus.type = "button";
      plus.textContent = "+";
      plus.setAttribute("aria-label", "Add one " + item.name);
      plus.addEventListener("click", function () {
        changeQuantity(item.id, 1);
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-item";
      remove.textContent = "Remove";
      remove.addEventListener("click", function () {
        replaceCart(currentCart().filter(function (entry) { return entry.id !== item.id; }));
      });
      controls.append(minus, quantity, plus, remove);
      detail.append(controls);
      line.append(detail, price);
      itemsList.append(line);

      const summaryRow = document.createElement("li");
      summaryRow.className = "order-summary-row";
      const summaryName = document.createElement("span");
      summaryName.textContent = (item.quantity || 1) + " x " + item.name + (description ? " (" + description + ")" : "");
      const summaryPrice = document.createElement("strong");
      summaryPrice.textContent = priceText;
      summaryRow.append(summaryName, summaryPrice);
      summaryList.append(summaryRow);
    });

    const currentTotal = getGrandTotal();
    if (paidAmount !== null && Math.abs(paidAmount - currentTotal) >= 0.005) {
      paidAmount = null;
      setPaymentMessage("The order total changed. Process the demo payment again.", false);
    }
    document.getElementById("subtotal").textContent = MK.formatMoney(getSubtotal());
    document.getElementById("delivery-fee").textContent = MK.formatMoney(deliveryFee);
    document.getElementById("grand-total").textContent = MK.formatMoney(getGrandTotal());
    document.getElementById("price-confirmation-note").hidden = !cart.some(function (item) { return item.unitPrice == null; });
    document.getElementById("pay-demo-button").textContent = "Pay " + MK.formatMoney(getGrandTotal());
    updatePlaceOrderButton();
  }

  function changeQuantity(itemId, delta) {
    const cart = currentCart();
    const item = cart.find(function (entry) { return entry.id === itemId; });
    if (!item) return;
    const next = Number(item.quantity || 1) + delta;
    if (next < 1) {
      replaceCart(cart.filter(function (entry) { return entry.id !== itemId; }));
      return;
    }
    item.quantity = next;
    replaceCart(cart);
  }

  function replaceCart(cart) {
    MK.write("cart", cart);
    updateOrderSummary();
  }

  function renderExtras() {
    extrasList.replaceChildren();
    EXTRAS.forEach(function (extra) {
      const card = document.createElement("article");
      card.className = "content-card";
      const name = document.createElement("h3");
      name.textContent = extra.name;
      const price = document.createElement("p");
      price.className = "price";
      price.textContent = MK.formatMoney(extra.price);
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Add extra";
      button.addEventListener("click", function () {
        MK.addToCart({
          itemType: "extra",
          extraId: extra.id,
          name: extra.name,
          side: "",
          unitPrice: Number(extra.price)
        });
        MK.showToast(extra.name + " added to your order.");
      });
      card.append(name, price, button);
      extrasList.append(card);
    });
  }

  function parseTime(value) {
    const parts = value.split(":").map(Number);
    return parts[0] * 60 + parts[1];
  }

  function formatTime(totalMinutes) {
    const hours = Math.floor(totalMinutes / 60) % 24;
    const minutes = totalMinutes % 60;
    return String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0");
  }

  function nextOpeningMessage(date) {
    const keys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    for (let offset = 1; offset <= 7; offset += 1) {
      const index = (date.getDay() + offset) % 7;
      const hours = BUSINESS.hoursByDay[keys[index]];
      if (hours) {
        const label = WEEKDAYS.find(function (day) { return day.key === keys[index]; }).label;
        return "It opens " + (offset === 1 ? "tomorrow" : "on " + label) + " at " + hours.open + ".";
      }
    }
    return "Please check the opening hours before ordering.";
  }

  function getOrderableStatus(now) {
    const date = now || new Date();
    const keys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const hours = BUSINESS.hoursByDay[keys[date.getDay()]];
    const minutes = date.getHours() * 60 + date.getMinutes();
    if (!hours) {
      return { allowed: false, message: "The kitchen is closed today. " + nextOpeningMessage(date) };
    }
    const opening = parseTime(hours.open);
    const closing = parseTime(hours.close);
    if (minutes < opening) {
      return { allowed: false, message: "The kitchen is closed. It opens at " + hours.open + " today." };
    }
    if (minutes >= closing) {
      return { allowed: false, message: "The kitchen is closed for today. " + nextOpeningMessage(date) };
    }
    const lastOrder = closing - 30;
    if (minutes >= lastOrder) {
      return { allowed: false, message: "The kitchen is still open, but last orders closed at " + formatTime(lastOrder) + ". " + nextOpeningMessage(date) };
    }
    return { allowed: true, message: "The kitchen is open and accepting orders until " + formatTime(lastOrder) + "." };
  }

  function calculateFee(distance) {
    if (distance < 3) return 15;
    if (distance < 7) return 25;
    if (distance <= 15) return 40;
    return 60;
  }

  function setDestination(suburb) {
    if (suburb === "other") {
      const distance = Number(otherDistance.value);
      const direction = DIRECTION_VECTORS[otherDirection.value];
      if (!Number.isFinite(distance) || distance < 0 || !direction || !otherDistance.value) {
        destination = null;
        selectedDistance = 0;
        return;
      }
      destination = { x: direction.x * distance, y: direction.y * distance };
      selectedDistance = distance;
      return;
    }
    destination = COORDINATES[suburb] || null;
    selectedDistance = destination ? Math.hypot(destination.x, destination.y) : 0;
  }

  function updateFulfilment() {
    const delivery = getFulfilment() === "delivery";
    document.getElementById("delivery-fields").hidden = !delivery;
    document.getElementById("pickup-details").hidden = delivery;
    suburbSelect.required = delivery;
    streetInput.required = delivery;
    otherFields.hidden = !delivery || suburbSelect.value !== "other";
    otherDistance.required = delivery && suburbSelect.value === "other";
    otherDirection.required = delivery && suburbSelect.value === "other";

    if (!delivery) {
      destination = { x: 0, y: 0 };
      selectedDistance = 0;
      deliveryFee = 0;
      document.getElementById("delivery-notice").hidden = true;
      document.getElementById("delivery-estimate").textContent = "";
      updateOrderSummary();
      return;
    }

    setDestination(suburbSelect.value);
    deliveryFee = destination ? calculateFee(selectedDistance) : 0;
    const far = Boolean(destination && selectedDistance > 15);
    const notice = document.getElementById("delivery-notice");
    notice.hidden = !far;
    notice.textContent = far ? "This address is far from the kitchen. Delivery may take longer." : "";
    document.getElementById("delivery-estimate").textContent = far
      ? "Estimated delivery time: about " + Math.round(20 + 3 * selectedDistance) + " minutes."
      : destination ? "Approximate distance: " + selectedDistance.toFixed(1) + " km." : "Choose a suburb to see the delivery fee.";
    updateOrderSummary();
  }

  function getCardIsPaidForCurrentTotal() {
    return paidAmount !== null && Math.abs(paidAmount - getGrandTotal()) < 0.005;
  }

  function updatePlaceOrderButton() {
    const orderable = getOrderableStatus(new Date());
    orderStatus.textContent = orderable.message;
    placeOrderButton.disabled = !currentCart().length || !orderable.allowed || processingPayment ||
      (getPaymentMethod() === "card" && !getCardIsPaidForCurrentTotal());
  }

  function updatePaymentPanel() {
    const method = getPaymentMethod();
    document.getElementById("card-payment").hidden = method !== "card";
    document.getElementById("eft-payment").hidden = method !== "eft";
    document.getElementById("cash-payment").hidden = method !== "cash";
    document.getElementById("eft-reference").textContent = orderNo;
    document.getElementById("pay-demo-button").textContent = "Pay " + MK.formatMoney(getGrandTotal());
    updatePlaceOrderButton();
  }

  function setPaymentMessage(message, processing) {
    const feedback = document.getElementById("payment-feedback");
    feedback.replaceChildren();
    if (processing) {
      const line = document.createElement("span");
      line.className = "processing-line";
      const spinner = document.createElement("span");
      spinner.className = "spinner";
      spinner.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      text.textContent = message;
      line.append(spinner, text);
      feedback.append(line);
    } else {
      feedback.textContent = message;
    }
  }

  function processDemoCardPayment() {
    const name = document.getElementById("card-name").value.trim();
    const rawNumber = document.getElementById("card-number").value.trim();
    const number = rawNumber.replace(/[ -]/g, "");
    const expiry = document.getElementById("card-expiry").value.trim();
    const cvv = document.getElementById("card-cvv").value.trim();
    const expiryMatch = /^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry);
    const cardError = document.getElementById("card-error");
    cardError.hidden = true;
    if (!name || !/^[0-9 -]+$/.test(rawNumber) || !/^\d{13,19}$/.test(number) || !expiryMatch || !/^\d{3,4}$/.test(cvv)) {
      cardError.textContent = "Enter a name and demo card details in the displayed formats. Never use real card details.";
      cardError.hidden = false;
      return;
    }

    processingPayment = true;
    paidAmount = null;
    const button = document.getElementById("pay-demo-button");
    button.disabled = true;
    setPaymentMessage("Processing demo payment...", true);
    updatePlaceOrderButton();
    window.setTimeout(function () {
      document.getElementById("card-name").value = "";
      document.getElementById("card-number").value = "";
      document.getElementById("card-expiry").value = "";
      document.getElementById("card-cvv").value = "";
      paidAmount = getGrandTotal();
      processingPayment = false;
      button.disabled = false;
      setPaymentMessage("Payment successful (demo).", false);
      updatePlaceOrderButton();
    }, 2000);
  }

  function buildOrder() {
    const cart = JSON.parse(JSON.stringify(currentCart()));
    const fulfilment = getFulfilment();
    const selectedSuburb = suburbSelect.value;
    const isPickup = fulfilment === "pickup";
    const customerName = document.getElementById("customer-name").value.trim();
    const phone = document.getElementById("customer-phone").value.trim();
    const suburb = isPickup ? "Jeppestown" : selectedSuburb === "other" ? "Other area" : selectedSuburb;
    const address = isPickup
      ? BUSINESS.address + ", Johannesburg"
      : streetInput.value.trim() + ", " + suburb + ", Johannesburg";
    const payment = getPaymentMethod();
    const paymentMethod = payment === "card" ? "Card (demo)" : payment === "eft" ? "EFT (demo)" : "Cash on delivery / pay at pickup";
    const now = new Date().toISOString();
    const coords = isPickup ? { x: 0, y: 0 } : destination;
    const notes = cart.some(function (item) { return item.unitPrice == null; })
      ? "The kitchen will confirm the price for Uphuthu/Pap & Braai."
      : "";

    return {
      orderNo: orderNo,
      customerName: customerName,
      phone: phone,
      customer: { name: customerName, phone: phone },
      fulfilment: fulfilment,
      suburb: suburb,
      streetAddress: isPickup ? BUSINESS.address : streetInput.value.trim(),
      address: address,
      destination: coords,
      x: coords.x,
      y: coords.y,
      distanceKm: isPickup ? 0 : selectedDistance,
      deliveryFee: deliveryFee,
      items: cart,
      subtotal: getSubtotal(),
      total: getGrandTotal(),
      paymentMethod: paymentMethod,
      paymentStatus: payment === "card" ? "Paid demo" : "Pay on delivery",
      status: "Received",
      driver: null,
      driverName: "",
      deliveryCode: String(Math.floor(Math.random() * 10000)).padStart(4, "0"),
      deliveryCodeStatus: "pending",
      wrongCodeAttempts: 0,
      notes: notes,
      createdAt: now,
      orderedAt: now,
      timestamps: { ordered: now, accepted: null, pickedUp: null, delivered: null },
      statusHistory: [{ status: "Received", timestamp: now }],
      demo: true
    };
  }

  function placeOrder(event) {
    event.preventDefault();
    const orderable = getOrderableStatus(new Date());
    if (!orderable.allowed) {
      orderStatus.textContent = orderable.message;
      return;
    }
    if (!currentCart().length) {
      orderStatus.textContent = "Add at least one item before placing an order.";
      return;
    }
    if (getFulfilment() === "delivery" && !destination) {
      orderStatus.textContent = "Choose a suburb and provide the address details to continue.";
      suburbSelect.focus();
      return;
    }
    if (getPaymentMethod() === "card" && !getCardIsPaidForCurrentTotal()) {
      setPaymentMessage("Complete the demo card payment before placing your order.", false);
      document.getElementById("pay-demo-button").focus();
      updatePlaceOrderButton();
      return;
    }

    const order = buildOrder();
    const orders = MK.read("orders", []);
    orders.push(order);
    placeOrderButton.disabled = true;
    try {
      MK.write("orders", orders);
    } catch (error) {
      orderStatus.textContent = "Could not save the demo order: " + error.message;
      updatePlaceOrderButton();
      return;
    }
    try {
      MK.logEvent({
        orderNo: order.orderNo,
        actorRole: "customer",
        actorName: order.customerName,
        action: "order_placed",
        details: { fulfilment: order.fulfilment, total: order.total, deliveryFee: order.deliveryFee },
        statusBefore: null,
        statusAfter: order.status
      });
      MK.logEvent({
        orderNo: order.orderNo,
        actorRole: "customer",
        actorName: order.customerName,
        action: "payment_recorded",
        details: { paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus },
        statusBefore: order.status,
        statusAfter: order.status
      });
    } catch (error) {
      orderStatus.replaceChildren("Order " + order.orderNo + " was saved, but its audit events could not be completed: " + error.message + " ");
      const confirmationLink = document.createElement("a");
      confirmationLink.href = "./order.html?orderNo=" + encodeURIComponent(order.orderNo);
      confirmationLink.textContent = "View saved order";
      orderStatus.append(confirmationLink);
      placeOrderButton.disabled = true;
      return;
    }
    try {
      MK.write("cart", []);
    } catch (error) {
      orderStatus.replaceChildren("Order " + order.orderNo + " was saved, but the cart could not be cleared: " + error.message + " ");
      const confirmationLink = document.createElement("a");
      confirmationLink.href = "./order.html?orderNo=" + encodeURIComponent(order.orderNo);
      confirmationLink.textContent = "View saved order";
      orderStatus.append(confirmationLink);
      placeOrderButton.disabled = true;
      return;
    }
    window.location.href = "./order.html?orderNo=" + encodeURIComponent(order.orderNo);
  }

  fulfillmentInputs.forEach(function (input) {
    input.addEventListener("change", updateFulfilment);
  });
  suburbSelect.addEventListener("change", updateFulfilment);
  otherDistance.addEventListener("input", updateFulfilment);
  otherDirection.addEventListener("change", updateFulfilment);
  paymentInputs.forEach(function (input) {
    input.addEventListener("change", function () {
      paidAmount = null;
      setPaymentMessage("", false);
      updatePaymentPanel();
    });
  });
  document.getElementById("pay-demo-button").addEventListener("click", processDemoCardPayment);
  form.addEventListener("submit", placeOrder);
  window.addEventListener("mk:storage", function (event) {
    if (event.detail && event.detail.key === "mk_cart") {
      updateOrderSummary();
      updateFulfilment();
    }
  });

  renderExtras();
  updateFulfilment();
  updatePaymentPanel();
  updateOrderSummary();
  window.setInterval(updatePlaceOrderButton, 30000);
}());
