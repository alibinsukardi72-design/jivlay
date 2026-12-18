import { AppLanguage } from '../types/jivlay';

export type LegalPolicyId =
  | 'settings-terms'
  | 'settings-privacy-policy'
  | 'settings-cookies'
  | 'settings-copyright'
  | 'settings-content-policy'
  | 'settings-live-policy'
  | 'settings-market-policy'
  | 'settings-star-policy'
  | 'settings-developer-info';

export interface PolicySectionBlock {
  heading: string;
  body: string;
}

export interface LegalPolicyDocument {
  id: LegalPolicyId;
  version: string;
  effectiveDate: string;
  title: { id: string; en: string };
  subtitle: { id: string; en: string };
  summary: { id: string; en: string };
  sections: { id: PolicySectionBlock[]; en: PolicySectionBlock[] };
}

export const APP_VERSION_INFO = {
  version: '2.4.0',
  buildNumber: '20261209-JVL',
  releaseChannel: 'Production Candidate · Fullscreen Core',
  developerName: 'JIVLO Digital Ecosystem Team',
  supportEmail: 'support@jivlay.app',
  safetyEmail: 'safety@jivlay.app',
  legalEmail: 'legal@jivlay.app',
  jurisdictions: 'Indonesia & International Operational Regions',
};

export const LEGAL_POLICY_DOCUMENTS: Record<LegalPolicyId, LegalPolicyDocument> = {
  'settings-terms': {
    id: 'settings-terms',
    version: 'v2.4 · 2026',
    effectiveDate: '2026-12-01',
    title: { id: 'Ketentuan Layanan (Terms of Service)', en: 'Terms of Service' },
    subtitle: { id: 'Aturan penggunaan resmi ekosistem Jivlo', en: 'Official rules governing use of the Jivlo ecosystem' },
    summary: {
      id: 'Ketentuan Layanan ini mengatur hak, kewajiban, dan batasan tanggung jawab Anda saat mengakses Beranda Sosial, Social Video, Jivlo Market, Jivlo Customer & Rider Mobility, Hadiah Star, serta fitur akun Jivlo.',
      en: 'These Terms of Service govern your rights, obligations, and responsibilities when accessing Jivlo Social Home, Short Video, Jivlo Market, Customer & Rider Mobility, Star Gifts, and account services.',
    },
    sections: {
      id: [
        {
          heading: '1. Kelayakan Akun & Tanggung Jawab Pengguna',
          body: 'Anda harus berusia minimal sesuai batas usia legal di wilayah Anda (atau memiliki persetujuan wali yang sah jika diizinkan hukum setempat) untuk mendaftarkan akun Jivlo. Anda bertanggung jawab penuh atas kerahasiaan kata sandi, kode OTP WhatsApp, serta seluruh aktivitas yang terjadi melalui sesi akun Anda.',
        },
        {
          heading: '2. Ruang Lingkup Layanan Terintegrasi',
          body: 'Jivlo menyediakan layanan terpadu meliputi jejaring sosial Beranda, pemutaran dan unggahan video pendek hingga 60 detik, siaran langsung (LIVE), Jivlo Market, layanan perjalanan & logistik Customer/Rider, serta pemesanan tiket. Pada mode simulasi atau pratinjau lokal, transaksi penandaan demo terisolasi dan tidak memproses penarikan dana nyata.',
        },
        {
          heading: '3. Lisensi Konten Pengguna',
          body: 'Anda tetap memegang kepemilikan penuh atas foto, video, teks, dan daftar produk asli yang Anda unggah. Dengan mempublikasikan konten di ruang publik Jivlo, Anda memberikan izin terbatas kepada Jivlo untuk menyimpan, menampilkan, menyesuaikan ukuran layar, dan mendistribusikan konten tersebut sesuai pengaturan Privasi yang Anda pilih.',
        },
        {
          heading: '4. Kepatuhan Panduan Komunitas & Penegakan Aturan',
          body: 'Seluruh pengguna wajib mematuhi Panduan Komunitas Jivlo (Pasal 1–30). Jivlo berhak melakukan pemeriksaan otomatis AI, peninjauan moderator manusia, penghapusan konten, pembatasan fitur, atau penghentian akun atas pelanggaran serius maupun berulang.',
        },
        {
          heading: '5. Hukum yang Berlaku & Penyelesaian Sengketa',
          body: 'Ketentuan ini ditafsirkan sesuai peraturan perundang-undangan yang berlaku di wilayah operasional utama layanan Jivlo di Indonesia serta memperhatikan ketentuan perlindungan konsumen wajib di yurisdiksi tempat Anda mengakses layanan.',
        },
      ],
      en: [
        {
          heading: '1. Account Eligibility & User Responsibility',
          body: 'You must meet the minimum legal age required in your jurisdiction (or have verifiable guardian consent where permitted by local law) to create a Jivlo account. You are solely responsible for safeguarding your password, WhatsApp OTP codes, and all activity occurring under your authenticated sessions.',
        },
        {
          heading: '2. Scope of Integrated Services',
          body: 'Jivlo offers an integrated ecosystem covering Social Home feeds, short videos up to 60 seconds, LIVE broadcasts, Jivlo Market, Customer & Rider Mobility, and ticket search. In local demonstration or simulation modes, demo transactions remain strictly isolated and do not execute real financial charges.',
        },
        {
          heading: '3. License to User Content',
          body: 'You retain full ownership of original photos, videos, text posts, and Market listings you publish. By posting publicly on Jivlo, you grant Jivlo a limited license to host, render, format, and distribute that content strictly in accordance with your chosen Privacy settings.',
        },
        {
          heading: '4. Community Guidelines Compliance & Enforcement',
          body: 'All users must abide by the Jivlo Community Guidelines (Sections 1–30). Jivlo reserves the right to perform automated AI screening, human moderator review, content takedowns, feature restrictions, or account termination for severe or repeated breaches.',
        },
        {
          heading: '5. Governing Law & Dispute Resolution',
          body: 'These Terms are governed in accordance with applicable laws in Jivlo’s primary Indonesian operational territory while respecting mandatory local consumer protection provisions where the service is accessed.',
        },
      ],
    },
  },
  'settings-privacy-policy': {
    id: 'settings-privacy-policy',
    version: 'v2.4 · 2026',
    effectiveDate: '2026-12-01',
    title: { id: 'Kebijakan Privasi (Privacy Policy)', en: 'Privacy Policy' },
    subtitle: { id: 'Bagaimana Jivlo mengumpulkan, melindungi, dan mengelola data Anda', en: 'How Jivlo collects, safeguards, and handles your personal data' },
    summary: {
      id: 'Kebijakan Privasi ini menjelaskan kategori data yang diproses oleh Jivlo, tujuan penggunaannya, kontrol akses privasi yang tersedia di tangan pengguna, serta mekanisme penghapusan atau pengunduhan data pribadi Anda.',
      en: 'This Privacy Policy explains what categories of data Jivlo processes, why they are processed, the granular privacy controls available to you, and how you can export or permanently delete your account data.',
    },
    sections: {
      id: [
        {
          heading: '1. Data yang Anda Berikan Secara Langsung',
          body: 'Kami menyimpan informasi yang Anda isi saat pendaftaran dan pembaruan profil, termasuk nama tampilan, username, alamat email, nomor WhatsApp/telepon, tanggal lahir, foto profil, unggahan media, serta preferensi pengaturan akun.',
        },
        {
          heading: '2. Data Lokasi & Perangkat untuk Layanan Mobility dan Keamanan',
          body: 'Koordinat GPS perangkat hanya diminta dan digunakan secara aktif saat Anda mengaktifkan fitur lokasi peta Market atau penjemputan/pengantaran Jivlo Mobility. Data identifikasi sesi perangkat digunakan untuk Peringatan Login Baru dan manajemen perangkat aktif.',
        },
        {
          heading: '3. Penegakan Kontrol Privasi Pengguna',
          body: 'Pengaturan Akun Privat, pembatasan siapa yang dapat melihat profil/video/daftar pengikut, pemblokiran akun, pembatasan akun, dan filter kata kunci disembunyikan diterapkan secara langsung pada alur pembacaan feed, pencarian, komentar, dan ruang pesan.',
        },
        {
          heading: '4. Hak Akses, Unduh Data, Nonaktifkan & Hapus Akun',
          body: 'Melalui Pengaturan Akun, Anda dapat mengunduh arsip data pribadi Anda dalam format JSON terstruktur, menonaktifkan akun sementara, atau menghapus akun secara permanen dengan konfirmasi ganda.',
        },
        {
          heading: '5. Keamanan & Penyimpanan Data',
          body: 'Informasi kontak sensitif dipisahkan di jalur akses pemilik akun (private subcollection / row-level security), sedangkan token rahasia pihak ketiga (seperti gateway OTP Fonnte) disimpan hanya di sisi server dan tidak pernah diekspos ke antarmuka klien.',
        },
      ],
      en: [
        {
          heading: '1. Information You Provide Directly',
          body: 'We store data you provide during registration and profile updates, including display name, username, email address, WhatsApp/phone number, date of birth, avatar, uploaded media, and saved account preferences.',
        },
        {
          heading: '2. Location & Device Data for Mobility and Security',
          body: 'Device GPS coordinates are requested and used strictly when engaging Market proximity maps or active Customer/Driver Mobility pickups. Device session identifiers support New Login Alerts and active session management.',
        },
        {
          heading: '3. Active Enforcement of User Privacy Controls',
          body: 'Private Account settings, audience restrictions on profiles/videos/followers, blocked users, restricted accounts, and hidden keywords are actively enforced across feed queries, search results, comment handlers, and direct messaging.',
        },
        {
          heading: '4. Your Rights: Export, Deactivate & Permanent Deletion',
          body: 'Inside Account Settings, you can export a portable JSON copy of your personal data, temporarily deactivate your profile, or permanently delete your account following double confirmation.',
        },
        {
          heading: '5. Data Security & Storage Boundaries',
          body: 'Sensitive contact metadata is isolated behind owner-only access rules, while server-side integration tokens (such as the Fonnte OTP gateway secret) remain strictly confined to server environments.',
        },
      ],
    },
  },
  'settings-cookies': {
    id: 'settings-cookies',
    version: 'v2.4 · 2026',
    effectiveDate: '2026-12-01',
    title: { id: 'Kebijakan Cookie & Penyimpanan Lokal', en: 'Cookie & Local Storage Policy' },
    subtitle: { id: 'Penggunaan penyimpanan lokal, sesi autentikasi, dan cache', en: 'Use of local storage, authentication sessions, and media cache' },
    summary: {
      id: 'Jivlo menggunakan penyimpanan lokal browser (localStorage), penyimpanan sesi, dan cookie teknis minimal untuk menjaga Anda tetap masuk, mengingat bahasa pilihan Anda, dan menghemat penggunaan kuota internet.',
      en: 'Jivlo relies on browser local storage, session tokens, and minimal technical storage to preserve your sign-in session, remember your chosen language and regional formats, and optimize bandwidth consumption.',
    },
    sections: {
      id: [
        {
          heading: '1. Penyimpanan Esensial & Autentikasi',
          body: 'Digunakan untuk menjaga status sesi login Firebase Auth atau sesi demo lokal, perlindungan CSRF pada rute komunikasi, serta pencatatan perangkat terpercaya.',
        },
        {
          heading: '2. Penyimpanan Preferensi & Bahasa',
          body: 'Menyimpan pilihan bahasa (Bahasa Indonesia atau English), zona waktu wilayah, format tanggal/waktu, mode penghemat data, kualitas pemutaran video, serta daftar kata yang disembunyikan secara permanen lintas sesi.',
        },
        {
          heading: '3. Pengelolaan Cache & Penghapusan Data Lokal',
          body: 'Anda dapat meninjau penggunaan ruang penyimpanan dan menghapus cache media sementara kapan saja melalui menu Penyimpanan & Penggunaan Data tanpa menghapus data profil inti Anda.',
        },
      ],
      en: [
        {
          heading: '1. Essential Authentication & Security Storage',
          body: 'Used to maintain active Firebase Auth or local session state, protect request integrity, and track trusted device sessions.',
        },
        {
          heading: '2. Preference & Localization Storage',
          body: 'Persists your selected language (Indonesian or English), regional timezone, date/time formats, data saver toggle, video playback quality, and hidden keywords permanently across reloads and logins.',
        },
        {
          heading: '3. Cache Management & Local Cleanup',
          body: 'You can inspect storage usage breakdown and clear non-essential media cache anytime from Storage & Data Usage without losing core account settings.',
        },
      ],
    },
  },
  'settings-copyright': {
    id: 'settings-copyright',
    version: 'v2.4 · 2026',
    effectiveDate: '2026-12-01',
    title: { id: 'Kebijakan Hak Cipta', en: 'Copyright & IP Policy' },
    subtitle: { id: 'Pelindungan karya kreatif dan prosedur pelaporan pelanggaran', en: 'Protection of creative works and infringement reporting procedure' },
    summary: {
      id: 'Kebijakan Hak Cipta Jivlo melindungi hak kreator konten, musisi, fotografer, serta pemilik merek dagang di seluruh layanan unggahan sosial, video pendek, dan Jivlo Market.',
      en: 'Jivlo’s Copyright Policy protects content creators, musicians, photographers, and brand owners across social posts, short videos, and Jivlo Market.',
    },
    sections: {
      id: [
        {
          heading: '1. Kepemilikan Karya & Penggunaan Berizin',
          body: 'Pengguna hanya diperbolehkan mengunggah media yang mereka buat sendiri atau yang memiliki lisensi penggunaan yang sah. Karya berhak cipta milik orang lain tidak boleh diklaim sebagai karya pribadi.',
        },
        {
          heading: '2. Pengajuan Laporan Pelanggaran Hak Cipta',
          body: 'Pemegang hak cipta atau perwakilan resminya dapat mengajukan laporan melalui kategori "Pelanggaran hak cipta" pada Pusat Pelaporan & Moderasi Jivlo dengan menyebutkan tautan/judul konten serta bukti kepemilikan.',
        },
        {
          heading: '3. Mekanisme Sanggahan & Pemulihan (Counter-Notice)',
          body: 'Jika pengguna meyakini kontennya diturunkan akibat kekeliruan identifikasi atau memiliki lisensi resmi/penggunaan wajar, pengguna dapat mengajukan banding melalui Sistem Moderasi Jivlo.',
        },
      ],
      en: [
        {
          heading: '1. Original Authorship & Licensed Use',
          body: 'Users may only upload media they personally created or hold valid rights to distribute. Third-party copyrighted works may never be claimed as original personal creations.',
        },
        {
          heading: '2. Submitting a Copyright Infringement Claim',
          body: 'Rights holders or authorized agents may submit takedown claims via the "Copyright infringement" category in Jivlo’s Moderation & Reporting Center, identifying the disputed item and ownership basis.',
        },
        {
          heading: '3. Counter-Notice & Restoration Appeals',
          body: 'Creators who believe content was removed in error or under valid license/fair use exceptions may submit a formal restoration appeal through the Moderation Center.',
        },
      ],
    },
  },
  'settings-content-policy': {
    id: 'settings-content-policy',
    version: 'v2.4 · 2026',
    effectiveDate: '2026-12-01',
    title: { id: 'Kebijakan Konten', en: 'Content Policy' },
    subtitle: { id: 'Standar kualitas, keaslian, dan filter konten Jivlo', en: 'Quality standards, authenticity, and content filtering on Jivlo' },
    summary: {
      id: 'Kebijakan Konten mengatur distribusi konten Beranda dan Video Pendek maksimal 60 detik, pelabelan media AI, serta alat kontrol audiens yang dapat diatur sendiri oleh pengguna.',
      en: 'The Content Policy defines distribution rules for Home posts and 60-second Short Videos, synthetic AI labeling, and user-controlled feed filtering.',
    },
    sections: {
      id: [
        {
          heading: '1. Kelayakan Rekomendasi Feed "Untuk Anda"',
          body: 'Konten yang masuk ke umpan rekomendasi harus mematuhi Panduan Komunitas, berdurasi ringkas (maksimal 60 detik untuk Video Pendek), dan bebas dari judul umpan klik palsu atau manipulasi interaksi.',
        },
        {
          heading: '2. Transparansi Media AI & Konten Sensitif',
          body: 'Konten sintetis realistis wajib disertai keterangan yang jelas. Pengguna juga dapat mengaktifkan Filter Konten Ketat dan Kata-Kata yang Disembunyikan pada menu Preferensi Konten.',
        },
        {
          heading: '3. Kontrol Duet, Remix & Unduhan',
          body: 'Kreator berhak menentukan apakah video mereka dapat ditonton publik, hanya pengikut, diunduh, atau digunakan ulang melalui pengaturan Privasi yang berlaku secara menyeluruh.',
        },
      ],
      en: [
        {
          heading: '1. Eligibility for "For You" Recommendations',
          body: 'Recommended feed items must satisfy Community Guidelines, adhere to the 60-second short video limit, and avoid deceptive clickbait or artificial engagement tactics.',
        },
        {
          heading: '2. AI Media Transparency & Sensitive Filters',
          body: 'Realistic synthetic media requires clear disclosure. Viewers may also enable Strict Content Filtering and Hidden Keywords inside Content Preferences.',
        },
        {
          heading: '3. Duet, Reuse & Download Controls',
          body: 'Creators retain authority over who can watch, download, or reuse their videos through actively enforced Privacy controls.',
        },
      ],
    },
  },
  'settings-live-policy': {
    id: 'settings-live-policy',
    version: 'v2.4 · 2026',
    effectiveDate: '2026-12-01',
    title: { id: 'Kebijakan Siaran Langsung (LIVE Policy)', en: 'LIVE Streaming Policy' },
    subtitle: { id: 'Persyaratan siaran langsung yang aman dan bertanggung jawab', en: 'Requirements for safe and responsible live broadcasting' },
    summary: {
      id: 'Kebijakan LIVE mengatur tata cara penyiaran waktu nyata, keselamatan selama mengudara, interaksi obrolan LIVE, serta kewenangan pemutusan otomatis bila terjadi pelanggaran.',
      en: 'The LIVE Policy outlines real-time broadcasting conduct, on-air physical safety, live chat moderation, and automated stream termination rules.',
    },
    sections: {
      id: [
        {
          heading: '1. Kelayakan Penyelenggara LIVE',
          body: 'Fitur LIVE diperuntukkan bagi akun dengan catatan kepatuhan komunitas yang baik serta mematuhi batas usia kelayakan layanan siaran langsung.',
        },
        {
          heading: '2. Keselamatan Saat Mengudara',
          body: 'Dilarang melakukan siaran langsung sambil mengemudikan kendaraan bermotor, melakukan tantangan berbahaya, atau menyiarkan dari area terlarang yang membahayakan diri maupun orang lain.',
        },
        {
          heading: '3. Moderasi Obrolan & Pemutusan Siaran',
          body: 'Sistem pemeriksaan AI dan moderator dapat memutus siaran LIVE secara seketika jika terdeteksi kekerasan, konten seksual, penipuan, atau ancaman keselamatan.',
        },
      ],
      en: [
        {
          heading: '1. Host Eligibility',
          body: 'LIVE broadcasting privileges require good community standing and compliance with minimum legal age rules.',
        },
        {
          heading: '2. Physical Safety While Streaming',
          body: 'Hosting a live broadcast while operating a moving vehicle, performing dangerous stunts, or filming in restricted hazard zones is strictly prohibited.',
        },
        {
          heading: '3. Chat Moderation & Stream Termination',
          body: 'Automated AI checks and human moderators may terminate a live broadcast immediately upon detecting violence, prohibited sexual content, scams, or imminent safety threats.',
        },
      ],
    },
  },
  'settings-market-policy': {
    id: 'settings-market-policy',
    version: 'v2.4 · 2026',
    effectiveDate: '2026-12-01',
    title: { id: 'Kebijakan Jivlo Market', en: 'Jivlo Market Policy' },
    subtitle: { id: 'Standar listing produk, keaslian barang, dan keamanan transaksi', en: 'Product listing standards, authenticity, and buyer-seller safety' },
    summary: {
      id: 'Kebijakan Jivlo Market memastikan setiap daftar produk memiliki deskripsi akurat, foto asli hingga 5 gambar, lokasi perkiraan yang jujur, serta bebas dari barang terlarang maupun penipuan harga.',
      en: 'Jivlo Market Policy ensures every product listing contains accurate descriptions, genuine photos (up to 5 images), honest area locations, and zero counterfeit or illegal items.',
    },
    sections: {
      id: [
        {
          heading: '1. Akurasi Iklan & Foto Produk',
          body: 'Setiap penjual wajib menampilkan foto asli barang yang ditawarkan, kondisi sebenarnya (Baru, Bekas Seperti Baru, atau Bekas Layak), dan harga total yang wajar tanpa tarif tersembunyi.',
        },
        {
          heading: '2. Barang yang Dilarang Keras',
          body: 'Narkotika, senjata, bahan berbahaya, barang bajakan/tiruan bermerek, obat tanpa izin edar, satwa dilindungi, dan data pribadi pihak ketiga dilarang tampil di Market.',
        },
        {
          heading: '3. Perlindungan Lokasi & Pengiriman',
          body: 'Peta Market menampilkan area perkiraan untuk melindungi privasi alamat lengkap penjual sampai kesepakatan pengiriman tercapai.',
        },
      ],
      en: [
        {
          heading: '1. Listing Accuracy & Genuine Photos',
          body: 'Sellers must upload authentic photos of the listed item, disclose its true condition accurately, and display transparent pricing without hidden surcharges.',
        },
        {
          heading: '2. Strictly Prohibited Goods',
          body: 'Narcotics, weapons, hazardous materials, counterfeit branded goods, unapproved medicines, endangered wildlife, and third-party personal data are strictly banned from Market.',
        },
        {
          heading: '3. Area Privacy & Delivery Safety',
          body: 'Market maps display approximate areas to protect seller home privacy until legitimate delivery coordination occurs.',
        },
      ],
    },
  },
  'settings-star-policy': {
    id: 'settings-star-policy',
    version: 'v2.4 · 2026',
    effectiveDate: '2026-12-01',
    title: { id: 'Kebijakan Star dan Hadiah Virtual', en: 'Star & Virtual Gifts Policy' },
    subtitle: { id: 'Aturan apresiasi kreator, kelayakan hadiah, dan pencegahan penyalahgunaan', en: 'Creator appreciation rules, gift eligibility, and anti-abuse safeguards' },
    summary: {
      id: 'Kebijakan Star menjelaskan cara kerja hadiah virtual bagi kreator Jivlo, batas kelayakan penerimaan, serta larangan tegas terhadap penipuan undian atau transaksi terlarang.',
      en: 'The Star Policy defines how virtual gifting supports Jivlo creators, eligibility boundaries, and strict prohibitions against lottery scams or unauthorized transactions.',
    },
    sections: {
      id: [
        {
          heading: '1. Sifat Sukarela Hadiah Star',
          body: 'Pengiriman Star merupakan bentuk dukungan sukarela dari penonton kepada kreator dan tidak dapat digunakan sebagai alat tukar uang tunai ilegal maupun pembelian barang terlarang.',
        },
        {
          heading: '2. Pencegahan Eksploitasi & Manipulasi',
          body: 'Kreator dilarang menjanjikan imbalan finansial palsu, skema undian ilegal, atau memaksa pengguna di bawah umur untuk mengirimkan hadiah virtual.',
        },
        {
          heading: '3. Peninjauan & Penahanan Kepatuhan',
          body: 'Jivlo berhak menunda atau membatalkan kredit Star apabila transaksi terbukti berasal dari kartu curian, akun bot, atau pelanggaran Panduan Komunitas.',
        },
      ],
      en: [
        {
          heading: '1. Voluntary Nature of Star Gifts',
          body: 'Sending Stars is a voluntary token of creator support and may not function as unregulated cash exchange or payment for prohibited goods.',
        },
        {
          heading: '2. Anti-Exploitation & Manipulation Safeguards',
          body: 'Creators must never promise fraudulent financial returns, conduct unlicensed raffles, or pressure minors into sending virtual gifts.',
        },
        {
          heading: '3. Compliance Reviews & Holds',
          body: 'Jivlo may freeze or reverse Star credits tied to stolen payment methods, bot rings, or Community Guideline violations.',
        },
      ],
    },
  },
  'settings-developer-info': {
    id: 'settings-developer-info',
    version: APP_VERSION_INFO.version,
    effectiveDate: '2026-12-09',
    title: { id: 'Informasi Pengembang & Versi Aplikasi', en: 'Developer Information & App Version' },
    subtitle: { id: 'Identitas resmi rilis Jivlo Super App', en: 'Official release identity of the Jivlo Super App' },
    summary: {
      id: 'Informasi teknis, kontak resmi tim pengembang Jivlo, arsitektur pemisahan data operasional, serta rincian versi rilis aktif aplikasi.',
      en: 'Technical release notes, official Jivlo developer contacts, data-isolation architecture details, and current application build version.',
    },
    sections: {
      id: [
        {
          heading: '1. Identitas Pengembang & Kontak Resmi',
          body: `Dikembangkan oleh ${APP_VERSION_INFO.developerName}. Dukungan pengguna: ${APP_VERSION_INFO.supportEmail} · Tim Keselamatan & Moderasi: ${APP_VERSION_INFO.safetyEmail} · Korespondensi Hukum: ${APP_VERSION_INFO.legalEmail}.`,
        },
        {
          heading: '2. Informasi Versi & Build Aplikasi',
          body: `Versi Rilis: ${APP_VERSION_INFO.version} (${APP_VERSION_INFO.buildNumber}) · Saluran: ${APP_VERSION_INFO.releaseChannel} · Cakupan Wilayah: ${APP_VERSION_INFO.jurisdictions}.`,
        },
        {
          heading: '3. Standar Keamanan & Lisensi Perangkat Lunak',
          body: 'Mengintegrasikan antarmuka fullscreen responsif, autentikasi Firebase (Email & Google), verifikasi OTP WhatsApp via gateway server Fonnte, pemisahan skema Customer/Driver Mobility, serta sistem moderasi tiga lapis.',
        },
      ],
      en: [
        {
          heading: '1. Developer Identity & Official Contacts',
          body: `Built by ${APP_VERSION_INFO.developerName}. User Support: ${APP_VERSION_INFO.supportEmail} · Safety & Moderation Desk: ${APP_VERSION_INFO.safetyEmail} · Legal Inquiries: ${APP_VERSION_INFO.legalEmail}.`,
        },
        {
          heading: '2. Application Version & Build Metadata',
          body: `Release Version: ${APP_VERSION_INFO.version} (${APP_VERSION_INFO.buildNumber}) · Channel: ${APP_VERSION_INFO.releaseChannel} · Scope: ${APP_VERSION_INFO.jurisdictions}.`,
        },
        {
          heading: '3. Security Architecture & Licensing',
          body: 'Integrates responsive fullscreen UI, Firebase Auth (Email & Google), server-side Fonnte WhatsApp OTP verification, strict Customer/Driver Mobility isolation, and three-layer moderation.',
        },
      ],
    },
  },
};

