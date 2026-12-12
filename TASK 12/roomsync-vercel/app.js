const STORAGE_KEY = "roomsync_paas_v1";

const DEFAULT_SEED = {
  users: [
    {
      id: "USR-001",
      name: "'Aarif Rahmaan Jalaluddin Faqiih",
      email: "aarif.faqiih@student.telkomuniversity.ac.id",
      role: "admin",
      department: "Informatics (IF) / 103112430182",
    },
    {
      id: "USR-002",
      name: "Atha Muyassar",
      email: "atha.muyassar@student.telkomuniversity.ac.id",
      role: "student",
      department: "Informatics (IF) / 103112430185",
    },
    {
      id: "USR-003",
      name: "Maleachi Ranu Edison",
      email: "maleachi.edison@telkomuniversity.ac.id",
      role: "lecturer",
      department: "Informatics (IF) / 103112430176",
    },
    {
      id: "USR-004",
      name: "Zulfan Hanif Ihsani",
      email: "zulfan.ihsani@student.telkomuniversity.ac.id",
      role: "student",
      department: "Informatics (IF) / 103112430221",
    },
  ],
  rooms: [
    {
      id: "RM-204",
      name: "Lab Cloud A-204",
      building: "TULT Fl. 2",
      capacity: 40,
      status: "active",
      facilities: ["Projector", "40 Workstations", "Gigabit LAN"],
    },
    {
      id: "RM-101",
      name: "Smart Classroom B-101",
      building: "GKU Fl. 1",
      capacity: 55,
      status: "active",
      facilities: ["Interactive Board", "AC", "Audio System"],
    },
    {
      id: "RM-305",
      name: "Distributed Systems Lab",
      building: "TULT Fl. 3",
      capacity: 30,
      status: "active",
      facilities: ["Docker Cluster", "Dual Monitors", "Whiteboard"],
    },
    {
      id: "RM-402",
      name: "Auditorium Seminar IF",
      building: "TULT Fl. 4",
      capacity: 60,
      status: "active",
      facilities: ["Dual Projector", "Stage Mic", "Livestream Cam"],
    },
    {
      id: "RM-110",
      name: "Hardware & IoT Studio",
      building: "FITE Fl. 1",
      capacity: 12,
      status: "maintenance",
      facilities: ["Oscilloscope", "3D Printer", "Workbenches"],
    },
  ],
  bookings: [
    {
      id: "BK-101",
      user_id: "USR-001",
      room_id: "RM-204",
      date: "2026-11-25",
      start_time: "10:00",
      end_time: "12:00",
      attendees: 32,
      purpose: "Cloud Computing Practicum - Group 4",
      status: "confirmed",
    },
    {
      id: "BK-102",
      user_id: "USR-003",
      room_id: "RM-101",
      date: "2026-11-25",
      start_time: "13:00",
      end_time: "15:00",
      attendees: 48,
      purpose: "Distributed Systems Lecture",
      status: "confirmed",
    },
    {
      id: "BK-103",
      user_id: "USR-002",
      room_id: "RM-305",
      date: "2026-11-25",
      start_time: "10:00",
      end_time: "12:00",
      attendees: 24,
      purpose: "PaaS Deployment Sprint & QA",
      status: "pending",
    },
  ],
};

function cloneSeed() {
  return JSON.parse(JSON.stringify(DEFAULT_SEED));
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = cloneSeed();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.rooms) || !Array.isArray(parsed.bookings)) {
      const seed = cloneSeed();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return cloneSeed();
  }
}

function saveStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors in restricted preview contexts
  }
}

