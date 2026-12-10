// SpaceBook Frontend Client — communicates with Python Backend over HTTP,
// reading runtime configuration from SPACEBOOK_CONFIG (Twelve-Factor Factor III).
const CONFIG = window.SPACEBOOK_CONFIG || {
  APP_ENV: "development",
  API_BASE_URL: "http://127.0.0.1:5000/api",
  ENABLE_DEMO_FALLBACK: false,
};
const API_BASE = CONFIG.API_BASE_URL;
const DEMO_KEY = "spacebook_demo_store_v1";

const INITIAL_DEMO_STORE = {
  users: {
    "U-01": {
      user_id: "U-01",
      name: "Budi Santoso",
      email: "budi@student.telkomuniversity.ac.id",
      password: "password123",
      role: "student",
      department: "Informatics",
    },
    "U-02": {
      user_id: "U-02",
      name: "Admin Kampus",
      email: "admin@telkomuniversity.ac.id",
      password: "admin123",
      role: "admin",
      department: "IT Facilities",
    },
  },
  rooms: {
    "R-201": { room_id: "R-201", room_name: "Room A-201", building: "TULT Lt. 2", capacity: 6, is_available: true },
    "R-104": { room_id: "R-104", room_name: "Room B-104", building: "GKU Lt. 1", capacity: 10, is_available: false },
    "R-501": { room_id: "R-501", room_name: "Innovation Lab C", building: "TULT Lt. 5", capacity: 4, is_available: true },
  },
  equipment: {
    "E-01": { equipment_id: "E-01", item_name: "HDMI Projector", category: "Presentation", quantity_available: 3 },
    "E-02": { equipment_id: "E-02", item_name: "Portable Whiteboard", category: "Study Kit", quantity_available: 5 },
  },
  bookings: {
    "BK-101": {
      booking_id: "BK-101",
      user_id: "U-01",
      room_id: "R-104",
      equipment_id: "E-01",
      booking_date: "2026-12-10",
      time_slot: "13:00-15:00",
      status: "confirmed",
    },
  },
};

let currentUser = null;
let cachedDashboard = null;
let useDemoFallback = Boolean(CONFIG.ENABLE_DEMO_FALLBACK);

function updateModeBadge() {
  const badge = document.getElementById("api-mode-badge");
  if (badge) {
    badge.textContent = useDemoFallback
      ? `JSON Demo Store (${CONFIG.APP_ENV})`
      : `HTTP API (${CONFIG.APP_ENV})`;
  }
}

function getDemoStore() {
  const raw = localStorage.getItem(DEMO_KEY);
  if (raw) return JSON.parse(raw);
  const copy = JSON.parse(JSON.stringify(INITIAL_DEMO_STORE));
  localStorage.setItem(DEMO_KEY, JSON.stringify(copy));
  return copy;
}

function saveDemoStore(store) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(store));
}

function nextDemoId(collection, prefix) {
  let maxNum = 0;
  for (const key of Object.keys(collection)) {
    if (key.startsWith(`${prefix}-`)) {
      const n = parseInt(key.slice(prefix.length + 1), 10);
      if (!Number.isNaN(n)) maxNum = Math.max(maxNum, n);
    }
  }
  const width = prefix === "BK" ? 3 : 2;
  return `${prefix}-${String(maxNum + 1).padStart(width, "0")}`;
}

