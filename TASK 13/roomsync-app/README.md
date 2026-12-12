# RoomSync - SaaS & Twelve-Factor App (Tugas 13 CAK3EAB3)

Implementasi kode **front-end** dan **back-end** aplikasi **RoomSync** (Campus Room & Lab Booking System) dengan mengadopsi **3 prinsip Twelve-Factor App Methodologies**:

1. **Codebase (Factor I):** Satu basis kode sumber tunggal terlacak di GitHub (`aariffaqiih/CAK3EAB3-CLOUD-COMPUTING`, folder `TASK 13/roomsync-app`) untuk banyak environment (development maupun production). Berkas spesifik mesin seperti `.venv/`, `node_modules/`, dan `.env` dikecualikan melalui `.gitignore`.
2. **Dependencies (Factor II):** Seluruh dependensi dideklarasikan secara eksplisit dan terisolasi menggunakan `backend/requirements.txt` (`python-dotenv==1.0.1`) bersama Python virtual environment (`.venv`) di sisi back-end, serta `frontend/package.json` (`dotenv` + `package-lock.json`) di sisi front-end.
3. **Development Configuration (Factor III - Config):** Konfigurasi dipisahkan sepenuhnya dari kode sumber melalui berkas `.env` (dibuat dari `.env.example` untuk development, atau `.env.production.example` untuk production), dimuat oleh `backend/config.py` lewat `python-dotenv` serta `os.environ`, dan diekspos aman ke front-end melalui `GET /api/config`.

## Struktur Proyek

```text
roomsync-app/
|-- .gitignore
|-- .env.example
|-- .env.production.example
|-- README.md
|-- backend/
|   |-- requirements.txt
|   |-- config.py
|   `-- app.py
`-- frontend/
    |-- package.json
    |-- package-lock.json
    |-- index.html
    |-- styles.css
    |-- app.js
    `-- scripts/
        `-- check-env.js
```

## Cara Menjalankan di Mode Development (Terisolasi)

```bash
# 1. Buat virtual environment Python dan instal dependensi back-end
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

# 2. Instal dependensi front-end dari package.json dan cek env/sintaks
cd frontend
npm install
npm run check
cd ..

# 3. Salin templat konfigurasi development
copy .env.example .env

# 4. Jalankan server RoomSync
python backend/app.py
```

Akses aplikasi pada `http://127.0.0.1:8080/` dan verifikasi endpoint konfigurasi pada `http://127.0.0.1:8080/api/config`.
