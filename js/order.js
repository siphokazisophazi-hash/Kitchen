(function () {
  "use strict";

  let orderNumber = new URLSearchParams(window.location.search).get("orderNo");
  const stages = ["Received", "Preparing", "Ready", "On the way", "Delivered"];
  const details = document.getElementById("order-details");
  const notFound = document.getElementById("order-not-found");

  function findOrder() {
    return MK.read("orders", []).find(function (order) {
      return order.orderNo === orderNumber;
    });
  }

  function renderOrder() {
    const order = findOrder();
    details.hidden = !order;
    notFound.hidden = Boolean(order);
    if (orderNumber) document.getElementById("lookup-order-number").value = orderNumber;
    if (!order) return;

    document.getElementById("order-number").textContent = order.orderNo;
    document.getElementById("order-status-label").textContent = order.status;
    const tracker = document.getElementById("order-tracker");
    tracker.replaceChildren();
    const currentIndex = stages.indexOf(order.status);
    stages.forEach(function (stage, index) {
      const item = document.createElement("li");
      item.textContent = stage;
      if (index < currentIndex) item.className = "is-complete";
      if (index === currentIndex) {
        item.className = "is-current";
        item.setAttribute("aria-current", "step");
      }
      tracker.append(item);
    });

    const driverName = order.driverName || (order.driver && (order.driver.name || order.driver)) || "";
    const driverElement = document.getElementById("driver-name");
    driverElement.hidden = !driverName;
    driverElement.textContent = driverName ? "Your driver: " + driverName : "";

    const addressElement = document.getElementById("order-address");
    addressElement.replaceChildren();
    if (order.fulfilment === "pickup") {
      addressElement.append("Pickup at ");
      const kitchen = document.createElement("a");
      kitchen.href = "https://www.google.com/maps/search/?api=1&query=35+Macintyre+Street+Jeppestown+Johannesburg";
      kitchen.target = "_blank";
      kitchen.rel = "noopener";
      kitchen.textContent = "35 Macintyre Street, Jeppestown, Johannesburg";
      addressElement.append(kitchen);
    } else {
      const destinationLink = document.createElement("a");
      destinationLink.href = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(order.address);
      destinationLink.target = "_blank";
      destinationLink.rel = "noopener";
      destinationLink.textContent = order.address;
      addressElement.append("Delivery to ", destinationLink);
    }
    document.getElementById("delivery-code").textContent = order.deliveryCode;

    const items = document.getElementById("confirmed-items");
    items.replaceChildren();
    order.items.forEach(function (item) {
      const line = document.createElement("li");
      line.className = "order-summary-row";
      const description = [item.side, item.note].filter(Boolean).join(" - ");
      const label = document.createElement("span");
      label.textContent = (item.quantity || 1) + " x " + item.name + (description ? " (" + description + ")" : "");
      const price = document.createElement("strong");
      price.textContent = item.unitPrice == null
        ? "Price to be confirmed"
        : MK.formatMoney(Number(item.unitPrice) * Number(item.quantity || 1));
      line.append(label, price);
      items.append(line);
    });
    document.getElementById("confirmed-subtotal").textContent = MK.formatMoney(order.subtotal);
    document.getElementById("confirmed-delivery-fee").textContent = MK.formatMoney(order.deliveryFee);
    document.getElementById("confirmed-total").textContent = MK.formatMoney(order.total);
    document.getElementById("confirmed-payment-method").textContent = order.paymentMethod;
    document.getElementById("confirmed-payment-status").textContent = order.paymentStatus;
    const notes = document.getElementById("confirmed-notes");
    notes.textContent = order.notes || "";
    notes.hidden = !order.notes;
    document.getElementById("rate-order-action").hidden = order.status !== "Delivered";
    document.getElementById("rate-order-link").href = "./rate.html?orderNo=" + encodeURIComponent(order.orderNo);
  }

  document.getElementById("order-lookup-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const requestedOrder = document.getElementById("lookup-order-number").value.trim();
    const requestedPhone = document.getElementById("lookup-phone").value.replace(/\D/g, "");
    const match = MK.read("orders", []).find(function (order) {
      return order.orderNo === requestedOrder && String(order.phone || "").replace(/\D/g, "") === requestedPhone;
    });
    if (!match) {
      document.getElementById("lookup-message").textContent = "No matching order was found in this browser.";
      details.hidden = true;
      notFound.hidden = false;
      return;
    }
    orderNumber = match.orderNo;
    document.getElementById("lookup-message").textContent = "";
    window.history.replaceState(null, "", "./order.html?orderNo=" + encodeURIComponent(orderNumber));
    renderOrder();
  });

  renderOrder();
  window.addEventListener("mk:storage", function (event) {
    if (event.detail && event.detail.key === "mk_orders") renderOrder();
  });
}());