function demoApiRequest(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const store = getDemoStore();
  const [cleanPath, queryStr] = path.split("?");
  const params = new URLSearchParams(queryStr || "");

  if (cleanPath === "/auth/login" && method === "POST") {
    const email = (body.email || "").trim().toLowerCase();
    const user = Object.values(store.users).find(
      (u) => u.email.toLowerCase() === email && u.password === body.password
    );
    if (!user) throw new Error("Invalid email or password");
    const { password, ...safeUser } = user;
    return { message: "Login successful", user: safeUser };
  }

  if (cleanPath === "/auth/register" && method === "POST") {
    const email = (body.email || "").trim().toLowerCase();
    if (Object.values(store.users).some((u) => u.email.toLowerCase() === email)) {
      throw new Error("Email is already registered");
    }
    const user_id = nextDemoId(store.users, "U");
    const user = {
      user_id,
      name: body.name,
      email,
      password: body.password,
      role: "student",
      department: body.department || "Informatics",
    };
    store.users[user_id] = user;
    saveDemoStore(store);
    const { password, ...safeUser } = user;
    return { message: "Registration successful", user: safeUser };
  }

  if (cleanPath === "/dashboard" && method === "GET") {
    const uid = params.get("user_id");
    const bookings = Object.values(store.bookings)
      .filter((b) => !uid || b.user_id === uid)
      .map((b) => ({
        ...b,
        user_name: (store.users[b.user_id] || {}).name || b.user_id,
        room_name: (store.rooms[b.room_id] || {}).room_name || b.room_id,
        building: (store.rooms[b.room_id] || {}).building || "-",
        equipment_name: b.equipment_id ? (store.equipment[b.equipment_id] || {}).item_name || "None" : "None",
      }));
    return {
      summary: {
        available_rooms: Object.values(store.rooms).filter((r) => r.is_available).length,
        equipment_stock: Object.values(store.equipment).reduce((s, e) => s + Number(e.quantity_available), 0),
        active_bookings: bookings.filter((b) => b.status === "confirmed").length,
      },
      rooms: Object.values(store.rooms),
      equipment: Object.values(store.equipment),
      bookings,
    };
  }

  if (cleanPath === "/users" && method === "GET") {
    return Object.values(store.users).map(({ password, ...u }) => u);
  }

  if (cleanPath === "/rooms" && method === "POST") {
    const room_id = nextDemoId(store.rooms, "R");
    const room = { room_id, ...body, is_available: true };
    store.rooms[room_id] = room;
    saveDemoStore(store);
    return room;
  }

  if (cleanPath === "/equipment" && method === "POST") {
    const equipment_id = nextDemoId(store.equipment, "E");
    const eq = { equipment_id, ...body };
    store.equipment[equipment_id] = eq;
    saveDemoStore(store);
    return eq;
  }

  if (cleanPath === "/bookings" && method === "POST") {
    const room = store.rooms[body.room_id];
    if (!room || !room.is_available) throw new Error("Room is currently unavailable");
    if (body.equipment_id) {
      const eq = store.equipment[body.equipment_id];
      if (!eq || Number(eq.quantity_available) <= 0) throw new Error("Equipment out of stock");
      eq.quantity_available = Number(eq.quantity_available) - 1;
    }
    room.is_available = false;
    const booking_id = nextDemoId(store.bookings, "BK");
    const bk = { booking_id, ...body, status: "confirmed" };
    store.bookings[booking_id] = bk;
    saveDemoStore(store);
    return bk;
  }

  const bkMatch = cleanPath.match(/^\/bookings\/([^/]+)$/);
  if (bkMatch && method === "PUT") {
    const bk = store.bookings[bkMatch[1]];
    if (!bk) throw new Error("Booking not found");
    if (bk.status === "confirmed" && body.status === "cancelled") {
      if (store.rooms[bk.room_id]) store.rooms[bk.room_id].is_available = true;
      if (bk.equipment_id && store.equipment[bk.equipment_id]) {
        store.equipment[bk.equipment_id].quantity_available += 1;
      }
    }
    Object.assign(bk, body);
    saveDemoStore(store);
    return bk;
  }

  const delMatch = cleanPath.match(/^\/(users|rooms|equipment)\/([^/]+)$/);
  if (delMatch && method === "DELETE") {
    delete store[delMatch[1]][delMatch[2]];
    saveDemoStore(store);
    return { message: "Deleted" };
  }

  throw new Error(`Unsupported demo operation: ${method} ${cleanPath}`);
}

function showToast(message, isError = false) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.className = `toast ${isError ? "err" : "ok"}`;
  el.style.display = "block";
  setTimeout(() => { el.style.display = "none"; }, 4000);
}

