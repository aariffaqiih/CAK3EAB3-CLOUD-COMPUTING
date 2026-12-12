const state = {
  config: {
    app_name: "RoomSync",
    app_env: "development",
    campus_name: "Universitas Telkom Purwokerto",
    api_base_url: "/api",
    config_source: ".env + os.environ",
    port: 8080,
  },
  users: [],
  rooms: [],
  bookings: [],
  activeUserId: "USR-001",
  activeView: "overview",
  selectedSpecIdx: 0,
  bookingFilter: "all",
};

function showToast(msg, ok = true) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = `toast ${ok ? "ok" : "err"}`;
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add("hidden"), 4500);
}

async function api(url, opts = {}) {
  const base = (state.config && state.config.api_base_url) || "/api";
  const target = url.startsWith("/api") && base !== "/api" ? base + url.slice(4) : url;
  const res = await fetch(target, { headers: { "Content-Type": "application/json" }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function openModal(id) { document.getElementById(id).classList.remove("hidden"); }
function closeModal(id) { document.getElementById(id).classList.add("hidden"); }

function switchView(view) {
  state.activeView = view;
  document.querySelectorAll(".view-section").forEach((s) => s.classList.remove("active"));
  document.getElementById(`view-${view}`).classList.add("active");
  document.querySelectorAll(".seg-btn, .dock-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === view);
  });
}

document.querySelectorAll(".seg-btn, .dock-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

document.querySelectorAll(".mini-seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.bookingFilter = btn.dataset.status;
    document.querySelectorAll(".mini-seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderBookingsTable();
  });
});

document.getElementById("activeUserSelect").addEventListener("change", (e) => {
  state.activeUserId = e.target.value;
  updateActiveUserUI();
  renderBookingsTable();
});

function updateActiveUserUI() {
  const u = state.users.find((x) => x.id === state.activeUserId);
  if (!u) return;
  const init = u.name.replace(/^['"]/, "").charAt(0).toUpperCase();
  document.getElementById("activeUserInitial").textContent = init;
}

function applyRuntimeConfig(cfg) {
  if (!cfg) return;
  state.config = { ...state.config, ...cfg };
  const envUpper = (cfg.app_env || "development").toUpperCase();
  const envShort = envUpper === "DEVELOPMENT" ? "DEV" : (envUpper === "PRODUCTION" ? "PROD" : envUpper.slice(0, 4));
  const brandTitle = document.getElementById("brandAppName");
  const brandTag = document.getElementById("brandEnvTag");
  const configMeta = document.getElementById("heroConfigMeta");
  const kpiEnv = document.getElementById("kpiEnvMode");
  const footerNode = document.getElementById("footerNode");
  if (brandTitle) brandTitle.textContent = cfg.app_name || "RoomSync";
  if (brandTag) brandTag.textContent = `${(cfg.campus_name || "TELKOM UNIV").toUpperCase()} · ${envUpper}`;
  if (configMeta) configMeta.textContent = `${cfg.persistence || "In-Memory Store"} · Config: ${cfg.config_source || ".env"}`;
  if (kpiEnv) kpiEnv.textContent = envShort;
  if (footerNode) footerNode.textContent = `${envUpper} · PORT ${cfg.port || 8080}`;
}

async function refreshAll() {
  const [cfg, dash, uData, rData, bData] = await Promise.all([
    api("/api/config"),
    api("/api/dashboard"),
    api("/api/users"),
    api("/api/rooms"),
    api("/api/bookings"),
  ]);
  applyRuntimeConfig(cfg);
  state.users = uData.users;
  state.rooms = rData.rooms;
  state.bookings = bData.bookings;

  const activeSeats = state.rooms
    .filter((r) => r.status === "active")
    .reduce((sum, r) => sum + Number(r.capacity || 0), 0);
  const totalSeats = state.rooms.reduce((sum, r) => sum + Number(r.capacity || 0), 0);
  document.getElementById("heroActiveSeats").textContent = activeSeats;
  document.getElementById("heroTotalSeats").textContent = totalSeats;
  document.getElementById("heroTotalRoomsText").textContent = `${dash.active_rooms} of ${dash.total_rooms} rooms active`;
  document.getElementById("heroNodeHost").textContent = `${dash.host}:${cfg.port}`;
  document.getElementById("kpiHostShort").textContent = `PORT ${cfg.port} · ${cfg.log_level || "DEBUG"}`;

  document.getElementById("kpiTotalRooms").textContent = dash.total_rooms;
  document.getElementById("kpiActiveRooms").textContent = `${dash.active_rooms} ACTIVE · ${dash.total_rooms - dash.active_rooms} MAINT`;
  document.getElementById("kpiTotalBookings").textContent = dash.total_bookings;
  document.getElementById("kpiBookingBreakdown").textContent = `${dash.confirmed_bookings} CONFIRMED · ${dash.pending_bookings} PEND`;
  document.getElementById("kpiTotalUsers").textContent = dash.total_users;

  const adm = state.users.filter((u) => u.role === "admin").length;
  const lec = state.users.filter((u) => u.role === "lecturer").length;
  const stu = state.users.filter((u) => u.role === "student").length;
  document.getElementById("kpiUserBreakdown").textContent = `${adm} ADM · ${lec} LEC · ${stu} STU`;

  renderUserSelect();
  updateActiveUserUI();
  renderSpectrumChart();
  renderOverviewFeed();
  renderRoomsAdmin();
  renderBookingsTable();
  renderUsersAdmin();
  await searchAvailableRooms();
}

function renderUserSelect() {
  const sel = document.getElementById("activeUserSelect");
  const cur = state.activeUserId;
  sel.innerHTML = state.users
    .map((u) => `<option value="${u.id}">${u.name} · ${u.role.toUpperCase()}</option>`)
    .join("");
  if (state.users.some((u) => u.id === cur)) sel.value = cur;
  else if (state.users[0]) state.activeUserId = sel.value = state.users[0].id;
}

function renderSpectrumChart() {
  const rooms = state.rooms.slice(0, 5);
  if (!rooms.length) return;
  if (state.selectedSpecIdx >= rooms.length) state.selectedSpecIdx = 0;
  const maxCap = Math.max(...rooms.map((r) => r.capacity), 40);

  const barsEl = document.getElementById("spectrumBars");
  const labelsEl = document.getElementById("spectrumLabels");
  barsEl.style.gridTemplateColumns = `repeat(${rooms.length}, 1fr)`;
  labelsEl.style.gridTemplateColumns = `repeat(${rooms.length}, 1fr)`;

  barsEl.innerHTML = rooms.map((r, i) => {
    const pct = Math.max(24, Math.round((r.capacity / maxCap) * 95));
    const bCount = state.bookings.filter((b) => b.room_id === r.id && b.status !== "rejected").length;
    const heights = [
      Math.max(18, pct - 18),
      Math.max(22, pct - 10),
      pct,
      Math.max(22, pct - 6 + bCount * 4),
      Math.max(18, pct - 16),
    ];
    const ticks = heights.map((h, ti) =>
      `<span class="spec-tick ${ti === 2 ? "focal" : ""}" style="height:${Math.min(100, h)}%"></span>`
    ).join("");
    return `<div class="spec-group ${i === state.selectedSpecIdx ? "active" : ""}" onclick="selectSpectrum(${i})">${ticks}</div>`;
  }).join("");

  labelsEl.innerHTML = rooms.map((r, i) =>
    `<div class="spec-lbl ${i === state.selectedSpecIdx ? "active" : ""}" onclick="selectSpectrum(${i})">${r.id}</div>`
  ).join("");

  const sel = rooms[state.selectedSpecIdx];
  const selBookings = state.bookings.filter((b) => b.room_id === sel.id && b.status !== "rejected").length;
  document.getElementById("specVal").textContent = `${sel.capacity} seats`;
  document.getElementById("specSub").textContent = `${sel.name} · ${sel.building} · ${selBookings} active booking(s)`;
}

function selectSpectrum(idx) {
  state.selectedSpecIdx = idx;
  renderSpectrumChart();
}

function renderOverviewFeed() {
  const el = document.getElementById("overviewFeed");
  if (!state.bookings.length) {
    el.innerHTML = `<div class="micro-label" style="padding:12px 0;">NO ACTIVE RESERVATIONS</div>`;
    return;
  }
  el.innerHTML = state.bookings.slice(0, 5).map((b) => {
    const stCls = b.status === "confirmed" ? "st-avail" : (b.status === "pending" ? "st-pend" : "st-booked");
    return `
      <div class="feed-row" onclick="openBookingModal('${b.id}')">
        <div class="feed-left">
          <span class="feed-icon">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M7 17L17 7M7 7h10v10"/></svg>
          </span>
          <div style="min-width:0;">
            <div class="feed-title">${b.room_name}</div>
            <div class="feed-sub">${b.user_name} &middot; ${b.purpose}</div>
          </div>
        </div>
        <div class="feed-right">
          <div class="feed-time">${b.start_time}-${b.end_time}</div>
          <div class="feed-date"><span class="status-tag ${stCls}">${b.status}</span></div>
        </div>
      </div>`;
  }).join("");
}

async function searchAvailableRooms() {
  const q = encodeURIComponent(document.getElementById("filterQuery").value.trim());
  const date = encodeURIComponent(document.getElementById("filterDate").value);
  const start = encodeURIComponent(document.getElementById("filterStart").value);
  const end = encodeURIComponent(document.getElementById("filterEnd").value);
  const cap = encodeURIComponent(document.getElementById("filterCap").value || 0);
  const data = await api(`/api/rooms/available?q=${q}&date=${date}&start_time=${start}&end_time=${end}&min_capacity=${cap}`);

  const availNum = data.rooms.filter((r) => r.available_for_slot).length;
  document.getElementById("availCountChip").textContent = `${availNum} OF ${data.rooms.length} AVAILABLE`;

  const grid = document.getElementById("roomsGrid");
  if (!data.rooms.length) {
    grid.innerHTML = `<div class="micro-label" style="padding:18px 4px;">NO SPACES MATCH THIS FILTER</div>`;
    return;
  }
  grid.innerHTML = data.rooms.map((r) => {
    let tag = `<span class="status-tag st-avail">AVAILABLE</span>`;
    let btn = `<button class="tile-btn tile-btn-dark" onclick="openBookingModal(null, '${r.id}')">&#8599; BOOK SPACE</button>`;
    if (r.status !== "active") {
      tag = `<span class="status-tag st-maint">MAINTENANCE</span>`;
      btn = `<button class="tile-btn tile-btn-muted" disabled>UNAVAILABLE</button>`;
    } else if (!r.available_for_slot) {
      tag = `<span class="status-tag st-booked">BOOKED · ${r.conflict_booking_id}</span>`;
      btn = `<button class="tile-btn tile-btn-muted" disabled>SLOT OCCUPIED</button>`;
    }
    const facs = (r.facilities || []).slice(0, 3).map((f) => `<span class="fac-chip">${f}</span>`).join("");
    return `
      <div class="room-tile">
        <div>
          <div class="room-tile-head">
            <div>
              <div class="room-name">${r.name}</div>
              <div class="room-code">${r.id} &middot; ${r.building}</div>
            </div>
            ${tag}
          </div>
          <div class="room-specs" style="margin-top:10px;">
            <span>CAPACITY</span>
            <strong>${r.capacity} SEATS</strong>
          </div>
          <div class="room-facs" style="margin-top:9px;">${facs}</div>
        </div>
        ${btn}
      </div>`;
  }).join("");
}

document.getElementById("filterForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try { await searchAvailableRooms(); } catch (err) { showToast(err.message, false); }
});

function renderBookingsTable() {
  const activeUser = state.users.find((u) => u.id === state.activeUserId);
  const isAdmin = activeUser && activeUser.role === "admin";
  const rows = state.bookings.filter((b) => state.bookingFilter === "all" || b.status === state.bookingFilter);
  document.getElementById("bookingsTableBody").innerHTML = rows.map((b) => {
    const stCls = b.status === "confirmed" ? "st-avail" : (b.status === "pending" ? "st-pend" : "st-booked");
    const adminBtns = isAdmin
      ? `<button class="act-btn act-ok" onclick="setBookingStatus('${b.id}','confirmed')">Approve</button>
         <button class="act-btn act-del" onclick="setBookingStatus('${b.id}','rejected')">Reject</button>`
      : "";
    return `
      <tr>
        <td data-label="ID"><span class="code-mono">${b.id}</span></td>
        <td data-label="Requester"><div><strong>${b.user_name}</strong><div class="cell-sub">${b.user_id} &middot; ${b.user_role.toUpperCase()}</div></div></td>
        <td data-label="Space"><div><strong>${b.room_name}</strong><div class="cell-sub">${b.room_building}</div></div></td>
        <td data-label="Schedule"><div><strong>${b.start_time} - ${b.end_time}</strong><div class="cell-sub">${b.date}</div></div></td>
        <td data-label="Seats">${b.attendees} / ${b.room_capacity}</td>
        <td data-label="Purpose">${b.purpose}</td>
        <td data-label="Status"><span class="status-tag ${stCls}">${b.status}</span></td>
        <td data-label="Actions" class="col-right">
          <div class="row-acts">
            ${adminBtns}
            <button class="act-btn" onclick="openBookingModal('${b.id}')">Edit</button>
            <button class="act-btn act-del" onclick="deleteBooking('${b.id}')">Del</button>
          </div>
        </td>
      </tr>`;
  }).join("");
}

function renderRoomsAdmin() {
  document.getElementById("roomsAdminBody").innerHTML = state.rooms.map((r) => `
    <tr>
      <td data-label="Code"><span class="code-mono">${r.id}</span></td>
      <td data-label="Room"><strong>${r.name}</strong></td>
      <td data-label="Building">${r.building}</td>
      <td data-label="Capacity">${r.capacity} seats</td>
      <td data-label="Facilities">${(r.facilities || []).join(", ")}</td>
      <td data-label="Status"><span class="status-tag ${r.status === "active" ? "st-avail" : "st-maint"}">${r.status}</span></td>
      <td data-label="Actions" class="col-right">
        <div class="row-acts">
          <button class="act-btn" onclick="openRoomModal('${r.id}')">Edit</button>
          <button class="act-btn act-del" onclick="deleteRoom('${r.id}')">Delete</button>
        </div>
      </td>
    </tr>`).join("");
}

function renderUsersAdmin() {
  document.getElementById("usersAdminBody").innerHTML = state.users.map((u) => {
    const init = u.name.replace(/^['"]/, "").charAt(0).toUpperCase();
    const rCls = u.role === "admin" ? "rc-admin" : (u.role === "lecturer" ? "rc-lecturer" : "rc-student");
    return `
      <tr>
        <td data-label="ID"><span class="code-mono">${u.id}</span></td>
        <td data-label="Member">
          <div class="member-cell">
            <span class="member-init">${init}</span>
            <strong>${u.name}</strong>
          </div>
        </td>
        <td data-label="Email">${u.email}</td>
        <td data-label="Role"><span class="role-chip ${rCls}">${u.role}</span></td>
        <td data-label="Dept / NIM">${u.department}</td>
        <td data-label="Actions" class="col-right">
          <div class="row-acts">
            <button class="act-btn" onclick="openUserModal('${u.id}')">Edit</button>
            <button class="act-btn act-del" onclick="deleteUser('${u.id}')">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join("");
}

function openBookingModal(bookingId = null, preRoomId = null) {
  document.getElementById("bookingUserId").innerHTML = state.users
    .map((u) => `<option value="${u.id}">${u.id} - ${u.name} (${u.role})</option>`).join("");
  document.getElementById("bookingRoomId").innerHTML = state.rooms
    .map((r) => `<option value="${r.id}">${r.id} - ${r.name} (${r.capacity} seats)</option>`).join("");

  if (bookingId) {
    const b = state.bookings.find((x) => x.id === bookingId);
    document.getElementById("bookingModalTitle").textContent = `Edit Booking ${b.id}`;
    document.getElementById("bookingId").value = b.id;
    document.getElementById("bookingUserId").value = b.user_id;
    document.getElementById("bookingRoomId").value = b.room_id;
    document.getElementById("bookingDate").value = b.date;
    document.getElementById("bookingStart").value = b.start_time;
    document.getElementById("bookingEnd").value = b.end_time;
    document.getElementById("bookingAttendees").value = b.attendees;
    document.getElementById("bookingPurpose").value = b.purpose;
  } else {
    document.getElementById("bookingModalTitle").textContent = "Book a Space";
    document.getElementById("bookingId").value = "";
    document.getElementById("bookingUserId").value = state.activeUserId;
    if (preRoomId) document.getElementById("bookingRoomId").value = preRoomId;
    document.getElementById("bookingDate").value = document.getElementById("filterDate").value || "2026-11-25";
    document.getElementById("bookingStart").value = document.getElementById("filterStart").value || "10:00";
    document.getElementById("bookingEnd").value = document.getElementById("filterEnd").value || "12:00";
    document.getElementById("bookingAttendees").value = 20;
    document.getElementById("bookingPurpose").value = "";
  }
  openModal("bookingModal");
}

document.getElementById("bookingForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("bookingId").value;
  const payload = {
    user_id: document.getElementById("bookingUserId").value,
    room_id: document.getElementById("bookingRoomId").value,
    date: document.getElementById("bookingDate").value,
    start_time: document.getElementById("bookingStart").value,
    end_time: document.getElementById("bookingEnd").value,
    attendees: Number(document.getElementById("bookingAttendees").value),
    purpose: document.getElementById("bookingPurpose").value.trim(),
  };
  try {
    if (id) {
      await api(`/api/bookings/${id}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast(`Reservation ${id} updated.`);
    } else {
      const created = await api("/api/bookings", { method: "POST", body: JSON.stringify(payload) });
      showToast(`Reservation ${created.id} created (${created.status}).`);
    }
    closeModal("bookingModal");
    await refreshAll();
  } catch (err) { showToast(err.message, false); }
});

async function setBookingStatus(id, status) {
  try {
    await api(`/api/bookings/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
    showToast(`Reservation ${id} marked as ${status}.`);
    await refreshAll();
  } catch (err) { showToast(err.message, false); }
}

async function deleteBooking(id) {
  try {
    await api(`/api/bookings/${id}`, { method: "DELETE" });
    showToast(`Reservation ${id} removed.`);
    await refreshAll();
  } catch (err) { showToast(err.message, false); }
}

function openRoomModal(roomId = null) {
  if (roomId) {
    const r = state.rooms.find((x) => x.id === roomId);
    document.getElementById("roomModalTitle").textContent = `Edit Room ${r.id}`;
    document.getElementById("roomId").value = r.id;
    document.getElementById("roomName").value = r.name;
    document.getElementById("roomBuilding").value = r.building;
    document.getElementById("roomCapacity").value = r.capacity;
    document.getElementById("roomStatus").value = r.status;
    document.getElementById("roomFacilities").value = (r.facilities || []).join(", ");
  } else {
    document.getElementById("roomModalTitle").textContent = "Add Campus Room";
    document.getElementById("roomId").value = "";
    document.getElementById("roomForm").reset();
  }
  openModal("roomModal");
}

document.getElementById("roomForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("roomId").value;
  const payload = {
    name: document.getElementById("roomName").value.trim(),
    building: document.getElementById("roomBuilding").value.trim(),
    capacity: Number(document.getElementById("roomCapacity").value),
    status: document.getElementById("roomStatus").value,
    facilities: document.getElementById("roomFacilities").value,
  };
  try {
    if (id) {
      await api(`/api/rooms/${id}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast(`Room ${id} updated.`);
    } else {
      const created = await api("/api/rooms", { method: "POST", body: JSON.stringify(payload) });
      showToast(`Room ${created.id} added.`);
    }
    closeModal("roomModal");
    await refreshAll();
  } catch (err) { showToast(err.message, false); }
});

async function deleteRoom(id) {
  try {
    await api(`/api/rooms/${id}`, { method: "DELETE" });
    showToast(`Room ${id} removed.`);
    await refreshAll();
  } catch (err) { showToast(err.message, false); }
}

function openUserModal(userId = null) {
  if (userId) {
    const u = state.users.find((x) => x.id === userId);
    document.getElementById("userModalTitle").textContent = `Edit Member ${u.id}`;
    document.getElementById("userId").value = u.id;
    document.getElementById("userName").value = u.name;
    document.getElementById("userEmail").value = u.email;
    document.getElementById("userRole").value = u.role;
    document.getElementById("userDept").value = u.department;
  } else {
    document.getElementById("userModalTitle").textContent = "Add Directory Member";
    document.getElementById("userId").value = "";
    document.getElementById("userForm").reset();
  }
  openModal("userModal");
}

document.getElementById("userForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("userId").value;
  const payload = {
    name: document.getElementById("userName").value.trim(),
    email: document.getElementById("userEmail").value.trim(),
    role: document.getElementById("userRole").value,
    department: document.getElementById("userDept").value.trim(),
  };
  try {
    if (id) {
      await api(`/api/users/${id}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast(`Member ${id} updated.`);
    } else {
      const created = await api("/api/users", { method: "POST", body: JSON.stringify(payload) });
      showToast(`Member ${created.id} added.`);
    }
    closeModal("userModal");
    await refreshAll();
  } catch (err) { showToast(err.message, false); }
});

async function deleteUser(id) {
  try {
    await api(`/api/users/${id}`, { method: "DELETE" });
    showToast(`Member ${id} removed.`);
    await refreshAll();
  } catch (err) { showToast(err.message, false); }
}

refreshAll().catch((err) => showToast(err.message, false));
