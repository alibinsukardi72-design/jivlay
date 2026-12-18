# Panduan Deploy JIVLAY ADMIN Khusus Pengguna HP (Tanpa Laptop)

Panduan ini dirancang khusus untuk pemula yang **hanya menggunakan HP (Android / iPhone)**. Anda tidak perlu install aplikasi pemrograman apa pun di HP, karena kita memakai **Google Cloud Shell** langsung dari browser Chrome/Safari di HP Anda.

---

## Persiapan Awal (5 Menit di Browser HP)

1. Pastikan Anda sudah mengunduh file **`jivlay-admin.zip`** ke penyimpanan HP Anda (biasanya masuk ke folder **Download**).
2. Buka **Chrome** (atau Safari) di HP, lalu buka:
   - **`https://console.firebase.google.com`**
   - Login dengan akun Google pemilik proyek Firebase **`jivplay`**.
3. Pastikan 2 hal di Firebase Console **`jivplay`**:
   - **Paket Billing Blaze aktif** (wajib untuk Cloud Functions v2 — tetap ada kuota gratis bulanan yang sangat besar). Caranya: di menu kiri bawah lihat tulisan *Spark* -> klik **Upgrade** -> pilih **Blaze**.
   - **Ambil data Web Config `jivplay`**:
     1. Tap ikon **Gerigi (Setelan)** di samping *Ringkasan Proyek* -> **Setelan Proyek**.
     2. Gulir ke paling bawah bagian **Aplikasi Anda**.
     3. Tap **Tambahkan aplikasi** -> pilih ikon Web **`</>`** -> beri nama **`jivlay-admin`** -> centang Firebase Hosting (opsional) -> **Daftarkan aplikasi**.
     4. Salin dan simpan di Catatan HP nilai:
        - `apiKey` (diawali `AIzaSy...`)
        - `messagingSenderId` (angka 12 digit)
        - `appId` (format `1:...:web:...`)
        - `measurementId` (opsional, diawali `G-...`)
   - **Buat akun email Super Admin di Firebase Auth**:
     1. Menu kiri **Build -> Authentication -> Users -> Add user**.
     2. Masukkan email admin Anda & password yang kuat.
     3. Pastikan status email terverifikasi (atau saat login pertama kirim email verifikasi dari Firebase Authentication).

---

## Langkah 1: Buka Google Cloud Shell dari HP

1. Masih di Chrome HP, buka tab baru menuju:
   - **`https://shell.cloud.google.com`**
2. Login dengan akun Google yang sama dengan pemilik proyek `jivplay`.
3. **Tips agar mudah di HP**: Tap menu **titik tiga (⋮)** di pojok kanan atas Chrome -> centang **"Situs desktop / Desktop site"**.
4. Tunggu beberapa detik sampai muncul layar terminal hitam bertuliskan `user@cloudshell:~$`.

---

## Langkah 2: Upload File `jivlay-admin.zip` ke Cloud Shell

1. Di layar Cloud Shell, lihat ikon **titik tiga (⋮)** di pojok kanan atas bar terminal Cloud Shell (bukan titik tiga Chrome).
2. Tap **Upload** -> pilih **Choose Files** -> pilih **`jivlay-admin.zip`** dari folder Download HP Anda -> tap **Upload**.
3. Setelah selesai, tap area terminal hitam lalu ketik perintah ini untuk mengekstrak ZIP:

```bash
unzip jivlay-admin.zip -d jivlay-admin && cd jivlay-admin
```

Lalu tekan **Enter**.

---

## Langkah 3: Isi File `.env` dengan Data Firebase `jivplay` Anda

