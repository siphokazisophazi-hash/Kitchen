(function () {
  "use strict";

  const orderNo = new URLSearchParams(window.location.search).get("orderNo");
  const order = MK.read("orders", []).find(function (item) { return item.orderNo === orderNo; });
  const form = document.getElementById("rating-form");
  const message = document.getElementById("rating-message");
  const complete = document.getElementById("rating-complete");
  const backLink = document.getElementById("back-to-order");

  backLink.href = orderNo ? "./order.html?orderNo=" + encodeURIComponent(orderNo) : "./order.html";

  function showMessage(text) {
    message.textContent = text;
    message.hidden = !text;
  }

  if (!order) {
    showMessage("We couldn't find this order in this browser.");
  } else {
    document.getElementById("rating-order-summary").textContent = "Order " + order.orderNo + " for " + order.customerName + ".";
    if (order.status !== "Delivered") {
      showMessage("You can rate your order after it has been delivered.");
    } else if (MK.read("ratings", []).some(function (rating) { return rating.orderNo === order.orderNo; })) {
      showMessage("A rating has already been saved for this order.");
    } else {
      form.hidden = false;
      showMessage("");
    }
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const values = new FormData(form);
    const comment = String(values.get("comment") || "").trim();
    if (document.getElementById("is-complaint").checked && !comment) {
      showMessage("Please describe the issue in the comment box so the owner can investigate.");
      document.getElementById("rating-comment").focus();
      return;
    }
    try {
      const result = MK.submitRating(order, {
        foodRating: values.get("foodRating"),
        driverRating: values.get("driverRating"),
        comment: comment,
        complaint: document.getElementById("is-complaint").checked
      }, order.customerName);
      form.hidden = true;
      showMessage("");
      complete.textContent = result.complaint
        ? "Thank you. Your rating and complaint case have been saved for the owner."
        : "Thank you. Your rating has been saved.";
      complete.hidden = false;
    } catch (error) {
      showMessage(error.message);
    }
  });
}());
