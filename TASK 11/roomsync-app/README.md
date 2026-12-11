# RoomSync - Campus Room & Lab Booking System (Tugas 11)

Aplikasi web manajemen peminjaman ruang kuliah dan laboratorium kampus Universitas Telkom dengan pemisahan **Frontend** dan **Backend** menggunakan protokol **HTTP REST API**, serta penyimpanan in-memory JSON / Python Dictionary (tanpa database).

## Anggota Kelompok
1. **'Aarif Rahmaan Jalaluddin Faqiih** (`103112430182`)
2. **Atha Muyassar** (`103112430185`)
3. **Maleachi Ranu Edison** (`103112430176`)
4. **Zulfan Hanif Ihsani** (`103112430221`)

## Arsitektur & Struktur Folder
```text
roomsync-app/
├── frontend/
│   ├── index.html      # Struktur SPA (Overview, Rooms, Bookings, Directory) + 3 Modal CRUD
│   ├── styles.css      # Desain Swiss Architectural Minimalism + Mobile Responsive (<= 768px)
│   └── app.js          # Logika client-side & komunikasi HTTP fetch() ke REST API Backend
├── backend/
│   └── app.py          # Server Python ThreadingHTTPServer (REST API + Static File Server)
└── deploy/
    └── user_data.sh    # Skrip otomasi deployment untuk Amazon Linux 2023 (AWS EC2)
```

## Protokol Komunikasi HTTP (Frontend <-> Backend)
Frontend mengirim permintaan HTTP JSON (`fetch()`) ke endpoint Backend pada port HTTP (`80` / `8000`):

| Metode HTTP | Endpoint | Deskripsi | Entitas |
|---|---|---|---|
| `GET` | `/api/dashboard` | Ringkasan kapasitas, KPI, dan daftar jadwal aktif | Users, Rooms, Bookings |
| `GET`, `POST` | `/api/users` | Membaca daftar pengguna atau menambah anggota baru | Users |
| `PUT`, `DELETE` | `/api/users/<id>` | Memperbarui atau menghapus data pengguna | Users |
| `GET`, `POST` | `/api/rooms` | Membaca daftar ruangan atau menambah ruangan baru | Rooms |
| `PUT`, `DELETE` | `/api/rooms/<id>` | Memperbarui atau menghapus data ruangan | Rooms |
| `GET` | `/api/rooms/available` | Filter ketersediaan ruang berdasarkan gedung, kursi, dan slot waktu | Rooms, Bookings |
| `GET`, `POST` | `/api/bookings` | Daftar reservasi gabungan atau pengajuan baru (anti bentrok) | Users, Rooms, Bookings |
| `PUT`, `PATCH`, `DELETE` | `/api/bookings/<id>` | Ubah reservasi, approval admin (`PATCH .../status`), atau hapus | Bookings |

## Cara Menjalankan Secara Lokal
```bash
cd roomsync-app
python backend/app.py
```
Lalu buka browser ke `http://localhost:8000/` (atau sesuaikan port yang tampil pada terminal).
