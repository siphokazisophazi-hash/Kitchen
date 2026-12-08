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
    initLogoFallbacks(document);
  });

  window.addEventListener("storage", function (event) {
    if (event.key && event.key.indexOf(PREFIX) === 0) {
      window.dispatchEvent(new CustomEvent("mk:storage", {
        detail: { key: event.key, newValue: event.newValue }
      }));
    }
  });

  window.MK = Object.freeze({
    prefix: PREFIX,
    read: read,
    write: write,
    remove: remove,
    initLogoFallbacks: initLogoFallbacks
  });
}());
