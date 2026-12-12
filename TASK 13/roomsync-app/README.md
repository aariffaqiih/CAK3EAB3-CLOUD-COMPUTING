# RoomSync - SaaS & Twelve-Factor App (Tugas 13 CAK3EAB3)

Implementasi kode **front-end** dan **back-end** aplikasi **RoomSync** (Campus Room & Lab Booking System) dengan mengadopsi **3 prinsip Twelve-Factor App Methodologies**:

1. **Codebase (Factor I):** Satu basis kode sumber tunggal terlacak di GitHub (`aariffaqiih/CAK3EAB3-CLOUD-COMPUTING`, folder `TASK 13/roomsync-app`) untuk banyak environment (development maupun production). Berkas lokal seperti `.venv/` dan `.env` dikecualikan melalui `.gitignore`.
2. **Dependencies (Factor II):** Seluruh dependensi dideklarasikan secara eksplisit dan terisolasi menggunakan `backend/requirements.txt` (`python-dotenv==1.0.1`) bersama Python virtual environment (`.venv`) di sisi back-end, serta `frontend/package.json` di sisi front-end.
3. **Development Configuration (Factor III - Config):** Konfigurasi dipisahkan sepenuhnya dari kode sumber melalui berkas `.env` (dibuat dari `.env.example`, dibaca oleh `backend/config.py` lewat `python-dotenv` dan `os.environ`) serta diekspos secara aman ke antarmuka front-end melalui endpoint `GET /api/config`.

## Struktur Proyek

```text
roomsync-app/
|-- .gitignore
|-- .env.example
|-- README.md
|-- backend/
|   |-- requirements.txt
|   |-- config.py
|   `-- app.py
`-- frontend/
    |-- package.json
    |-- index.html
    |-- styles.css
    `-- app.js
```

## Cara Menjalankan di Mode Development (Terisolasi)

```bash
# 1. Buat dan aktifkan virtual environment Python
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# Linux/macOS:
# source .venv/bin/activate

# 2. Instal dependensi eksplisit dari requirements.txt
pip install -r backend/requirements.txt

# 3. Salin templat konfigurasi development
copy .env.example .env

# 4. Jalankan server RoomSync
python backend/app.py
```

Akses aplikasi pada `http://127.0.0.1:8080/` dan verifikasi endpoint konfigurasi pada `http://127.0.0.1:8080/api/config`.