Copy-paste perintah di bawah ini ke Catatan HP Anda dulu, ganti hanya 3 baris (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`) sesuai yang Anda catat di Persiapan Awal, lalu paste ke Cloud Shell dan tekan **Enter**:

```bash
cat << 'EOF' > .env
VITE_FIREBASE_API_KEY=GANTI_DENGAN_API_KEY_JIVPLAY_ANDA
VITE_FIREBASE_AUTH_DOMAIN=jivplay.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=jivplay
VITE_FIREBASE_STORAGE_BUCKET=jivplay.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=GANTI_DENGAN_SENDER_ID_ANDA
VITE_FIREBASE_APP_ID=GANTI_DENGAN_APP_ID_ANDA
VITE_FIREBASE_MEASUREMENT_ID=G-JIVPLAY88X
VITE_FIREBASE_DATABASE_ID=
VITE_FIREBASE_FUNCTIONS_REGION=asia-southeast1
PORT=8080
ADMIN_SECURITY_PASSCODE=JVL-Gate#94xK!7mQ2pW8vR5z
ADMIN_GATE_PASSCODE=JVL-Gate#94xK!7mQ2pW8vR5z
BOOTSTRAP_SUPER_ADMIN_KEY=JVL-Boot!73nF@4cH9sT2yL6kM8qZ
ADMIN_BOOTSTRAP_KEY=JVL-Boot!73nF@4cH9sT2yL6kM8qZ
EOF
```

*(Simpan baik-baik kedua kode rahasia `JVL-Gate#94xK!7mQ2pW8vR5z` dan `JVL-Boot!73nF@4cH9sT2yL6kM8qZ` di catatan pribadi Anda, atau ganti sedikit huruf/angkanya sesuai selera Anda sebelum di-paste.)*

---

## Langkah 4: Hubungkan ke Proyek `jivplay` & Pasang Secret Aman

Paste satu per satu ke Cloud Shell dan tekan Enter:

```bash
firebase login --no-localhost
```
*(Ikuti link yang muncul -> login Google -> copy kode izin -> paste kembali ke Cloud Shell.)*

Kemudian pilih proyek `jivplay`:

```bash
firebase use jivplay
```

Sekarang masukkan kedua kunci rahasia ke Firebase Secret Manager (tinggal paste lalu saat diminta nilai rahasianya, paste nilai di bawahnya):

```bash
printf "JVL-Gate#94xK!7mQ2pW8vR5z" | firebase functions:secrets:set ADMIN_SECURITY_PASSCODE --data-file=-
printf "JVL-Boot!73nF@4cH9sT2yL6kM8qZ" | firebase functions:secrets:set BOOTSTRAP_SUPER_ADMIN_KEY --data-file=-
```

*(Jika Anda mengganti nilai passcode/bootstrap key pada Langkah 3, samakan juga nilainya di 2 baris perintah di atas.)*

---

## Langkah 5: Install, Build, dan Buat Site Hosting Khusus Admin

Agar URL Admin terpisah dari aplikasi JIVLAY utama, buat site Hosting khusus bernama `jivlay-admin` (atau ganti jika sudah terpakai, misal `jivlay-control`):

```bash
npm install
npm --prefix functions install
npm run build
npm --prefix functions run build
firebase hosting:sites:create jivlay-admin
```

*(Jika `jivlay-admin` sudah dipakai orang lain, ganti misalnya `firebase hosting:sites:create jivlay-admin-panel`, lalu samakan `"site": "jivlay-admin-panel"` di `firebase.json`.)*

---

## Langkah 6: Deploy Sekaligus (Web Admin + Cloud Functions + Security Rules)

Jalankan perintah terakhir ini dan tunggu hingga muncul pesan **`Deploy complete!`**:

```bash
firebase deploy --only hosting,functions,firestore
```

Di bagian akhir output akan tampil URL web admin Anda, misalnya:
**`https://jivlay-admin.web.app`**

---

## Langkah 7: Login Pertama & Aktivasi Super Admin dari Browser HP

1. Buka URL **`https://jivlay-admin.web.app`** di Chrome HP Anda.
2. Login memakai **Email & Password** akun Super Admin yang Anda buat di Firebase Console.
3. Setelah masuk, akan muncul tombol **"Aktivasi Super Admin Pertama"**:
   - Isi **Nama Tampilan** (misal: `Super Admin JIVLAY`).
   - Masukkan **Bootstrap Key**: `JVL-Boot!73nF@4cH9sT2yL6kM8qZ` (atau sesuai yang Anda set di Langkah 4).
   - Tap **Klaim Super Admin**.
4. Layar akan meminta **Security Passcode Internal**:
   - Masukkan: `JVL-Gate#94xK!7mQ2pW8vR5z`
   - Tap **Verifikasi & Buka Control Center**.
5. **Selesai!** Anda kini masuk ke Master Control Center JIVLAY ADMIN dan dapat menambah akun **Security Admin**, **Operational Admin**, **Finance Admin**, serta **Moderator** langsung dari menu **Admin & Moderator**.

---

## Alternatif: Deploy ke Google Cloud Run (Jika Ingin Pakai Container Express)

Jika Anda lebih memilih Cloud Run daripada Firebase Hosting untuk frontend + server gate:

```bash
gcloud config set project jivplay
gcloud builds submit --tag gcr.io/jivplay/jivlay-admin
gcloud run deploy jivlay-admin \
  --image gcr.io/jivplay/jivlay-admin \
  --platform managed \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --set-env-vars ADMIN_SECURITY_PASSCODE="JVL-Gate#94xK!7mQ2pW8vR5z",ADMIN_GATE_PASSCODE="JVL-Gate#94xK!7mQ2pW8vR5z"
```

Tetap deploy Cloud Functions dan Security Rules agar transaksi dompet atomik aktif:

```bash
firebase deploy --only firestore:rules,firestore:indexes,functions
```
