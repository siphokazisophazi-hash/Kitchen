(function () {
  "use strict";

  const RETENTION_DAYS = 10;
  const COLLECTIONS = ["orders", "order_events", "ratings", "complaints", "enquiries", "driver_reports", "archive"];
  const EVENT_ROLES = ["customer", "driver", "owner", "system"];
  const COMPLAINT_STATUSES = ["Open", "Investigating", "Resolved"];
  const TIMESTAMP_FIELDS = {
    orders: ["createdAt", "orderedAt", "timestamp"],
    order_events: ["timestamp"],
    ratings: ["createdAt", "submittedAt", "timestamp"],
    complaints: ["createdAt", "openedAt", "timestamp"],
    enquiries: ["createdAt", "timestamp"],
    driver_reports: ["createdAt", "timestamp"]
  };

  function createId(prefix) {
    const uuid = window.crypto && typeof window.crypto.randomUUID === "function"
      ? window.crypto.randomUUID()
      : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
    return prefix + "-" + uuid;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function assertSafeAuditDetails(value, location) {
    if (!value || typeof value !== "object") return;
    Object.keys(value).forEach(function (key) {
      if (/card(number|name|expiry|cvv|cvc|pan)/i.test(key)) {
        throw new Error("Card details cannot be added to audit events.");
      }
      assertSafeAuditDetails(value[key], location + "." + key);
    });
  }

  function readCollection(name) {
    if (COLLECTIONS.indexOf(name) === -1) throw new RangeError("Unknown record collection: " + name);
    const collection = MK.read(name, []);
    if (!Array.isArray(collection)) throw new TypeError("The " + name + " collection must be an array.");
    return collection;
  }

  function appendRecord(name, record) {
    if (name === "order_events" || name === "archive") {
      throw new Error("Use the audit or archive API for this collection.");
    }
    const collection = readCollection(name);
    const next = clone(record);
    if (!next.id) next.id = createId(name.slice(0, -1));
    collection.push(next);
    MK.write(name, collection);
    return next;
  }

  function logEvent(input) {
    if (!input || EVENT_ROLES.indexOf(input.actorRole) === -1) {
      throw new TypeError("A valid audit actor role is required.");
    }
    if (!input.action || typeof input.action !== "string") {
      throw new TypeError("An audit action is required.");
    }
    const details = input.details == null ? {} : input.details;
    assertSafeAuditDetails(details, "details");
    const event = {
      id: createId("event"),
      timestamp: new Date().toISOString(),
      orderNo: input.orderNo || null,
      actorRole: input.actorRole,
      actorName: input.actorName || (input.actorRole === "system" ? "System" : ""),
      action: input.action,
      details: clone(details),
      statusBefore: input.statusBefore == null ? null : input.statusBefore,
      statusAfter: input.statusAfter == null ? null : input.statusAfter
    };
    const events = readCollection("order_events");
    events.push(event);
    MK.write("order_events", events);
    return event;
  }

  function getRetentionDays() {
    const settings = MK.read("settings", {});
    if (settings.retentionDays == null) return RETENTION_DAYS;
    const days = Number(settings.retentionDays);
    if (!Number.isInteger(days) || days < RETENTION_DAYS) {
      throw new RangeError("Record retention cannot be set below " + RETENTION_DAYS + " days.");
    }
    return days;
  }

  function getRecordTimestamp(collectionName, record) {
    const fields = TIMESTAMP_FIELDS[collectionName] || [];
    for (let index = 0; index < fields.length; index += 1) {
      const value = record[fields[index]];
      if (!value) continue;
      const timestamp = Date.parse(value);
      if (Number.isFinite(timestamp)) return timestamp;
    }
    return null;
  }

  function getArchiveKey(entry) {
    return entry.collection + ":" + (entry.recordId || entry.orderNo || entry.timestamp);
  }

  function archiveExpiredRecords(now) {
    const currentTime = now instanceof Date ? now.getTime() : Date.now();
    const retentionDays = getRetentionDays();
    const cutoff = currentTime - retentionDays * 24 * 60 * 60 * 1000;
    const archive = readCollection("archive");
    const knownKeys = new Set(archive.map(getArchiveKey));
    const moves = [];
    const remaining = {};

    COLLECTIONS.filter(function (name) { return name !== "archive"; }).forEach(function (name) {
      const records = readCollection(name);
      remaining[name] = [];
      records.forEach(function (record, index) {
        const timestamp = getRecordTimestamp(name, record);
        if (timestamp === null || timestamp >= cutoff) {
          remaining[name].push(record);
          return;
        }
        const recordId = record.id || record.orderNo || null;
        const entry = {
          id: name + ":" + (recordId || timestamp + "-" + index),
          collection: name,
          recordId: recordId,
          orderNo: record.orderNo || null,
          timestamp: new Date(timestamp).toISOString(),
          archivedAt: new Date(currentTime).toISOString(),
          record: record
        };
        const key = getArchiveKey(entry);
        if (!knownKeys.has(key)) {
          moves.push(entry);
          knownKeys.add(key);
        }
      });
    });

    if (moves.length) MK.write("archive", archive.concat(moves));
    Object.keys(remaining).forEach(function (name) {
      const current = readCollection(name);
      if (current.length !== remaining[name].length) MK.write(name, remaining[name]);
    });
    return { moved: moves.length, retentionDays: retentionDays };
  }

  function getRecords(name, includeArchive) {
    const current = readCollection(name);
    if (!includeArchive || name === "archive") return current;
    const archive = readCollection("archive")
      .filter(function (entry) { return entry.collection === name; })
      .map(function (entry) { return entry.record; });
    return current.concat(archive);
  }

  function submitRating(order, values, actorName) {
    const foodRating = Number(values.foodRating);
    const driverRating = Number(values.driverRating);
    if (!Number.isInteger(foodRating) || foodRating < 1 || foodRating > 5 ||
        !Number.isInteger(driverRating) || driverRating < 1 || driverRating > 5) {
      throw new RangeError("Food and driver ratings must each be between 1 and 5.");
    }
    const createdAt = new Date().toISOString();
    const driver = order.driver && typeof order.driver === "object" ? order.driver : {};
    const driverId = order.driverId || driver.id || null;
    const driverName = order.driverName || driver.name || (typeof order.driver === "string" ? order.driver : "");
    const rating = appendRecord("ratings", {
      id: createId("rating"),
      orderNo: order.orderNo,
      customerName: order.customerName || (order.customer && order.customer.name) || "",
      foodRating: foodRating,
      driverRating: driverRating,
      driverId: driverId,
      driverName: driverName,
      comment: String(values.comment || "").trim(),
      complaint: Boolean(values.complaint),
      createdAt: createdAt,
      demo: true
    });

    logEvent({
      orderNo: order.orderNo,
      actorRole: "customer",
      actorName: actorName || rating.customerName,
      action: "rating_submitted",
      details: { foodRating: foodRating, driverRating: driverRating, comment: rating.comment },
      statusBefore: order.status,
      statusAfter: order.status
    });

    let complaint = null;
    if (rating.complaint) {
      complaint = appendRecord("complaints", {
        id: createId("complaint"),
        orderNo: order.orderNo,
        ratingId: rating.id,
        driverId: driverId,
        driverName: driverName,
        customerName: rating.customerName,
        comment: rating.comment,
        status: "Open",
        ownerNotes: [],
        createdAt: createdAt,
        updatedAt: createdAt,
        demo: true
      });
      logEvent({
        orderNo: order.orderNo,
        actorRole: "customer",
        actorName: actorName || rating.customerName,
        action: "complaint_opened",
        details: { complaintId: complaint.id, driverId: driverId, driverName: driverName },
        statusBefore: null,
        statusAfter: "Open"
      });
    }
    return { rating: rating, complaint: complaint };
  }

  function setComplaintStatus(complaintId, status, actorName) {
    if (COMPLAINT_STATUSES.indexOf(status) === -1) {
      throw new RangeError("Complaint status must be Open, Investigating or Resolved.");
    }
    const complaints = readCollection("complaints");
    const complaint = complaints.find(function (item) { return item.id === complaintId; });
    if (!complaint) throw new RangeError("Complaint not found: " + complaintId);
    const previous = complaint.status;
    complaint.status = status;
    complaint.updatedAt = new Date().toISOString();
    MK.write("complaints", complaints);
    logEvent({
      orderNo: complaint.orderNo,
      actorRole: "owner",
      actorName: actorName,
      action: "complaint_status_changed",
      details: { complaintId: complaintId },
      statusBefore: previous,
      statusAfter: status
    });
    return complaint;
  }

  function addOwnerNote(complaintId, note, actorName) {
    const text = String(note || "").trim();
    if (!text) throw new TypeError("An owner note cannot be empty.");
    const complaints = readCollection("complaints");
    const complaint = complaints.find(function (item) { return item.id === complaintId; });
    if (!complaint) throw new RangeError("Complaint not found: " + complaintId);
    const ownerNote = {
      id: createId("note"),
      author: actorName,
      timestamp: new Date().toISOString(),
      text: text
    };
    complaint.ownerNotes = complaint.ownerNotes || [];
    complaint.ownerNotes.push(ownerNote);
    complaint.updatedAt = ownerNote.timestamp;
    MK.write("complaints", complaints);
    logEvent({
      orderNo: complaint.orderNo,
      actorRole: "owner",
      actorName: actorName,
      action: "owner_note_added",
      details: { complaintId: complaintId, noteId: ownerNote.id, note: text },
      statusBefore: complaint.status,
      statusAfter: complaint.status
    });
    return ownerNote;
  }

  function addDriverReport(report) {
    if (!report || !report.orderNo) throw new TypeError("A driver report must include an order number.");
    const createdAt = new Date().toISOString();
    const record = appendRecord("driver_reports", Object.assign({}, report, {
      id: report.id || createId("driver-report"),
      createdAt: createdAt,
      demo: true
    }));
    const action = report.type === "customer_not_available" ? "customer_not_available" : "problem_reported";
    logEvent({
      orderNo: report.orderNo,
      actorRole: "driver",
      actorName: report.driverName,
      action: action,
      details: { reportId: record.id, type: report.type, message: report.message || "" },
      statusBefore: report.statusBefore || null,
      statusAfter: report.statusAfter || null
    });
    return record;
  }

  function saveMenuOverride(dishId, change, actorName) {
    if (typeof DISHES === "undefined" || !DISHES.some(function (dish) { return dish.id === dishId; })) {
      throw new RangeError("Unknown dish: " + dishId);
    }
    const allowed = ["available", "price", "priceByDay"];
    if (!change || Object.keys(change).some(function (key) { return allowed.indexOf(key) === -1; })) {
      throw new TypeError("A menu change may only set availability or prices.");
    }
    const overrides = MK.read("menu_overrides", {});
    const oldValue = clone(overrides[dishId] || {});
    const newValue = Object.assign({}, oldValue, clone(change));
    overrides[dishId] = newValue;
    MK.write("menu_overrides", overrides);
    logEvent({
      actorRole: "owner",
      actorName: actorName,
      action: "menu_changed",
      details: { dishId: dishId, oldValue: oldValue, newValue: newValue },
      statusBefore: null,
      statusAfter: null
    });
    return newValue;
  }

  function saveSpecials(specials, actorName) {
    if (!Array.isArray(specials)) throw new TypeError("Specials must be provided as an array.");
    const previous = MK.read("specials", typeof SPECIALS === "undefined" ? [] : SPECIALS);
    const oldById = new Map(previous.map(function (item) { return [item.id, item]; }));
    const newById = new Map(specials.map(function (item) { return [item.id, item]; }));
    MK.write("specials", specials);
    specials.forEach(function (special) {
      const oldValue = oldById.get(special.id) || null;
      if (JSON.stringify(oldValue) === JSON.stringify(special)) return;
      logEvent({
        actorRole: "owner",
        actorName: actorName,
        action: oldValue ? "special_updated" : "special_added",
        details: { specialId: special.id, oldValue: oldValue, newValue: special },
        statusBefore: null,
        statusAfter: null
      });
    });
    previous.forEach(function (special) {
      if (!newById.has(special.id)) {
        logEvent({
          actorRole: "owner",
          actorName: actorName,
          action: "special_removed",
          details: { specialId: special.id, oldValue: special, newValue: null },
          statusBefore: null,
          statusAfter: null
        });
      }
    });
    return specials;
  }

  function setRetentionDays(days, actorName) {
    const value = Number(days);
    if (!Number.isInteger(value) || value < RETENTION_DAYS) {
      throw new RangeError("Records must be kept for at least " + RETENTION_DAYS + " days.");
    }
    const settings = MK.read("settings", {});
    const previous = getRetentionDays();
    settings.retentionDays = value;
    MK.write("settings", settings);
    logEvent({
      actorRole: "owner",
      actorName: actorName,
      action: "retention_setting_changed",
      details: { oldValue: previous, newValue: value },
      statusBefore: null,
      statusAfter: null
    });
    return value;
  }

  COLLECTIONS.forEach(function (name) {
    if (MK.read(name, null) === null) MK.write(name, []);
  });

  Object.assign(MK, {
    RETENTION_DAYS: RETENTION_DAYS,
    collections: COLLECTIONS.slice(),
    appendRecord: appendRecord,
    logEvent: logEvent,
    getRetentionDays: getRetentionDays,
    archiveExpiredRecords: archiveExpiredRecords,
    getRecords: getRecords,
    submitRating: submitRating,
    setComplaintStatus: setComplaintStatus,
    addOwnerNote: addOwnerNote,
    addDriverReport: addDriverReport,
    saveMenuOverride: saveMenuOverride,
    saveSpecials: saveSpecials,
    setRetentionDays: setRetentionDays
  });
}());
