// data/menu.js
// Mnyovu's Kitchen - DEMO menu data (sample data for a demo only, not a live system)
// Source: the kitchen's public weekly menu poster. Prices in Rands.

const BUSINESS = {
  name: "Mnyovu's Kitchen",
  slogan: "Thatha Lento!!!",
  tagline: "It's not just a meal, it's an experience",
  address: "35 Macintyre Street, Jeppestown",
  // DEMO hours - sample values, confirm the real ones with the owner
  hoursByDay: {
    mon: { open: "07:00", close: "19:00" },
    tue: { open: "07:00", close: "19:00" },
    wed: { open: "07:00", close: "19:00" },
    thu: { open: "07:00", close: "19:00" },
    fri: { open: "07:00", close: "19:00" },
    sat: { open: "08:00", close: "18:00" },
    sun: { open: "09:00", close: "16:00" },
  },
  hoursDisplay: ["Mon - Fri: 07:00 - 19:00", "Saturday: 08:00 - 18:00", "Sunday: 09:00 - 16:00"],
  deliveryHours: "Delivery available during opening hours (last delivery orders 30 minutes before closing)",
  // No delivery distance limit: distance only affects the delivery fee (see the cart rules)
  // DEMO contact details - replace with the kitchen's real ones later
  phone: "073 799 7397",
  phoneIntl: "+27737997397",
  complaintsEmail: "mlungisingubane23@gmail.com",
  social: { tiktok: "@mnyovu_uyatinyela" },
  // Approximate colours picked from the logo - adjust if needed
  colors: { green: "#1E6B3A", orange: "#F26A1B", cream: "#E6DAC4", black: "#111111" },
};

const DAYS = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

const ALL_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

// Website sections (shown as category tabs / headings)
const CATEGORIES = [
  { id: "beef", title: "Beef Plates" },
  { id: "chicken", title: "Chicken Plates" },
  { id: "wors-traditional", title: "Wors & Traditional" },
  { id: "beans", title: "Beans (Ubhontshisi)" },
];

// "options" = the customer picks ONE of these with their plate.
// "priceByDay" overrides the base price on specific days.
const DISHES = [
  // ---------- BEEF ----------
  { id: "beef-curry", name: "Beef Curry", category: "beef", options: ["Uphuthu", "Rice"], price: 60, days: ["mon"] },
  { id: "ujeqe-beef-curry", name: "Ujeqe & Beef Curry + Salad", category: "beef", options: [], price: 60, days: ["tue"] },
  { id: "samp-beef-stew", name: "Samp with Beef Stew", category: "beef", options: [], price: 60, days: ["wed"] },
  { id: "pap-beef-stew", name: "Pap with Beef Stew", category: "beef", options: [], price: 60, days: ["thu"] },
  { id: "phuthu-beef-stew", name: "Beef Stew", category: "beef", options: ["Phuthu", "Rice"], price: 60, days: ["fri"] },
  { id: "weekend-beef", name: "Beef Plate", category: "beef", options: ["Phuthu", "Pap", "Rice", "Ujeqe"], price: 60, days: ["sat", "sun"] },

  // ---------- CHICKEN ----------
  { id: "chicken-curry", name: "Chicken Curry", category: "chicken", options: ["Uphuthu", "Rice"], price: 60, days: ["mon"] },
  { id: "ujeqe-chicken-curry", name: "Ujeqe & Chicken Curry + Salad", category: "chicken", options: [], price: 60, days: ["wed"] },
  { id: "samp-chicken-stew", name: "Samp with Chicken Stew", category: "chicken", options: [], price: 60, days: ["wed"] },
  { id: "pap-chicken-stew", name: "Pap with Chicken Stew", category: "chicken", options: [], price: 60, days: ["thu"] },
  { id: "phuthu-chicken-stew", name: "Chicken Stew", category: "chicken", options: ["Phuthu", "Rice"], price: 60, days: ["fri"] },
  { id: "weekend-chicken", name: "Chicken Plate", category: "chicken", options: ["Phuthu", "Pap", "Rice", "Ujeqe"], price: 60, days: ["sat", "sun"] },

  // ---------- WORS & TRADITIONAL ----------
  { id: "wors-stew", name: "Wors Stew", category: "wors-traditional", options: ["Pap", "Uphuthu", "Rice"], price: 60, days: ALL_DAYS },
  { id: "mugodu", name: "Mugodu", category: "wors-traditional", options: ["Pap", "Uphuthu"], price: 60, days: ["mon"] },
  // NOTE: poster shows R60 on Tuesday and R50 on other days - CONFIRM with the owner
  { id: "isbindi", name: "Isbindi (Liver)", category: "wors-traditional", options: ["Pap", "Uphuthu"], price: 50, priceByDay: { tue: 60 }, days: ALL_DAYS },

  // ---------- BEANS ----------
  { id: "ubhontshisi", name: "Ubhontshisi (Beans)", category: "beans", options: ["Pap", "Uphuthu"], price: 40, days: ALL_DAYS },
];

const EXTRAS = [
  { id: "extra-spinach", name: "Spinach", price: 10 },
  { id: "extra-cabbage", name: "Cabbage", price: 10 },
  { id: "extra-bhontshisi", name: "Bhontshisi", price: 10 },
];

// Offered every day - the poster gives no price, so it is shown as "Ask in store"
const DAILY_OFFER = { name: "Uphuthu/Pap & Braai", note: "Available every day", price: null };

// Sample special for the demo (dates are set to today so it always shows).
// In the admin page the owner can add/edit specials with a start and end date.
const todayISO = new Date().toISOString().slice(0, 10);
const SPECIALS = [
  {
    id: "demo-special",
    title: "Special of the Day (demo)",
    description: "Any plate for R50 - sample promo for the demo only.",
    price: 50,
    start: todayISO,
    end: todayISO,
  },
];

// ---------- Helpers ----------
function getTodayKey() {
  return ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date().getDay()];
}

// Returns { open: true/false, label: "Open now - closes at 19:00" } for the open/closed badge
function isOpenNow(now = new Date()) {
  const h = BUSINESS.hoursByDay[getTodayKey()];
  if (!h) return { open: false, label: "Closed today" };
  const toMin = (t) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3), 10);
  const mins = now.getHours() * 60 + now.getMinutes();
  if (mins >= toMin(h.open) && mins < toMin(h.close)) {
    return { open: true, label: "Open now - closes at " + h.close };
  }
  return { open: false, label: mins < toMin(h.open) ? "Closed - opens at " + h.open : "Closed for today" };
}

function getDishesForDay(dayKey) {
  return DISHES.filter((d) => d.days.includes(dayKey));
}

function getPrice(dish, dayKey) {
  return dish.priceByDay && dish.priceByDay[dayKey] != null ? dish.priceByDay[dayKey] : dish.price;
}

function getActiveSpecials(dateISO = todayISO) {
  return SPECIALS.filter((s) => s.start <= dateISO && dateISO <= s.end);
}

function groupByCategory(dishes) {
  return CATEGORIES.map((c) => ({ ...c, items: dishes.filter((d) => d.category === c.id) })).filter(
    (c) => c.items.length > 0
  );
}
