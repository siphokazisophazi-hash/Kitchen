(function () {
  "use strict";

  const phone = document.querySelector("[data-phone]");
  const whatsapp = document.querySelector("[data-whatsapp]");
  const email = document.querySelector("[data-email]");
  const tiktok = document.querySelector("[data-tiktok]");
  const digits = BUSINESS.phoneIntl.replace(/\D/g, "");
  const handle = BUSINESS.social.tiktok.replace(/^@/, "");

  phone.href = "tel:" + BUSINESS.phoneIntl;
  phone.textContent = BUSINESS.phone;
  whatsapp.href = "https://wa.me/" + digits;
  email.href = "mailto:" + BUSINESS.complaintsEmail;
  email.textContent = BUSINESS.complaintsEmail;
  tiktok.href = "https://www.tiktok.com/@" + handle;
  tiktok.textContent = BUSINESS.social.tiktok;

  const hours = document.getElementById("hours-list");
  BUSINESS.hoursDisplay.forEach(function (line) {
    const item = document.createElement("li");
    item.textContent = line;
    hours.append(item);
  });
  document.getElementById("delivery-hours").textContent = BUSINESS.deliveryHours;
}());
