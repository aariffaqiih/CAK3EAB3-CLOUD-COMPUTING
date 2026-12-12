# RoomSync - Vercel PaaS Frontend (Tugas 12 CAK3EAB3)

Aplikasi web front-end **RoomSync** untuk manajemen ruang kelas, laboratorium komputer, dan penjadwalan reservasi kampus di Universitas Telkom. Proyek ini di-deploy pada layanan **Platform as a Service (PaaS) Vercel** dan dilengkapi halaman khusus profil anggota kelompok (`/team`).

## Identitas Kelompok

- **Kelompok:** ayam geprek bu iem
- **Kelas:** IF-12-07
- **Program Studi:** S1 Teknik Informatika - Universitas Telkom Purwokerto

## Daftar Anggota Kelompok

1. `'Aarif Rahmaan Jalaluddin Faqiih` (103112430182)
2. `Atha Muyassar` (103112430185)
3. `Maleachi Ranu Edison` (103112430176)
4. `Zulfan Hanif Ihsani` (103112430221)

## Struktur Berkas

- `index.html` - Antarmuka utama RoomSync (Overview Spectrum, Available Spaces, Rooms CRUD, Bookings Ledger, Directory).
- `team.html` - Halaman khusus Profil Anggota Kelompok (Tugas 12).
- `styles.css` - Desain Swiss Architectural Minimalism responsif desktop dan mobile (Google Sans).
- `app.js` - Router API sisi klien berbasis `localStorage` dengan seed data awal untuk operasi CRUD penuh pada static hosting PaaS tanpa ketergantungan backend eksternal.
- `vercel.json` - Konfigurasi `cleanUrls` untuk routing bersih di Vercel Edge Network.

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
