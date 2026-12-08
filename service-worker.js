"use strict";

const CACHE_NAME = "mnyovu-kitchen-shell-v16";
const APP_SHELL = [
  "./",
  "./index.html",
  "./menu.html",
  "./contact.html",
  "./cart.html",
  "./order.html",
  "./rate.html",
  "./driver.html",
  "./owner.html",
  "./manifest.webmanifest",
  "./css/styles.css",
  "./data/menu.js",
  "./js/shared.js",
  "./js/records.js",
  "./js/home.js",
  "./js/menu.js",
  "./js/contact.js",
  "./js/cart.js",
  "./js/order.js",
  "./js/rate.js",
  "./js/driver.js",
  "./js/owner.js",
  "./favicon.ico",
  "./assets/icons/app-icon-192.png",
  "./assets/icons/app-icon-512.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-512-maskable.png",
  "./assets/icons/favicon-32.png",
  "./assets/icons/favicon-192.png",
  "./assets/icons/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (names) {
        return Promise.all(names.map(function (name) {
          if (name.indexOf("mnyovu-kitchen-shell-") === 0 && name !== CACHE_NAME) {
            return caches.delete(name);
          }
          return Promise.resolve(false);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (!response.ok) return response;
          return caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, response.clone());
            return response;
          });
        })
        .catch(function () {
          return caches.match(request, { ignoreSearch: true })
            .then(function (cached) { return cached || caches.match("./index.html"); });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request)
      .then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          if (!response.ok) return response;
          return caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, response.clone());
            return response;
          });
        });
      })
  );
});
