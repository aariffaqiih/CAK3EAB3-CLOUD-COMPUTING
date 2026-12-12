# RoomSync - Vercel PaaS Frontend (Tugas 12 CAK3EAB3)

Aplikasi web front-end **RoomSync** untuk manajemen ruang kelas, laboratorium komputer, dan penjadwalan reservasi kampus di Universitas Telkom. Proyek ini di-deploy pada layanan **Platform as a Service (PaaS) Vercel** dan dilengkapi halaman khusus profil seluruh anggota kelompok (`/team`).

## Struktur Berkas

- `index.html` - Antarmuka utama RoomSync (Overview Spectrum, Available Spaces, Rooms CRUD, Bookings Ledger, Directory).
- `team.html` - Halaman khusus Profil Anggota Kelompok (Tugas 12).
- `styles.css` - Desain Swiss Architectural Minimalism responsif desktop dan mobile (Google Sans).
- `app.js` - Router API sisi klien berbasis `localStorage` dengan seed data awal (4 anggota, 5 ruang kampus, 3 reservasi) untuk operasi CRUD penuh pada static hosting PaaS tanpa ketergantungan backend eksternal.
- `vercel.json` - Konfigurasi `cleanUrls` untuk routing bersih di Vercel Edge Network.

## Anggota Kelompok (S1 Informatika - Universitas Telkom)

1. `'Aarif Rahmaan Jalaluddin Faqiih` (103112430182) - Admin / Cloud Architect
2. `Atha Muyassar` (103112430185) - Student / Frontend & UI/UX
3. `Maleachi Ranu Edison` (103112430176) - Lecturer / Infrastructure & Security
4. `Zulfan Hanif Ihsani` (103112430221) - Student / Cloud Model & QA

## Konfigurasi Deploy Vercel

- **Repository:** `aariffaqiih/CAK3EAB3-CLOUD-COMPUTING`
- **Root Directory:** `TASK 12/roomsync-vercel`
- **Framework Preset:** `Other`
- **Output Directory:** Default (`.`)

## Uji Coba Lokal

```bash
python -m http.server 8080
```

Buka `http://localhost:8080/` untuk halaman utama dan `http://localhost:8080/team.html` untuk halaman profil anggota.