async function apiRequest(path, options = {}) {
  updateModeBadge();
  if (useDemoFallback) {
    return demoApiRequest(path, options);
  }
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  } catch (err) {
    if (err instanceof TypeError) {
      useDemoFallback = true;
      updateModeBadge();
      return demoApiRequest(path, options);
    }
    throw err;
  }
}

function setLoggedInUser(user) {
  currentUser = user;
  document.getElementById("auth-view").style.display = user ? "none" : "grid";
  document.getElementById("dashboard-view").style.display = user ? "grid" : "none";
  document.getElementById("user-header").style.display = user ? "flex" : "none";

  if (user) {
    document.getElementById("current-user-label").textContent =
      `${user.name} (${user.user_id} | ${user.role})`;
    document.querySelectorAll(".admin-only").forEach((btn) => {
      btn.style.display = user.role === "admin" ? "block" : "none";
    });
    document.getElementById("book-date").value = new Date().toISOString().slice(0, 10);
    refreshAll();
  }
}

async function refreshAll() {
  if (!currentUser) return;
  const query = currentUser.role === "admin" ? "" : `?user_id=${currentUser.user_id}`;
  cachedDashboard = await apiRequest(`/dashboard${query}`);
  renderDashboard(cachedDashboard);

  if (currentUser.role === "admin") {
    const users = await apiRequest("/users");
    renderAdminTables(cachedDashboard, users);
  }
}

function renderDashboard(data) {
  document.getElementById("kpi-rooms").textContent = data.summary.available_rooms;
  document.getElementById("kpi-equip").textContent = data.summary.equipment_stock;
  document.getElementById("kpi-bookings").textContent = data.summary.active_bookings;

  renderRooms(data.rooms);

  const roomSelect = document.getElementById("book-room");
  roomSelect.innerHTML = data.rooms
    .filter((r) => r.is_available)
    .map((r) => `<option value="${r.room_id}">${r.room_name} (${r.building})</option>`)
    .join("") || '<option value="">No rooms available</option>';

  const eqSelect = document.getElementById("book-equip");
  eqSelect.innerHTML =
    '<option value="">None</option>' +
    data.equipment
      .filter((e) => e.quantity_available > 0)
      .map((e) => `<option value="${e.equipment_id}">${e.item_name} (${e.quantity_available} avail.)</option>`)
      .join("");

  const tbody = document.getElementById("bookings-tbody");
  tbody.innerHTML = data.bookings
    .map(
      (b) => `
      <tr>
        <td class="mono">${b.booking_id}</td>
        <td>${b.user_name}</td>
        <td>${b.room_name} (${b.building})</td>
        <td>${b.equipment_name}</td>
        <td class="mono">${b.booking_date} ${b.time_slot}</td>
        <td><span class="badge ${b.status === "confirmed" ? "ok" : "err"}">${b.status.toUpperCase()}</span></td>
        <td>
          ${
            b.status === "confirmed"
              ? `<button class="btn btn-danger btn-sm" onclick="cancelBooking('${b.booking_id}')">Cancel</button>`
              : "-"
          }
        </td>
      </tr>`
    )
    .join("");
}

function renderRooms(rooms) {
  const keyword = (document.getElementById("room-search").value || "").toLowerCase();
  const filtered = rooms.filter(
    (r) =>
      r.room_name.toLowerCase().includes(keyword) ||
      r.building.toLowerCase().includes(keyword)
  );
  document.getElementById("rooms-grid").innerHTML = filtered
    .map(
      (r) => `
      <div class="room-card">
        <div class="mono" style="font-size:11px;color:#2563eb;font-weight:700;">${r.room_id}</div>
        <strong>${r.room_name}</strong>
        <div class="muted" style="margin-bottom:4px;">${r.building} • Cap: ${r.capacity}</div>
        <span class="badge ${r.is_available ? "ok" : "err"}">${r.is_available ? "AVAILABLE" : "BOOKED"}</span>
      </div>`
    )
    .join("");
}

