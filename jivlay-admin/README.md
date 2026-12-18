# JIVLAY ADMIN — Secure Management & Control Center

Aplikasi web administrator mandiri (**standalone**) yang terpisah sepenuhnya dari aplikasi utama **JIVLAY** (Customer & Driver), terhubung ke Firebase project `jivplay`.

---

## Struktur Proyek

```
jivlay-admin/
├── index.html                  # Entry HTML mandiri (noindex, nofollow)
├── package.json                # Dependensi Web & Cloud Run server
├── server.ts                   # Server Express untuk Cloud Run & dev lokal
├── Dockerfile                  # Container image siap deploy ke Cloud Run
├── firebase.json               # Konfigurasi Firebase Hosting, Firestore & Functions
├── .firebaserc                 # Target Firebase project (jivplay)
├── firestore.rules             # Security Rules zero-trust + RBAC 5 role
├── firestore.indexes.json      # Composite indexes untuk query admin
├── firebase-blueprint.json     # Skema 32 koleksi Firestore
├── .env.example                # Template variabel lingkungan
├── functions/                  # Firebase Cloud Functions v2 (TypeScript)
│   └── src/
│       ├── index.ts            # Ekspor semua Callable Functions
│       ├── rbac.ts             # Verifikasi Custom Claims, active admin, & audit log
│       ├── wallet.ts           # Transaksi saldo atomik (runTransaction + idempotency)
│       └── security.ts         # Passcode, TOTP OTP, rate limiter, moderasi, driver KYC
└── src/                        # Frontend React + TypeScript + Tailwind CSS v4
```

---

> **Hanya pakai HP (tanpa laptop)?** Baca panduan lengkap langkah-demi-langkah khusus HP di **`PANDUAN_DEPLOY_HP.md`**.

## 1. Persiapan Environment

Salin `.env.example` menjadi `.env` di dalam folder `jivlay-admin/` dan isi konfigurasi Web SDK Firebase project `jivplay`:

```bash
cd jivlay-admin
cp .env.example .env
npm install
npm --prefix functions install
```

> **Penting:** Jangan pernah menaruh service account JSON atau private key Firebase Admin SDK di kode frontend atau variabel berawalan `VITE_`.

---

## 2. Deploy Firestore Security Rules, Indexes, dan Cloud Functions

```bash
cd jivlay-admin
firebase login
firebase use jivplay

# Set secret Security Passcode tambahan & Bootstrap Key untuk Cloud Functions
printf "JVL-Gate#94xK!7mQ2pW8vR5z" | firebase functions:secrets:set ADMIN_SECURITY_PASSCODE --data-file=-
printf "JVL-Boot!73nF@4cH9sT2yL6kM8qZ" | firebase functions:secrets:set BOOTSTRAP_SUPER_ADMIN_KEY --data-file=-

# Build Cloud Functions lalu deploy Rules, Indexes & Functions
npm --prefix functions run build
firebase deploy --only firestore:rules,firestore:indexes,functions
```

---

## 3. Bootstrap Akun Super Admin Pertama

1. Daftarkan/buat akun email admin terverifikasi di Firebase Authentication (`jivplay`).
2. Buka halaman login **JIVLAY ADMIN** -> tab **"Aktivasi Super Admin Pertama"** (hanya aktif ketika koleksi `admin_users` masih kosong).
3. Masukkan `BOOTSTRAP_SUPER_ADMIN_KEY` (contoh: `JVL-Boot!73nF@4cH9sT2yL6kM8qZ`) yang diset di secret Cloud Functions untuk menetapkan Custom Claim `{ adminRole: 'super_admin' }` pada akun Anda.
4. Setelah aktif, masukkan `ADMIN_SECURITY_PASSCODE` (contoh: `JVL-Gate#94xK!7mQ2pW8vR5z`), lalu seluruh penambahan **Security Admin**, **Operational Admin**, **Finance Admin**, dan **Moderator** dilakukan dari menu **Admin & Moderator Management**.

---

## 4A. Deploy Frontend ke Firebase Hosting (URL Terpisah)

Disarankan membuat site Hosting terpisah di project `jivplay` (misalnya `jivlay-admin.web.app`):

```bash
cd jivlay-admin
npm run build
firebase hosting:sites:create jivlay-admin
firebase deploy --only hosting
```

---

## 4B. Deploy ke Google Cloud Run (Alternatif / Server-Side Gate)

```bash
cd jivlay-admin
gcloud builds submit --tag gcr.io/jivplay/jivlay-admin
gcloud run deploy jivlay-admin \
  --image gcr.io/jivplay/jivlay-admin \
  --platform managed \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --set-env-vars ADMIN_SECURITY_PASSCODE="PASSCODE_RAHASIA_ANDA"
```