function nextId(items, prefix, startNum) {
  let maxNum = startNum - 1;
  for (const item of items) {
    const m = String(item.id || "").match(/(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

function joinBookings(store) {
  const userMap = new Map(store.users.map((u) => [u.id, u]));
  const roomMap = new Map(store.rooms.map((r) => [r.id, r]));
  return store.bookings.map((b) => {
    const u = userMap.get(b.user_id) || {};
    const r = roomMap.get(b.room_id) || {};
    return {
      ...b,
      user_name: u.name || b.user_id,
      user_role: u.role || "student",
      room_name: r.name || b.room_id,
      room_building: r.building || "-",
      room_capacity: r.capacity || 0,
    };
  });
}

function parseFacilities(val) {
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  return String(val || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function hasOverlap(bookings, roomId, date, startTime, endTime, excludeId = null) {
  return bookings.find(
    (b) =>
      b.id !== excludeId &&
      b.room_id === roomId &&
      b.date === date &&
      b.status !== "rejected" &&
      startTime < b.end_time &&
      endTime > b.start_time
  );
}

function resolveHostLabel() {
  const host = window.location.hostname;
  if (!host || host === "localhost" || host === "127.0.0.1") {
    return "Vercel Edge Network (PaaS)";
  }
  return host;
}

const state = {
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

/* Client-side PaaS REST router backed by localStorage (zero failed fetch errors on static Vercel) */
async function api(url, opts = {}) {
  const method = (opts.method || "GET").toUpperCase();
  const body = opts.body ? JSON.parse(opts.body) : {};
  const [path, queryStr = ""] = url.split("?");
  const params = new URLSearchParams(queryStr);
  const store = loadStore();

  if (path === "/api/dashboard" && method === "GET") {
    return {
      host: resolveHostLabel(),
      total_rooms: store.rooms.length,
      active_rooms: store.rooms.filter((r) => r.status === "active").length,
      total_bookings: store.bookings.length,
      confirmed_bookings: store.bookings.filter((b) => b.status === "confirmed").length,
      pending_bookings: store.bookings.filter((b) => b.status === "pending").length,
      total_users: store.users.length,
    };
  }

  if (path === "/api/users" && method === "GET") {
    return { users: store.users };
  }

  if (path === "/api/users" && method === "POST") {
    const newUser = {
      id: nextId(store.users, "USR", 5),
      name: body.name || "New Member",
      email: body.email || "",
      role: body.role || "student",
      department: body.department || "Informatics (IF)",
    };
    store.users.push(newUser);
    saveStore(store);
    return newUser;
  }

  if (path.startsWith("/api/users/") && method === "PUT") {
    const id = path.split("/").pop();
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error(`User ${id} not found`);
    store.users[idx] = { ...store.users[idx], ...body, id };
    saveStore(store);
    return store.users[idx];
  }

  if (path.startsWith("/api/users/") && method === "DELETE") {
    const id = path.split("/").pop();
    if (store.users.length <= 1) throw new Error("At least 1 active directory user must remain.");
    store.users = store.users.filter((u) => u.id !== id);
    store.bookings = store.bookings.filter((b) => b.user_id !== id);
    saveStore(store);
    return { deleted: id };
  }

  if (path === "/api/rooms" && method === "GET") {
    return { rooms: store.rooms };
  }

  if (path === "/api/rooms" && method === "POST") {
    const newRoom = {
      id: nextId(store.rooms, "RM", 501),
      name: body.name || "New Room",
      building: body.building || "TULT",
      capacity: Number(body.capacity || 30),
      status: body.status || "active",
      facilities: parseFacilities(body.facilities),
    };
    store.rooms.push(newRoom);
    saveStore(store);
    return newRoom;
  }

  if (path === "/api/rooms/available" && method === "GET") {
    const q = (params.get("q") || "").trim().toLowerCase();
    const date = params.get("date") || "";
    const startTime = params.get("start_time") || "";
    const endTime = params.get("end_time") || "";
    const minCap = Number(params.get("min_capacity") || 0);

    const rooms = store.rooms
      .filter((r) => {
        if (Number(r.capacity || 0) < minCap) return false;
        if (!q) return true;
        const hay = `${r.id} ${r.name} ${r.building} ${(r.facilities || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      })
      .map((r) => {
        if (r.status !== "active") {
          return { ...r, available_for_slot: false, conflict_booking_id: null };
        }
        const conflict = date && startTime && endTime
          ? hasOverlap(store.bookings, r.id, date, startTime, endTime)
          : null;
        return {
          ...r,
          available_for_slot: !conflict,
          conflict_booking_id: conflict ? conflict.id : null,
        };
      });

    return { rooms };
  }

  if (path.startsWith("/api/rooms/") && method === "PUT") {
    const id = path.split("/").pop();
    const idx = store.rooms.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Room ${id} not found`);
    store.rooms[idx] = {
      ...store.rooms[idx],
      ...body,
      id,
      capacity: Number(body.capacity || store.rooms[idx].capacity),
      facilities: parseFacilities(body.facilities),
    };
    saveStore(store);
    return store.rooms[idx];
  }

  if (path.startsWith("/api/rooms/") && method === "DELETE") {
    const id = path.split("/").pop();
    store.rooms = store.rooms.filter((r) => r.id !== id);
    store.bookings = store.bookings.filter((b) => b.room_id !== id);
    saveStore(store);
    return { deleted: id };
  }

  if (path === "/api/bookings" && method === "GET") {
    return { bookings: joinBookings(store) };
  }

  if (path === "/api/bookings" && method === "POST") {
    const room = store.rooms.find((r) => r.id === body.room_id);
    const user = store.users.find((u) => u.id === body.user_id);
    if (!room) throw new Error("Selected room was not found.");
    if (!user) throw new Error("Selected user was not found.");
    if (room.status !== "active") throw new Error(`${room.name} is currently under maintenance.`);
    if (!body.start_time || !body.end_time || body.start_time >= body.end_time) {
      throw new Error("End time must be later than start time.");
    }
    if (Number(body.attendees) > Number(room.capacity)) {
      throw new Error(`Attendees (${body.attendees}) exceed ${room.name} capacity (${room.capacity}).`);
    }
    const conflict = hasOverlap(store.bookings, room.id, body.date, body.start_time, body.end_time);
    if (conflict) {
      throw new Error(`Schedule conflict with ${conflict.id} (${conflict.start_time}-${conflict.end_time}).`);
    }
    const autoConfirm = user.role === "admin" || user.role === "lecturer";
    const newBooking = {
      id: nextId(store.bookings, "BK", 101),
      user_id: user.id,
      room_id: room.id,
      date: body.date,
      start_time: body.start_time,
      end_time: body.end_time,
      attendees: Number(body.attendees),
      purpose: body.purpose || "Campus Activity",
      status: autoConfirm ? "confirmed" : "pending",
    };
    store.bookings.unshift(newBooking);
    saveStore(store);
    return newBooking;
  }

  if (path.endsWith("/status") && path.startsWith("/api/bookings/") && method === "PATCH") {
    const id = path.split("/")[3];
    const idx = store.bookings.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error(`Booking ${id} not found`);
    store.bookings[idx].status = body.status || "pending";
    saveStore(store);
    return store.bookings[idx];
  }

  if (path.startsWith("/api/bookings/") && method === "PUT") {
    const id = path.split("/").pop();
    const idx = store.bookings.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error(`Booking ${id} not found`);
    const room = store.rooms.find((r) => r.id === body.room_id);
    if (!room) throw new Error("Selected room was not found.");
    if (room.status !== "active") throw new Error(`${room.name} is currently under maintenance.`);
    if (body.start_time >= body.end_time) throw new Error("End time must be later than start time.");
    if (Number(body.attendees) > Number(room.capacity)) {
      throw new Error(`Attendees (${body.attendees}) exceed ${room.name} capacity (${room.capacity}).`);
    }
    const conflict = hasOverlap(store.bookings, room.id, body.date, body.start_time, body.end_time, id);
    if (conflict) {
      throw new Error(`Schedule conflict with ${conflict.id} (${conflict.start_time}-${conflict.end_time}).`);
    }
    store.bookings[idx] = { ...store.bookings[idx], ...body, id, attendees: Number(body.attendees) };
    saveStore(store);
    return store.bookings[idx];
  }

  if (path.startsWith("/api/bookings/") && method === "DELETE") {
    const id = path.split("/").pop();
    store.bookings = store.bookings.filter((b) => b.id !== id);
    saveStore(store);
    return { deleted: id };
  }

  throw new Error(`Unsupported endpoint: ${method} ${path}`);
}

function openModal(id) { document.getElementById(id).classList.remove("hidden"); }
function closeModal(id) { document.getElementById(id).classList.add("hidden"); }

function switchView(view) {
  const target = document.getElementById(`view-${view}`);
  if (!target) return;
  state.activeView = view;
  document.querySelectorAll(".view-section").forEach((s) => s.classList.remove("active"));
  target.classList.add("active");
  document.querySelectorAll(".seg-btn[data-view], .dock-btn[data-view]").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === view);
  });
}

document.querySelectorAll(".seg-btn[data-view], .dock-btn[data-view]").forEach((btn) => {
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

async function refreshAll() {
  const [dash, uData, rData, bData] = await Promise.all([
    api("/api/dashboard"),
    api("/api/users"),
    api("/api/rooms"),
    api("/api/bookings"),
  ]);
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
  document.getElementById("heroNodeHost").textContent = dash.host;
  document.getElementById("kpiHostShort").textContent = "VERCEL \u00b7 LIVE";

  document.getElementById("kpiTotalRooms").textContent = dash.total_rooms;
  document.getElementById("kpiActiveRooms").textContent = `${dash.active_rooms} ACTIVE \u00b7 ${dash.total_rooms - dash.active_rooms} MAINT`;
  document.getElementById("kpiTotalBookings").textContent = dash.total_bookings;
  document.getElementById("kpiBookingBreakdown").textContent = `${dash.confirmed_bookings} CONFIRMED \u00b7 ${dash.pending_bookings} PEND`;
  document.getElementById("kpiTotalUsers").textContent = dash.total_users;

  const adm = state.users.filter((u) => u.role === "admin").length;
  const lec = state.users.filter((u) => u.role === "lecturer").length;
  const stu = state.users.filter((u) => u.role === "student").length;
  document.getElementById("kpiUserBreakdown").textContent = `${adm} ADM \u00b7 ${lec} LEC \u00b7 ${stu} STU`;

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
    .map((u) => `<option value="${u.id}">${u.name} \u00b7 ${u.role.toUpperCase()}</option>`)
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
  document.getElementById("specSub").textContent = `${sel.name} \u00b7 ${sel.building} \u00b7 ${selBookings} active booking(s)`;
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
          <div class="feed-time">${b.start_time} - ${b.end_time}</div>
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
      tag = `<span class="status-tag st-booked">BOOKED \u00b7 ${r.conflict_booking_id}</span>`;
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

const initialHash = (window.location.hash || "").replace(/^#/, "");
if (initialHash && document.getElementById(`view-${initialHash}`)) {
  switchView(initialHash);
}

refreshAll().catch((err) => showToast(err.message, false));