function renderAdminTables(data, users) {
  document.getElementById("admin-rooms-tbody").innerHTML = data.rooms
    .map(
      (r) => `
      <tr>
        <td class="mono">${r.room_id}</td>
        <td>${r.room_name}</td>
        <td>${r.building}</td>
        <td>${r.capacity}</td>
        <td>${r.is_available ? "Available" : "Booked"}</td>
        <td><button class="btn btn-danger btn-sm" onclick="deleteEntity('rooms','${r.room_id}')">Delete</button></td>
      </tr>`
    )
    .join("");

  document.getElementById("admin-equip-tbody").innerHTML = data.equipment
    .map(
      (e) => `
      <tr>
        <td class="mono">${e.equipment_id}</td>
        <td>${e.item_name}</td>
        <td>${e.category}</td>
        <td>${e.quantity_available}</td>
        <td><button class="btn btn-danger btn-sm" onclick="deleteEntity('equipment','${e.equipment_id}')">Delete</button></td>
      </tr>`
    )
    .join("");

  document.getElementById("admin-users-tbody").innerHTML = users
    .map(
      (u) => `
      <tr>
        <td class="mono">${u.user_id}</td>
        <td>${u.name}</td>
        <td>${u.email}</td>
        <td>${u.role}</td>
        <td>${u.department}</td>
        <td>
          ${
            u.user_id !== currentUser.user_id
              ? `<button class="btn btn-danger btn-sm" onclick="deleteEntity('users','${u.user_id}')">Delete</button>`
              : "(Current)"
          }
        </td>
      </tr>`
    )
    .join("");
}

async function cancelBooking(bookingId) {
  try {
    await apiRequest(`/bookings/${bookingId}`, {
      method: "PUT",
      body: JSON.stringify({ status: "cancelled" }),
    });
    showToast(`Booking ${bookingId} cancelled and room/equipment released.`);
    await refreshAll();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function deleteEntity(entity, id) {
  try {
    await apiRequest(`/${entity}/${id}`, { method: "DELETE" });
    showToast(`Deleted ${id} from ${entity}.`);
    await refreshAll();
  } catch (err) {
    showToast(err.message, true);
  }
}

updateModeBadge();

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("login-email").value,
        password: document.getElementById("login-password").value,
      }),
    });
    showToast(`Welcome back, ${res.user.name}!`);
    setLoggedInUser(res.user);
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("reg-name").value,
        email: document.getElementById("reg-email").value,
        department: document.getElementById("reg-dept").value,
        password: document.getElementById("reg-password").value,
      }),
    });
    showToast(`Registered ${res.user.name} (${res.user.user_id}). Logged in!`);
    setLoggedInUser(res.user);
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById("booking-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const created = await apiRequest("/bookings", {
      method: "POST",
      body: JSON.stringify({
        user_id: currentUser.user_id,
        room_id: document.getElementById("book-room").value,
        equipment_id: document.getElementById("book-equip").value || null,
        booking_date: document.getElementById("book-date").value,
        time_slot: document.getElementById("book-slot").value,
      }),
    });
    showToast(`Booking ${created.booking_id} confirmed!`);
    await refreshAll();
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById("add-room-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const r = await apiRequest("/rooms", {
      method: "POST",
      body: JSON.stringify({
        room_name: document.getElementById("new-room-name").value,
        building: document.getElementById("new-room-building").value,
        capacity: Number(document.getElementById("new-room-cap").value),
      }),
    });
    showToast(`Created room ${r.room_id}.`);
    e.target.reset();
    await refreshAll();
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById("add-equip-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const eq = await apiRequest("/equipment", {
      method: "POST",
      body: JSON.stringify({
        item_name: document.getElementById("new-eq-name").value,
        category: document.getElementById("new-eq-cat").value,
        quantity_available: Number(document.getElementById("new-eq-qty").value),
      }),
    });
    showToast(`Created equipment ${eq.equipment_id}.`);
    e.target.reset();
    await refreshAll();
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById("room-search").addEventListener("input", () => {
  if (cachedDashboard) renderRooms(cachedDashboard.rooms);
});

document.getElementById("logout-btn").addEventListener("click", () => {
  setLoggedInUser(null);
  showToast("Logged out.");
});

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const target = btn.dataset.tab;
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.style.display = panel.id === `tab-${target}` ? "block" : "none";
    });
  });
});
