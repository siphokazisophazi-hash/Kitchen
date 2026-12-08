(function () {
  "use strict";

  const ORDER_STATUSES = ["Received", "Preparing", "Ready", "On the way", "Delivered"];
  const identityForm = document.getElementById("owner-identity-form");
  const ownerNameInput = document.getElementById("owner-name");
  const message = document.getElementById("owner-message");
  const ownerStorageKey = "mk_owner_name";
  let ownerName = sessionStorage.getItem(ownerStorageKey) || "";

  ownerNameInput.value = ownerName;

  function showMessage(text, isError) {
    message.textContent = text;
    message.classList.toggle("error-message", Boolean(isError));
    message.hidden = !text;
  }

  function requireOwner() {
    if (ownerName) return true;
    showMessage("Enter your name before making owner changes.", true);
    ownerNameInput.focus();
    return false;
  }

  function addText(parent, tagName, text, className) {
    const element = document.createElement(tagName);
    element.textContent = text == null ? "" : String(text);
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function addRecordCard(container, title) {
    const card = document.createElement("article");
    card.className = "owner-record-card";
    addText(card, "h3", title);
    container.append(card);
    return card;
  }

  function formatTimestamp(value) {
    const timestamp = Date.parse(value || "");
    return Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString() : "Time unavailable";
  }

  function newestFirst(records) {
    return records.slice().sort(function (left, right) {
      const leftTime = Date.parse(left.archivedAt || left.createdAt || left.timestamp || left.orderedAt || "") || 0;
      const rightTime = Date.parse(right.archivedAt || right.createdAt || right.timestamp || right.orderedAt || "") || 0;
      return rightTime - leftTime;
    });
  }

  function currentSpecials() {
    return MK.read("specials", SPECIALS);
  }

  function renderSummary() {
    const orders = MK.read("orders", []);
    const complaints = MK.read("complaints", []);
    const ratings = MK.getRecords("ratings", true);
    const reports = MK.getRecords("driver_reports", true);
    const totalFoodRating = ratings.reduce(function (total, rating) {
      return total + Number(rating.foodRating || 0);
    }, 0);
    const average = ratings.length ? (totalFoodRating / ratings.length).toFixed(1) + " / 5" : "—";
    document.getElementById("summary-orders").textContent = String(
      orders.filter(function (order) { return order.status !== "Delivered"; }).length
    );
    document.getElementById("summary-complaints").textContent = String(
      complaints.filter(function (complaint) { return complaint.status !== "Resolved"; }).length
    );
    document.getElementById("summary-rating").textContent = average;
    document.getElementById("summary-reports").textContent = String(reports.length);
  }

  function renderOrders() {
    const container = document.getElementById("owner-orders");
    const empty = document.getElementById("owner-orders-empty");
    const orders = newestFirst(MK.read("orders", []));
    container.replaceChildren();
    empty.textContent = orders.length ? "" : "No active orders are saved in this browser.";
    orders.forEach(function (order) {
      const card = addRecordCard(container, "Order " + order.orderNo);
      addText(card, "p", order.status, "open-badge");
      addText(card, "p", "Customer: " + (order.customerName || "Not provided"));
      if (order.phone) addText(card, "p", "Phone: " + order.phone);
      if (order.address) addText(card, "p", "Fulfilment: " + (order.fulfilment || "Not set") + " - " + order.address);
      addText(card, "p", "Placed: " + formatTimestamp(order.createdAt || order.orderedAt));
      addText(card, "p", "Payment: " + (order.paymentMethod || "Not set") + " (" + (order.paymentStatus || "unknown") + ")");

      const items = document.createElement("ul");
      items.className = "owner-order-items";
      (order.items || []).forEach(function (item) {
        addText(items, "li", (item.quantity || 1) + " x " + item.name);
      });
      card.append(items);

      const form = document.createElement("form");
      form.className = "owner-order-form";
      const label = document.createElement("label");
      label.textContent = "Order status";
      const select = document.createElement("select");
      select.name = "status";
      ORDER_STATUSES.forEach(function (status) {
        const option = document.createElement("option");
        option.value = status;
        option.textContent = status;
        option.selected = status === order.status;
        select.append(option);
      });
      label.append(select);
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.textContent = "Update status";
      form.append(label, submit);
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        updateOrderStatus(order.orderNo, select.value);
      });
      card.append(form);
    });
  }

  function updateOrderStatus(orderNo, status) {
    if (!requireOwner()) return;
    if (ORDER_STATUSES.indexOf(status) === -1) {
      showMessage("Choose a valid order status.", true);
      return;
    }
    const orders = MK.read("orders", []);
    const order = orders.find(function (item) { return item.orderNo === orderNo; });
    if (!order) {
      showMessage("That order no longer exists in this browser.", true);
      renderOrders();
      return;
    }
    if (order.status === status) {
      showMessage("No status change was needed for " + orderNo + ".");
      return;
    }
    const statusBefore = order.status;
    const now = new Date().toISOString();
    order.status = status;
    const timestampField = {
      Preparing: "accepted",
      Ready: "ready",
      "On the way": "pickedUp",
      Delivered: "delivered"
    }[status];
    if (timestampField) {
      order.timestamps = Object.assign({}, order.timestamps || {});
      order.timestamps[timestampField] = now;
    }
    order.statusHistory = (order.statusHistory || []).concat([{ status: status, timestamp: now }]);
    try {
      MK.write("orders", orders);
    } catch (error) {
      showMessage("Could not save the order status: " + error.message, true);
      return;
    }
    try {
      MK.logEvent({
        orderNo: orderNo,
        actorRole: "owner",
        actorName: ownerName,
        action: "order_status_changed",
        details: { assignedDriver: order.driverName || "" },
        statusBefore: statusBefore,
        statusAfter: status
      });
      showMessage("Order " + orderNo + " is now " + status + ".");
    } catch (error) {
      showMessage("The order status was saved, but its audit event could not be saved: " + error.message, true);
    }
    renderDashboard();
  }

  function renderComplaints() {
    const container = document.getElementById("owner-complaints");
    const complaints = newestFirst(MK.read("complaints", []));
    container.replaceChildren();
    if (!complaints.length) addText(container, "p", "No complaints have been saved.", "muted");
    complaints.forEach(function (complaint) {
      const card = addRecordCard(container, "Complaint for " + complaint.orderNo);
      addText(card, "p", "Status: " + complaint.status + " - " + formatTimestamp(complaint.createdAt));
      addText(card, "p", "Customer: " + (complaint.customerName || "Not provided"));
      if (complaint.driverName) addText(card, "p", "Driver: " + complaint.driverName);
      addText(card, "p", complaint.comment || "No comment provided.");

      const notes = document.createElement("ul");
      notes.className = "owner-complaint-notes";
      (complaint.ownerNotes || []).forEach(function (note) {
        addText(notes, "li", formatTimestamp(note.timestamp) + " - " + (note.author || "Owner") + ": " + note.text);
      });
      if (notes.childElementCount) card.append(notes);

      const statusForm = document.createElement("form");
      statusForm.className = "owner-order-form";
      const statusLabel = document.createElement("label");
      statusLabel.textContent = "Complaint status";
      const statusSelect = document.createElement("select");
      ["Open", "Investigating", "Resolved"].forEach(function (status) {
        const option = document.createElement("option");
        option.value = status;
        option.textContent = status;
        option.selected = complaint.status === status;
        statusSelect.append(option);
      });
      statusLabel.append(statusSelect);
      const statusButton = document.createElement("button");
      statusButton.type = "submit";
      statusButton.textContent = "Update status";
      statusForm.append(statusLabel, statusButton);
      statusForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!requireOwner()) return;
        try {
          MK.setComplaintStatus(complaint.id, statusSelect.value, ownerName);
          showMessage("Complaint status updated.");
          renderDashboard();
        } catch (error) {
          const current = MK.read("complaints", []).find(function (item) { return item.id === complaint.id; });
          showMessage(current && current.status === statusSelect.value
            ? "Complaint status was saved, but its audit event could not be saved: " + error.message
            : "Could not update the complaint: " + error.message, true);
        }
      });
      card.append(statusForm);

      const noteForm = document.createElement("form");
      noteForm.className = "owner-complaint-form";
      const noteLabel = document.createElement("label");
      noteLabel.textContent = "Owner note";
      const noteInput = document.createElement("textarea");
      noteInput.name = "note";
      noteInput.rows = 2;
      noteInput.maxLength = 500;
      noteInput.required = true;
      noteLabel.append(noteInput);
      const noteButton = document.createElement("button");
      noteButton.type = "submit";
      noteButton.textContent = "Add note";
      noteForm.append(noteLabel, noteButton);
      noteForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!requireOwner()) return;
        try {
          MK.addOwnerNote(complaint.id, noteInput.value, ownerName);
          showMessage("Owner note added.");
          renderDashboard();
        } catch (error) {
          const current = MK.read("complaints", []).find(function (item) { return item.id === complaint.id; });
          const noteSaved = current && (current.ownerNotes || []).some(function (note) {
            return note.author === ownerName && note.text === noteInput.value.trim();
          });
          showMessage(noteSaved
            ? "Owner note was saved, but its audit event could not be saved: " + error.message
            : "Could not add the owner note: " + error.message, true);
        }
      });
      card.append(noteForm);
    });
  }

  function renderRatings() {
    const container = document.getElementById("owner-ratings");
    const ratings = newestFirst(MK.getRecords("ratings", true));
    container.replaceChildren();
    if (!ratings.length) addText(container, "p", "No ratings have been saved.", "muted");
    ratings.forEach(function (rating) {
      const card = addRecordCard(container, "Rating for " + rating.orderNo);
      addText(card, "p", "Food: " + rating.foodRating + " / 5 - Driver: " + rating.driverRating + " / 5");
      addText(card, "p", "Customer: " + (rating.customerName || "Not provided") + " - " + formatTimestamp(rating.createdAt));
      if (rating.driverName) addText(card, "p", "Driver: " + rating.driverName);
      addText(card, "p", rating.comment || "No comment provided.");
      if (rating.complaint) addText(card, "p", "This rating was submitted with a complaint.", "muted");
    });
  }

  function renderDriverReports() {
    const container = document.getElementById("owner-reports");
    const reports = newestFirst(MK.getRecords("driver_reports", true));
    container.replaceChildren();
    if (!reports.length) addText(container, "p", "No driver reports have been saved.", "muted");
    reports.forEach(function (report) {
      const card = addRecordCard(container, "Report for " + report.orderNo);
      addText(card, "p", (report.type || "Problem") + " - " + formatTimestamp(report.createdAt));
      addText(card, "p", "Driver: " + (report.driverName || "Not provided"));
      addText(card, "p", report.message || "No details provided.");
    });
  }

  function renderEnquiries() {
    const container = document.getElementById("owner-enquiries");
    const enquiries = newestFirst(MK.getRecords("enquiries", true));
    container.replaceChildren();
    if (!enquiries.length) addText(container, "p", "No enquiries have been saved.", "muted");
    enquiries.forEach(function (enquiry) {
      const card = addRecordCard(container, enquiry.name || "Customer enquiry");
      addText(card, "p", formatTimestamp(enquiry.createdAt) + (enquiry.phone ? " - " + enquiry.phone : ""));
      addText(card, "p", enquiry.message || "No message provided.");
    });
  }

  function renderMenuSettings() {
    const container = document.getElementById("owner-menu");
    const overrides = MK.read("menu_overrides", {});
    container.replaceChildren();
    CATEGORIES.forEach(function (category) {
      const categoryDetails = document.createElement("details");
      categoryDetails.className = "owner-section";
      addText(categoryDetails, "summary", category.title);
      DISHES.filter(function (dish) { return dish.category === category.id; })
        .forEach(function (dish) {
          const card = addRecordCard(categoryDetails, dish.name);
          const override = overrides[dish.id] || {};
          const form = document.createElement("form");
          form.className = "owner-menu-form";
          const availableLabel = document.createElement("label");
          const availableInput = document.createElement("input");
          availableInput.type = "checkbox";
          availableInput.name = "available";
          availableInput.checked = override.available !== false;
          availableLabel.append(availableInput, document.createTextNode(" Available to customers"));
          form.append(availableLabel);

          const dayPrices = document.createElement("div");
          dayPrices.className = "day-price-list";
          const inputs = [];
          dish.days.forEach(function (dayKey) {
            const day = DAYS.find(function (item) { return item.key === dayKey; });
            if (!day) return;
            const label = document.createElement("label");
            label.textContent = day.label + " price (R)";
            const input = document.createElement("input");
            input.type = "number";
            input.min = "0";
            input.step = "0.01";
            input.required = true;
            input.value = String(MK.getDishPrice(dish, dayKey));
            inputs.push({ dayKey: dayKey, input: input, value: Number(input.value) });
            label.append(input);
            dayPrices.append(label);
          });
          form.append(dayPrices);
          const saveButton = document.createElement("button");
          saveButton.type = "submit";
          saveButton.textContent = "Save dish settings";
          form.append(saveButton);
          form.addEventListener("submit", function (event) {
            event.preventDefault();
            if (!requireOwner()) return;
            const change = {};
            if (availableInput.checked !== (override.available !== false)) {
              change.available = availableInput.checked;
            }
            const priceByDay = Object.assign({}, override.priceByDay || {});
            inputs.forEach(function (entry) {
              const value = Number(entry.input.value);
              if (!Number.isFinite(value) || value < 0) return;
              if (value !== entry.value) priceByDay[entry.dayKey] = value;
            });
            if (Object.keys(priceByDay).some(function (dayKey) {
              return inputs.some(function (entry) {
                return entry.dayKey === dayKey && Number(entry.input.value) !== entry.value;
              });
            })) {
              change.priceByDay = priceByDay;
            }
            if (!Object.keys(change).length) {
              showMessage("No changes were made to " + dish.name + ".");
              return;
            }
            try {
              MK.saveMenuOverride(dish.id, change, ownerName);
              showMessage("Menu settings saved for " + dish.name + ".");
              renderMenuSettings();
            } catch (error) {
              showMessage("Menu settings could not be fully saved: " + error.message, true);
            }
          });
          card.append(form);
        });
      container.append(categoryDetails);
    });
  }

  function clearSpecialForm() {
    document.getElementById("special-form").reset();
    document.getElementById("special-id").value = "";
    document.getElementById("special-form-title").textContent = "Add a special";
    document.getElementById("special-cancel-edit").hidden = true;
  }

  function editSpecial(special) {
    document.getElementById("special-id").value = special.id;
    document.getElementById("special-title").value = special.title;
    document.getElementById("special-description").value = special.description;
    document.getElementById("special-price").value = special.price;
    document.getElementById("special-start").value = special.start;
    document.getElementById("special-end").value = special.end;
    document.getElementById("special-form-title").textContent = "Edit special";
    document.getElementById("special-cancel-edit").hidden = false;
    document.getElementById("special-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderSpecials() {
    const container = document.getElementById("owner-specials");
    const specials = currentSpecials();
    container.replaceChildren();
    if (!specials.length) addText(container, "p", "No specials are saved.", "muted");
    specials.forEach(function (special) {
      const card = addRecordCard(container, special.title);
      addText(card, "p", special.description);
      addText(card, "p", "R" + Number(special.price).toFixed(2) + " - " + special.start + " to " + special.end);
      const actions = document.createElement("div");
      actions.className = "button-row";
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "secondary";
      editButton.textContent = "Edit";
      editButton.addEventListener("click", function () { editSpecial(special); });
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "secondary";
      removeButton.textContent = "Remove";
      removeButton.addEventListener("click", function () {
        if (!requireOwner()) return;
        if (!window.confirm("Remove the special \"" + special.title + "\"?")) return;
        try {
          MK.saveSpecials(currentSpecials().filter(function (item) { return item.id !== special.id; }), ownerName);
          clearSpecialForm();
          showMessage("Special removed.");
          renderSpecials();
        } catch (error) {
          showMessage("The special change could not be fully saved: " + error.message, true);
        }
      });
      actions.append(editButton, removeButton);
      card.append(actions);
    });
  }

  function renderArchive() {
    const container = document.getElementById("owner-archive");
    const collection = document.getElementById("archive-collection").value;
    const query = document.getElementById("archive-search").value.trim().toLocaleLowerCase();
    const allEntries = newestFirst(MK.read("archive", []));
    const entries = allEntries.filter(function (entry) {
      if (collection && entry.collection !== collection) return false;
      if (!query) return true;
      return JSON.stringify(entry).toLocaleLowerCase().indexOf(query) !== -1;
    });
    document.getElementById("archive-count").textContent = "Showing " + entries.length + " of " + allEntries.length + " archived records.";
    container.replaceChildren();
    if (!entries.length) addText(container, "p", "No archived records match this search.", "muted");
    entries.forEach(function (entry) {
      const card = addRecordCard(container, (entry.collection || "Record") + (entry.orderNo ? " - " + entry.orderNo : ""));
      addText(card, "p", "Archived " + formatTimestamp(entry.archivedAt) + " - record date " + formatTimestamp(entry.timestamp));
      const details = document.createElement("details");
      addText(details, "summary", "View archived record");
      const pre = addText(details, "pre", JSON.stringify(entry.record, null, 2));
      pre.className = "owner-json";
      card.append(details);
    });
  }

  function renderAudit() {
    const container = document.getElementById("owner-audit");
    const query = document.getElementById("audit-search").value.trim().toLocaleLowerCase();
    const events = newestFirst(MK.getRecords("order_events", true));
    const visible = events.filter(function (event) {
      return !query || JSON.stringify(event).toLocaleLowerCase().indexOf(query) !== -1;
    });
    document.getElementById("audit-count").textContent = "Showing " + visible.length + " of " + events.length + " audit events.";
    container.replaceChildren();
    if (!visible.length) addText(container, "p", "No audit events match this search.", "muted");
    visible.forEach(function (event) {
      const card = addRecordCard(container, event.action + (event.orderNo ? " - " + event.orderNo : ""));
      addText(card, "p", formatTimestamp(event.timestamp) + " - " + (event.actorRole || "unknown") +
        (event.actorName ? ": " + event.actorName : ""));
      if (event.statusBefore || event.statusAfter) {
        addText(card, "p", "Status: " + (event.statusBefore || "—") + " → " + (event.statusAfter || "—"));
      }
      const details = document.createElement("details");
      addText(details, "summary", "Event details");
      const pre = addText(details, "pre", JSON.stringify(event.details || {}, null, 2));
      pre.className = "owner-json";
      card.append(details);
    });
  }

  function renderRetention() {
    const input = document.getElementById("retention-days");
    try {
      input.value = String(MK.getRetentionDays());
    } catch (error) {
      showMessage("Could not read the retention setting: " + error.message, true);
      input.value = String(MK.RETENTION_DAYS);
    }
  }

  function renderDashboard() {
    renderSummary();
    renderOrders();
    renderComplaints();
    renderRatings();
    renderDriverReports();
    renderEnquiries();
    renderMenuSettings();
    renderSpecials();
    renderRetention();
    renderArchive();
    renderAudit();
  }

  function saveRetention(event) {
    event.preventDefault();
    if (!requireOwner()) return;
    try {
      const days = MK.setRetentionDays(document.getElementById("retention-days").value, ownerName);
      showMessage("Records will be retained for at least " + days + " days.");
      renderRetention();
    } catch (error) {
      const requestedDays = Number(document.getElementById("retention-days").value);
      let savedDays = null;
      try {
        savedDays = MK.getRetentionDays();
      } catch (readError) {
        savedDays = null;
      }
      showMessage(savedDays === requestedDays
        ? "Retention was saved, but its audit event could not be saved: " + error.message
        : "Could not save retention: " + error.message, true);
    }
  }

  function archiveNow() {
    if (!requireOwner()) return;
    try {
      const result = MK.archiveExpiredRecords();
      if (result.moved) {
        try {
          MK.logEvent({
            actorRole: "owner",
            actorName: ownerName,
            action: "records_archived",
            details: { moved: result.moved, retentionDays: result.retentionDays },
            statusBefore: null,
            statusAfter: null
          });
        } catch (error) {
          showMessage(result.moved + " records were archived, but the audit event could not be saved: " + error.message, true);
          renderDashboard();
          return;
        }
      }
      showMessage(result.moved
        ? result.moved + " expired records moved to the archive."
        : "There are no expired records to archive.");
      renderDashboard();
    } catch (error) {
      showMessage("Archive operation could not be completed: " + error.message, true);
    }
  }

  function createSampleOrder(orderNo, status, now, driverName) {
    return {
      orderNo: orderNo,
      customerName: "Demo Customer",
      phone: "073 555 0101",
      customer: { name: "Demo Customer", phone: "073 555 0101" },
      fulfilment: "delivery",
      suburb: "Jeppestown",
      streetAddress: "10 Example Road",
      address: "10 Example Road, Jeppestown, Johannesburg",
      destination: null,
      distanceKm: 2,
      deliveryFee: 15,
      items: [{ id: "sample-item", name: "Sample plate", quantity: 1, unitPrice: 60 }],
      subtotal: 60,
      total: 75,
      paymentMethod: "Cash on delivery / pay at pickup",
      paymentStatus: "Pay on delivery",
      status: status,
      driverId: driverName ? driverName.toLocaleLowerCase() : null,
      driverName: driverName || "",
      deliveryCode: "0417",
      deliveryCodeStatus: status === "Delivered" ? "verified" : "pending",
      wrongCodeAttempts: 0,
      notes: "",
      createdAt: now,
      orderedAt: now,
      timestamps: {
        ordered: now,
        accepted: status === "Delivered" ? now : null,
        pickedUp: status === "Delivered" ? now : null,
        delivered: status === "Delivered" ? now : null
      },
      statusHistory: [{ status: status, timestamp: now }],
      demo: true
    };
  }

  function seedSampleRecords() {
    if (!requireOwner()) return;
    const orders = MK.read("orders", []);
    if (orders.some(function (order) { return order.orderNo === "MK-SAMPLE-READY-01"; }) ||
        orders.some(function (order) { return order.orderNo === "MK-SAMPLE-DELIVERED-01"; })) {
      showMessage("Sample records already exist; no duplicates were added.");
      return;
    }
    const now = new Date().toISOString();
    try {
      const readyOrder = MK.appendRecord("orders", createSampleOrder("MK-SAMPLE-READY-01", "Ready", now, ""));
      const deliveredOrder = MK.appendRecord("orders", createSampleOrder("MK-SAMPLE-DELIVERED-01", "Delivered", now, "Demo Driver"));
      const rating = MK.appendRecord("ratings", {
        orderNo: deliveredOrder.orderNo,
        customerName: deliveredOrder.customerName,
        foodRating: 5,
        driverRating: 4,
        driverId: deliveredOrder.driverId,
        driverName: deliveredOrder.driverName,
        comment: "Sample feedback for the owner dashboard.",
        complaint: true,
        createdAt: now,
        demo: true
      });
      MK.appendRecord("complaints", {
        orderNo: deliveredOrder.orderNo,
        ratingId: rating.id,
        driverId: deliveredOrder.driverId,
        driverName: deliveredOrder.driverName,
        customerName: deliveredOrder.customerName,
        comment: "Sample complaint for review.",
        status: "Open",
        ownerNotes: [],
        createdAt: now,
        updatedAt: now,
        demo: true
      });
      MK.addDriverReport({
        orderNo: readyOrder.orderNo,
        driverId: "demo-driver",
        driverName: "Demo Driver",
        type: "customer_not_available",
        message: "Sample driver report.",
        statusBefore: "Ready",
        statusAfter: "Ready"
      });
      MK.appendRecord("enquiries", {
        name: "Sample Enquiry",
        phone: "073 555 0101",
        message: "Sample enquiry for dashboard review.",
        createdAt: now,
        demo: true
      });
      [readyOrder, deliveredOrder].forEach(function (order) {
        MK.logEvent({
          orderNo: order.orderNo,
          actorRole: "owner",
          actorName: ownerName,
          action: "sample_record_created",
          details: { status: order.status },
          statusBefore: null,
          statusAfter: order.status
        });
      });
      showMessage("Sample orders, feedback, complaint, enquiry and driver report were added.");
      renderDashboard();
    } catch (error) {
      showMessage("Sample data may be partially saved: " + error.message, true);
      renderDashboard();
    }
  }

  function downloadFile(filename, content, mimeType) {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportBackup() {
    const collections = {};
    MK.collections.forEach(function (name) {
      collections[name] = MK.read(name, []);
    });
    const backup = {
      format: "mnyovu-kitchen-demo",
      version: 1,
      exportedAt: new Date().toISOString(),
      collections: collections,
      settings: MK.read("settings", {}),
      menu_overrides: MK.read("menu_overrides", {}),
      specials: currentSpecials()
    };
    downloadFile("mnyovu-kitchen-demo-backup.json", JSON.stringify(backup, null, 2), "application/json");
    showMessage("JSON backup downloaded.");
  }

  function escapeCsv(value) {
    return "\"" + String(value == null ? "" : value).replace(/"/g, "\"\"") + "\"";
  }

  function exportCsv() {
    const rows = [["collection", "recordId", "timestamp", "orderNo", "record"]];
    MK.collections.forEach(function (name) {
      MK.read(name, []).forEach(function (record, index) {
        rows.push([
          name,
          record.id || record.orderNo || String(index + 1),
          record.timestamp || record.createdAt || record.orderedAt || "",
          record.orderNo || "",
          JSON.stringify(record)
        ]);
      });
    });
    const csv = rows.map(function (row) { return row.map(escapeCsv).join(","); }).join("\r\n");
    downloadFile("mnyovu-kitchen-demo-records.csv", csv, "text/csv;charset=utf-8");
    showMessage("Records CSV downloaded.");
  }

  function validateBackup(backup) {
    if (!backup || backup.format !== "mnyovu-kitchen-demo" || backup.version !== 1) {
      throw new TypeError("This is not a supported Mnyovu's Kitchen demo backup.");
    }
    if (!backup.collections || typeof backup.collections !== "object") {
      throw new TypeError("The backup has no records collection.");
    }
    MK.collections.forEach(function (name) {
      if (!Array.isArray(backup.collections[name])) {
        throw new TypeError("The backup is missing the " + name + " collection.");
      }
      if (backup.collections[name].some(function (record) {
        return !record || typeof record !== "object" || Array.isArray(record);
      })) {
        throw new TypeError("The " + name + " collection contains an invalid record.");
      }
    });
    if (!backup.settings || typeof backup.settings !== "object" || Array.isArray(backup.settings)) {
      throw new TypeError("The backup settings are invalid.");
    }
    if (!backup.menu_overrides || typeof backup.menu_overrides !== "object" ||
        Array.isArray(backup.menu_overrides)) {
      throw new TypeError("The backup menu settings are invalid.");
    }
    if (!Array.isArray(backup.specials)) {
      throw new TypeError("The backup specials are invalid.");
    }
    if (backup.settings.retentionDays != null &&
        (!Number.isInteger(Number(backup.settings.retentionDays)) ||
         Number(backup.settings.retentionDays) < MK.RETENTION_DAYS)) {
      throw new RangeError("The backup retention period cannot be below " + MK.RETENTION_DAYS + " days.");
    }
  }

  function mergeById(existing, incoming) {
    const known = new Set(existing.map(function (item) {
      return item.id || JSON.stringify(item);
    }));
    return existing.concat(incoming.filter(function (item) {
      const key = item.id || JSON.stringify(item);
      if (known.has(key)) return false;
      known.add(key);
      return true;
    }));
  }

  function importBackupText(text) {
    if (!requireOwner()) return;
    const backup = JSON.parse(text);
    validateBackup(backup);
    if (!window.confirm("Import this backup? Current orders, ratings, complaints and settings will be replaced; audit history and archive entries will be merged.")) {
      return;
    }
    const names = MK.collections.concat(["settings", "menu_overrides", "specials"]);
    const previous = {};
    names.forEach(function (name) { previous[name] = MK.read(name, null); });
    const next = Object.assign({}, backup.collections, {
      order_events: mergeById(MK.read("order_events", []), backup.collections.order_events),
      archive: mergeById(MK.read("archive", []), backup.collections.archive)
    });
    try {
      MK.collections.forEach(function (name) { MK.write(name, next[name]); });
      MK.write("settings", backup.settings);
      MK.write("menu_overrides", backup.menu_overrides);
      MK.write("specials", backup.specials);
      MK.logEvent({
        actorRole: "owner",
        actorName: ownerName,
        action: "backup_imported",
        details: { exportedAt: backup.exportedAt || null },
        statusBefore: null,
        statusAfter: null
      });
      showMessage("Backup imported. Existing audit events and archive entries were kept and merged.");
      renderDashboard();
    } catch (error) {
      const rollbackErrors = [];
      names.slice().reverse().forEach(function (name) {
        try {
          if (previous[name] === null) MK.remove(name);
          else MK.write(name, previous[name]);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError.message);
        }
      });
      const rollbackMessage = rollbackErrors.length
        ? " Rollback also reported: " + rollbackErrors.join("; ")
        : "";
      showMessage("Could not import the backup: " + error.message + rollbackMessage, true);
      renderDashboard();
    }
  }

  function resetDemoData() {
    if (!requireOwner()) return;
    if (!window.confirm("Reset this browser's demo orders, feedback, enquiries, reports, menu settings, specials, cart and archive? The audit history will be retained.")) {
      return;
    }
    const resetKeys = ["cart", "orders", "ratings", "complaints", "enquiries",
      "driver_reports", "archive", "settings", "menu_overrides", "specials"];
    try {
      const archivedAuditEvents = MK.read("archive", []).filter(function (entry) {
        return entry.collection === "order_events";
      });
      resetKeys.forEach(function (key) { MK.remove(key); });
      if (archivedAuditEvents.length) MK.write("archive", archivedAuditEvents);
      MK.logEvent({
        actorRole: "owner",
        actorName: ownerName,
        action: "demo_data_reset",
        details: { clearedCollections: resetKeys },
        statusBefore: null,
        statusAfter: null
      });
      showMessage("Demo data reset. Audit history was retained.");
      renderDashboard();
    } catch (error) {
      showMessage("Reset operation could not be fully completed: " + error.message, true);
      renderDashboard();
    }
  }

  function handleImport(event) {
    event.preventDefault();
    const file = document.getElementById("import-file").files[0];
    if (!file) {
      showMessage("Choose a JSON backup file first.", true);
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", function () {
      try {
        importBackupText(String(reader.result || ""));
      } catch (error) {
        showMessage("Could not read the backup: " + error.message, true);
      }
    });
    reader.addEventListener("error", function () {
      showMessage("The selected backup file could not be read.", true);
    });
    reader.readAsText(file);
  }

  function submitSpecial(event) {
    event.preventDefault();
    if (!requireOwner()) return;
    const specialId = document.getElementById("special-id").value;
    const title = document.getElementById("special-title").value.trim();
    const description = document.getElementById("special-description").value.trim();
    const price = Number(document.getElementById("special-price").value);
    const start = document.getElementById("special-start").value;
    const end = document.getElementById("special-end").value;
    if (!title || !description || !Number.isFinite(price) || price < 0 || !start || !end || start > end) {
      showMessage("Enter a title, description, valid price and date range for the special.", true);
      return;
    }
    const specials = currentSpecials();
    const special = {
      id: specialId || "special-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      title: title,
      description: description,
      price: price,
      start: start,
      end: end
    };
    const exists = specials.some(function (item) { return item.id === special.id; });
    const next = exists
      ? specials.map(function (item) { return item.id === special.id ? special : item; })
      : specials.concat([special]);
    try {
      MK.saveSpecials(next, ownerName);
      clearSpecialForm();
      showMessage(exists ? "Special updated." : "Special added.");
      renderSpecials();
    } catch (error) {
      showMessage("The special could not be fully saved: " + error.message, true);
    }
  }

  identityForm.addEventListener("submit", function (event) {
    event.preventDefault();
    ownerName = ownerNameInput.value.trim();
    if (!ownerName) {
      showMessage("Enter your name to continue.", true);
      return;
    }
    sessionStorage.setItem(ownerStorageKey, ownerName);
    showMessage("Owner changes will be recorded under " + ownerName + ".");
  });
  document.getElementById("retention-form").addEventListener("submit", saveRetention);
  document.getElementById("archive-now").addEventListener("click", archiveNow);
  document.getElementById("archive-collection").addEventListener("change", renderArchive);
  document.getElementById("archive-search").addEventListener("input", renderArchive);
  document.getElementById("audit-search").addEventListener("input", renderAudit);
  document.getElementById("special-form").addEventListener("submit", submitSpecial);
  document.getElementById("special-cancel-edit").addEventListener("click", clearSpecialForm);
  document.getElementById("seed-samples").addEventListener("click", seedSampleRecords);
  document.getElementById("export-json").addEventListener("click", exportBackup);
  document.getElementById("export-csv").addEventListener("click", exportCsv);
  document.getElementById("import-form").addEventListener("submit", handleImport);
  document.getElementById("reset-demo").addEventListener("click", resetDemoData);
  ["orders", "order_events", "ratings", "complaints", "enquiries", "driver_reports",
    "archive", "settings", "menu_overrides", "specials"].forEach(function (name) {
    window.addEventListener("mk:storage", function (event) {
      if (event.detail && event.detail.key === "mk_" + name) renderDashboard();
    });
  });

  try {
    const archived = MK.archiveExpiredRecords();
    if (archived.moved) {
      MK.logEvent({
        actorRole: "system",
        actorName: "System",
        action: "records_archived",
        details: { moved: archived.moved, retentionDays: archived.retentionDays },
        statusBefore: null,
        statusAfter: null
      });
    }
  } catch (error) {
    showMessage("Automatic archiving could not be fully completed: " + error.message, true);
  }
  renderDashboard();
}());
