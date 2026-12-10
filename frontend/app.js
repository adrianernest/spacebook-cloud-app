// SpaceBook Frontend Client — communicates with Python Backend over HTTP
const API_BASE = "http://127.0.0.1:5000/api";

let currentUser = null;
let cachedDashboard = null;

function showToast(message, isError = false) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.className = `toast ${isError ? "err" : "ok"}`;
  el.style.display = "block";
  setTimeout(() => { el.style.display = "none"; }, 4000);
}

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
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

// Event bindings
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
