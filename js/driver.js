(function () {
  "use strict";

  const identityForm = document.getElementById("driver-identity-form");
  const driverNameInput = document.getElementById("driver-name");
  const message = document.getElementById("driver-message");
  const ordersContainer = document.getElementById("driver-orders");
  const emptyState = document.getElementById("driver-empty-state");
  const driverStorageKey = "mk_driver_name";
  let driverName = sessionStorage.getItem(driverStorageKey) || "";

  driverNameInput.value = driverName;

  function getDriverId(name) {
    return String(name || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
  }

  function getAssignedDriverId(order) {
    const driver = order.driver && typeof order.driver === "object" ? order.driver : {};
    return getDriverId(order.driverId || driver.id || order.driverName || driver.name ||
      (typeof order.driver === "string" ? order.driver : ""));
  }

  function showMessage(text, isError) {
    message.textContent = text;
    message.classList.toggle("error-message", Boolean(isError));
    message.hidden = !text;
  }

  function getActiveOrders() {
    const driverId = getDriverId(driverName);
    return MK.read("orders", []).filter(function (order) {
      if (order.fulfilment !== "delivery") return false;
      if (order.status !== "Ready" && order.status !== "On the way") return false;
      const assignedDriverId = getAssignedDriverId(order);
      if (order.status === "Ready") return !assignedDriverId || assignedDriverId === driverId;
      return assignedDriverId === driverId;
    });
  }

  function addText(parent, tagName, text, className) {
    const element = document.createElement(tagName);
    element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function appendOrderItems(card, order) {
    const list = document.createElement("ul");
    list.className = "driver-order-items";
    (order.items || []).forEach(function (item) {
      const description = [item.side, item.note].filter(Boolean).join(" - ");
      addText(list, "li", (item.quantity || 1) + " x " + item.name +
        (description ? " (" + description + ")" : ""));
    });
    card.append(list);
  }

  function renderOrder(order) {
    const card = document.createElement("article");
    card.className = "driver-order-card";
    addText(card, "h3", "Order " + order.orderNo);
    addText(card, "p", order.status, "open-badge");
    addText(card, "p", "Customer: " + (order.customerName || "Not provided"));
    if (order.phone) addText(card, "p", "Phone: " + order.phone);
    if (order.address) addText(card, "p", "Delivery to: " + order.address);
    appendOrderItems(card, order);

    if (order.status === "Ready") {
      const startButton = document.createElement("button");
      startButton.type = "button";
      startButton.textContent = "Start delivery";
      startButton.addEventListener("click", function () {
        startDelivery(order.orderNo);
      });
      card.append(startButton);
    } else {
      const codeForm = document.createElement("form");
      codeForm.className = "driver-code-form";
      const codeLabel = document.createElement("label");
      codeLabel.htmlFor = "delivery-code-" + order.orderNo;
      codeLabel.textContent = "Customer's four-digit delivery code";
      const codeInput = document.createElement("input");
      codeInput.id = codeLabel.htmlFor;
      codeInput.name = "deliveryCode";
      codeInput.type = "text";
      codeInput.inputMode = "numeric";
      codeInput.autocomplete = "one-time-code";
      codeInput.pattern = "[0-9]{4}";
      codeInput.maxLength = 4;
      codeInput.required = true;
      codeLabel.append(codeInput);
      codeForm.append(codeLabel);
      const confirmButton = document.createElement("button");
      confirmButton.type = "submit";
      confirmButton.textContent = "Confirm delivery";
      codeForm.append(confirmButton);
      codeForm.addEventListener("submit", function (event) {
        event.preventDefault();
        confirmDelivery(order.orderNo, codeInput.value.trim());
      });
      card.append(codeForm);
      appendReportForm(card, order);
    }

    return card;
  }

  function appendReportForm(card, order) {
    const details = document.createElement("details");
    details.className = "driver-report";
    addText(details, "summary", "Report a delivery problem");
    const form = document.createElement("form");
    form.className = "driver-report-form";
    const typeLabel = document.createElement("label");
    typeLabel.textContent = "Problem type";
    const typeInput = document.createElement("select");
    typeInput.name = "type";
    [
      ["customer_not_available", "Customer not available"],
      ["vehicle_issue", "Vehicle issue"],
      ["other", "Other"]
    ].forEach(function (optionData) {
      const option = document.createElement("option");
      option.value = optionData[0];
      option.textContent = optionData[1];
      typeInput.append(option);
    });
    typeLabel.append(typeInput);
    const messageLabel = document.createElement("label");
    messageLabel.textContent = "Details";
    const messageInput = document.createElement("textarea");
    messageInput.name = "message";
    messageInput.rows = 3;
    messageInput.maxLength = 500;
    messageInput.required = true;
    messageLabel.append(messageInput);
    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = "Save report";
    form.append(typeLabel, messageLabel, submitButton);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      try {
        MK.addDriverReport({
          orderNo: order.orderNo,
          driverId: getDriverId(driverName),
          driverName: driverName.trim(),
          type: typeInput.value,
          message: messageInput.value.trim(),
          statusBefore: order.status,
          statusAfter: order.status
        });
        showMessage("The delivery report was saved in this browser.");
        render();
      } catch (error) {
        showMessage("The report could not be fully saved: " + error.message, true);
      }
    });
    details.append(form);
    card.append(details);
  }

  function render() {
    ordersContainer.replaceChildren();
    if (!driverName) {
      emptyState.textContent = "Enter your name to see deliveries ready to claim or assigned to you.";
      return;
    }
    const orders = getActiveOrders();
    emptyState.textContent = orders.length
      ? ""
      : "No ready or active deliveries are assigned to you.";
    orders.forEach(function (order) {
      ordersContainer.append(renderOrder(order));
    });
  }

  function saveOrderChange(orders, order, action, details) {
    try {
      MK.write("orders", orders);
    } catch (error) {
      return { error: "Could not save the order update: " + error.message };
    }
    try {
      MK.logEvent({
        orderNo: order.orderNo,
        actorRole: "driver",
        actorName: driverName.trim(),
        action: action,
        details: details,
        statusBefore: details.statusBefore,
        statusAfter: details.statusAfter
      });
      return { warning: "" };
    } catch (error) {
      return { warning: " The order was updated, but its audit event could not be saved: " + error.message };
    }
  }

  function startDelivery(orderNo) {
    if (!driverName) {
      showMessage("Enter your name before starting a delivery.", true);
      return;
    }
    const orders = MK.read("orders", []);
    const order = orders.find(function (item) { return item.orderNo === orderNo; });
    if (!order || order.fulfilment !== "delivery" || order.status !== "Ready") {
      showMessage("This order is no longer ready to start.", true);
      render();
      return;
    }
    const assignedDriverId = getAssignedDriverId(order);
    if (assignedDriverId && assignedDriverId !== getDriverId(driverName)) {
      showMessage("This order is assigned to another driver.", true);
      render();
      return;
    }
    const statusBefore = order.status;
    const now = new Date().toISOString();
    order.driverId = getDriverId(driverName);
    order.driverName = driverName.trim();
    order.status = "On the way";
    order.timestamps = Object.assign({}, order.timestamps || {}, { pickedUp: now });
    order.statusHistory = (order.statusHistory || []).concat([{ status: order.status, timestamp: now }]);
    const result = saveOrderChange(orders, order, "delivery_started", {
      driverId: order.driverId,
      driverName: order.driverName,
      statusBefore: statusBefore,
      statusAfter: order.status
    });
    if (result.error) {
      showMessage(result.error, true);
      return;
    }
    showMessage("Delivery started for order " + orderNo + "." + result.warning, Boolean(result.warning));
    render();
  }

  function confirmDelivery(orderNo, code) {
    if (!/^\d{4}$/.test(code)) {
      showMessage("Enter the four-digit code provided by the customer.", true);
      return;
    }
    const orders = MK.read("orders", []);
    const order = orders.find(function (item) { return item.orderNo === orderNo; });
    if (!order || order.fulfilment !== "delivery" || order.status !== "On the way" ||
        getAssignedDriverId(order) !== getDriverId(driverName)) {
      showMessage("This delivery is no longer active for you.", true);
      render();
      return;
    }
    if (String(order.deliveryCode) !== code) {
      order.wrongCodeAttempts = Number(order.wrongCodeAttempts || 0) + 1;
      try {
        MK.write("orders", orders);
        MK.logEvent({
          orderNo: order.orderNo,
          actorRole: "driver",
          actorName: driverName.trim(),
          action: "delivery_code_failed",
          details: { driverId: getDriverId(driverName), attempts: order.wrongCodeAttempts },
          statusBefore: order.status,
          statusAfter: order.status
        });
      } catch (error) {
        showMessage("The code did not match, but the failed attempt could not be fully recorded: " + error.message, true);
        render();
        return;
      }
      showMessage("That code did not match. Check with the customer and try again. Failed attempts: " +
        order.wrongCodeAttempts + ".", true);
      render();
      return;
    }

    const statusBefore = order.status;
    const now = new Date().toISOString();
    order.status = "Delivered";
    order.deliveryCodeStatus = "verified";
    order.timestamps = Object.assign({}, order.timestamps || {}, { delivered: now });
    order.statusHistory = (order.statusHistory || []).concat([{ status: order.status, timestamp: now }]);
    const result = saveOrderChange(orders, order, "delivery_completed", {
      driverId: getDriverId(driverName),
      deliveryCodeStatus: "verified",
      statusBefore: statusBefore,
      statusAfter: order.status
    });
    if (result.error) {
      showMessage(result.error, true);
      return;
    }
    showMessage("Delivery confirmed for order " + orderNo + "." + result.warning, Boolean(result.warning));
    render();
  }

  identityForm.addEventListener("submit", function (event) {
    event.preventDefault();
    driverName = driverNameInput.value.trim();
    if (!driverName) {
      showMessage("Enter your name to continue.", true);
      return;
    }
    sessionStorage.setItem(driverStorageKey, driverName);
    showMessage("Deliveries are shown for " + driverName + ".");
    render();
  });

  window.addEventListener("mk:storage", function (event) {
    if (event.detail && event.detail.key === "mk_orders") render();
  });

  render();
}());