export interface HelpGuideItem {
  id: string;
  title: { id: string; en: string };
  summary: { id: string; en: string };
  steps: { id: string[]; en: string[] };
}

export const HELP_CENTER_GUIDES: HelpGuideItem[] = [
  {
    id: 'faq',
    title: { id: 'Pertanyaan Umum (FAQ)', en: 'Frequently Asked Questions (FAQ)' },
    summary: {
      id: 'Jawaban cepat atas pertanyaan paling sering mengenai akun, privasi, unggahan video, dan perjalanan Jivlo.',
      en: 'Quick answers to the most common questions about accounts, privacy, video uploads, and Jivlo Mobility.',
    },
    steps: {
      id: [
        'Apakah pengaturan Privasi langsung memengaruhi feed dan chat? Ya, memblokir akun, mengaktifkan Akun Privat, atau menyembunyikan kata kunci langsung menyaring feed, komentar, dan akses pesan.',
        'Apakah preferensi Bahasa & Wilayah tersimpan saat login ulang? Ya, seluruh preferensi disimpan permanen per akun.',
        'Bagaimana cara menghubungi dukungan resmi? Gunakan tombol "Hubungi Dukungan" atau "Laporkan Masalah" di bawah.',
      ],
      en: [
        'Do Privacy settings actively affect feeds and chats? Yes, blocking users, enabling Private Account, or hiding keywords actively filters feeds, comments, and messaging.',
        'Do Language & Region settings persist across logins? Yes, all preferences are persisted per account.',
        'How can I contact official support? Use the "Contact Support" or "Report a Problem" section below.',
      ],
    },
  },
  {
    id: 'use-jivlo',
    title: { id: 'Cara Menggunakan Jivlo', en: 'How to Use Jivlo' },
    summary: {
      id: 'Panduan lengkap menavigasi 5 tab utama: Beranda, Customer, Video, Rider, dan Profil.',
      en: 'Complete overview for navigating all 5 core tabs: Home, Customer, Video, Rider, and Profile.',
    },
    steps: {
      id: [
        'Beranda (Home): Baca unggahan teman, ketuk "Apa yang sedang kamu pikirkan?" untuk membuat postingan teks/foto/video/kamera/lokasi, atau ketuk ikon ☰ di pojok kanan atas untuk Pusat Pengaturan.',
        'Customer: Pesan ojek motor, mobil, makanan (Food), kurir logistik, serta tiket bus, kereta, dan pesawat.',
        'Video: Geser vertikal untuk menikmati video pendek hingga 60 detik atau unggah klip kreatif Anda.',
        'Rider: Kelola mode Mitra Pengemudi (Driver Dashboard, Pesanan Masuk, Navigasi Aktif, Pendapatan) serta akses pemesanan Tiket.',
      ],
      en: [
        'Home: Browse social posts, tap "What\'s on your mind?" to compose text/photo/video/camera/location posts, or tap the ☰ icon at top-right for Settings Center.',
        'Customer: Book motorbike/car rides, Jivlo Food, logistics couriers, plus bus, train, and flight tickets.',
        'Video: Swipe vertically through short videos up to 60 seconds or upload your own.',
        'Rider: Access Driver partner operations (Dashboard, Incoming Orders, Active Trip, Earnings) and Ticket booking.',
      ],
    },
  },
  {
    id: 'upload-video',
    title: { id: 'Panduan Unggah Video', en: 'Video Upload Guide' },
    summary: {
      id: 'Langkah merekam atau mengunggah video pendek maksimal 60 detik dengan kontrol privasi.',
      en: 'Steps to record or publish short videos up to 60 seconds with audience privacy controls.',
    },
    steps: {
      id: [
        'Dari Beranda, ketuk kolom buat postingan lalu pilih Kamera untuk merekam langsung menggunakan kamera bawaan perangkat, atau pilih Video di tab Video (+).',
        'Periksa hasil rekaman melalui pratinjau (Gunakan / Ulangi) dan pastikan durasi tidak melebihi 60 detik.',
        'Tambahkan judul, deskripsi, audio, serta pilih tingkat privasi video sebelum menekan Publikasikan.',
      ],
      en: [
        'From Home, open the composer and choose Camera to record directly via your device camera, or use (+) inside the Video tab.',
        'Review your clip in preview (Use / Retake) and keep duration within the 60-second limit.',
        'Add title, caption, audio tag, and choose your video privacy visibility before publishing.',
      ],
    },
  },
  {
    id: 'live-guide',
    title: { id: 'Panduan Siaran Langsung (LIVE)', en: 'LIVE Streaming Guide' },
    summary: {
      id: 'Persiapan siaran langsung yang lancar, aman, dan patuh terhadap Kebijakan LIVE Jivlo.',
      en: 'How to prepare a smooth, safe live stream that complies with Jivlo LIVE Policy.',
    },
    steps: {
      id: [
        'Pastikan akun Anda berstatus baik tanpa penangguhan aktif serta gunakan koneksi Wi-Fi atau seluler yang stabil.',
        'Dilarang keras melakukan siaran langsung sambil berkendara di jalan raya.',
        'Atur Notifikasi LIVE serta filter kata tersembunyi sebelum mulai berinteraksi dengan penonton.',
      ],
      en: [
        'Verify your account is in good standing without active restrictions and use a stable Wi-Fi or cellular connection.',
        'Never host a LIVE broadcast while driving a vehicle on public roads.',
        'Configure LIVE notifications and hidden keyword filters before engaging viewers.',
      ],
    },
  },
  {
    id: 'star-guide',
    title: { id: 'Panduan Star dan Hadiah Virtual', en: 'Star & Virtual Gifts Guide' },
    summary: {
      id: 'Cara mengirim dan mengelola notifikasi hadiah Star dengan aman di Jivlo.',
      en: 'How to send Star gifts and manage Star notifications safely on Jivlo.',
    },
    steps: {
      id: [
        'Hadiah Star diberikan secara sukarela sebagai bentuk dukungan kreator selama konten atau LIVE.',
        'Aktifkan atau nonaktifkan pemberitahuan Hadiah Star kapan saja di Pusat Pengaturan → Notifikasi.',
        'Laporkan akun yang memaksa atau menipu menggunakan iming-iming Star palsu melalui Pusat Pelaporan.',
      ],
      en: [
        'Star gifts are sent voluntarily to appreciate creators during videos or LIVE broadcasts.',
        'Toggle Star Gift notifications anytime in Settings Center → Notifications.',
        'Report any account running fake Star giveaways or coerced gifting via the Reporting Center.',
      ],
    },
  },
  {
    id: 'market-guide',
    title: { id: 'Panduan Jivlo Market', en: 'Jivlo Market Guide' },
    summary: {
      id: 'Tips memasang iklan hingga 5 foto, menyaring lokasi produk, dan bertransaksi secara aman.',
      en: 'How to list products with up to 5 photos, filter by location, and trade safely.',
    },
    steps: {
      id: [
        'Gunakan hingga 5 foto asli dengan pencahayaan jelas serta sebutkan kondisi produk yang jujur.',
        'Manfaatkan filter lokasi atau peta Market untuk menemukan penjual terpercaya di sekitar wilayah Anda.',
        'Gunakan obrolan internal Jivlo Market dan simpan bukti percakapan apabila memerlukan bantuan moderasi.',
      ],
      en: [
        'Upload up to 5 clear authentic photos and disclose true product condition.',
        'Use location filters or the Market map to browse nearby verified listings.',
        'Keep communications inside Jivlo Market chat in case moderation assistance is needed later.',
      ],
    },
  },
  {
    id: 'account-guide',
    title: { id: 'Panduan Akun, Privasi & Keamanan', en: 'Account, Privacy & Security Guide' },
    summary: {
      id: 'Cara mengamankan akun dengan 2FA, mengelola perangkat, mengunduh data, atau menghapus akun.',
      en: 'How to protect your account with 2FA, manage devices, export personal data, or delete your account.',
    },
    steps: {
      id: [
        'Buka Pusat Pengaturan → Keamanan untuk mengaktifkan Autentikasi Dua Faktor (2FA) dan Peringatan Login Baru.',
        'Gunakan "Pemeriksaan Keamanan" untuk melihat skor perlindungan akun Anda dan memperbaiki celah dalam 1 klik.',
        'Buka Pengaturan Akun untuk mengunduh salinan data pribadi (JSON), menonaktifkan akun sementara, atau menghapus akun permanen.',
      ],
      en: [
        'Open Settings Center → Security to turn on Two-Factor Authentication (2FA) and New Login Alerts.',
        'Run the interactive "Security Checkup" to inspect your protection score and fix gaps in one tap.',
        'Visit Account Settings to export your personal data (JSON), temporarily deactivate, or permanently delete your account.',
      ],
    },
  },
  {
    id: 'troubleshooting',
    title: { id: 'Pemecahan Masalah (Troubleshooting)', en: 'Troubleshooting Guide' },
    summary: {
      id: 'Solusi cepat bila video lambat dimuat, izin kamera/GPS ditolak, atau cache penuh.',
      en: 'Fast fixes if videos buffer slowly, camera/GPS permissions are blocked, or cache fills up.',
    },
    steps: {
      id: [
        'Video lambat / kuota boros: Buka Penyimpanan & Penggunaan Data lalu aktifkan Penghemat Data atau pilih kualitas Hemat Data.',
        'Kamera / GPS tidak muncul: Pastikan izin Kamera dan Lokasi pada browser atau sistem Android/iOS sudah disetujui, lalu tekan Coba Lagi.',
        'Aplikasi terasa berat: Buka Penyimpanan & Penggunaan Data dan jalankan "Hapus Cache" untuk membersihkan media sementara.',
      ],
      en: [
        'Slow playback / high data usage: Open Storage & Data Usage and enable Data Saver or switch quality to Data Saver.',
        'Camera / GPS unavailable: Allow Camera and Location permissions in your browser or Android/iOS device settings, then retry.',
        'App feels sluggish: Visit Storage & Data Usage and run "Clear Cache" to flush temporary cached thumbnails and buffers.',
      ],
    },
  },
];

export function pickPolicyText(docLangObj: { id: string; en: string }, lang: AppLanguage): string {
  return lang === 'en' ? docLangObj.en : docLangObj.id;
}
