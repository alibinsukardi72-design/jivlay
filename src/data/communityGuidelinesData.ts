import { AppLanguage } from '../types/jivlay';

export interface CommunityGuidelineSection {
  number: number;
  category: 'safety' | 'integrity' | 'content' | 'commerce' | 'governance';
  title: { id: string; en: string };
  explanation: { id: string; en: string };
  allowedExamples: { id: string[]; en: string[] };
  prohibitedExamples: { id: string[]; en: string[] };
  enforcementActions: { id: string[]; en: string[] };
}

export const COMMUNITY_GUIDELINES_SECTIONS: CommunityGuidelineSection[] = [
  {
    number: 1,
    category: 'governance',
    title: {
      id: '1. Tujuan dan Prinsip Komunitas Jivlo',
      en: '1. Purpose and Core Principles of the Jivlo Community',
    },
    explanation: {
      id: 'Panduan Komunitas Jivlo menetapkan standar perilaku yang berlaku bagi seluruh pengguna, kreator, pengemudi, penjual, dan pembeli di semua layanan Jivlo secara global. Prinsip utama kami mencakup keselamatan manusia, keaslian interaksi, kebebasan berekspresi yang bertanggung jawab, serta perdagangan yang adil dan transparan.',
      en: 'The Jivlo Community Guidelines establish behavioral standards applicable to every user, creator, driver, seller, and buyer across all Jivlo services globally. Our core principles prioritize human safety, authentic interaction, responsible expression, and fair, transparent commerce.',
    },
    allowedExamples: {
      id: [
        'Berbagi karya kreatif, cerita perjalanan, ulasan produk jujur, serta diskusi lintas budaya yang saling menghargai.',
        'Memberikan kritik konstruktif terhadap ide atau layanan tanpa menyerang martabat pribadi seseorang.',
      ],
      en: [
        'Sharing creative works, travel stories, honest product reviews, and respectful cross-cultural discussions.',
        'Providing constructive criticism about ideas or services without attacking personal dignity.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Memanfaatkan ruang publik Jivlo untuk mengintimidasi, menipu, atau membahayakan pengguna lain.',
        'Menyalahgunakan fitur siaran langsung, Market, atau Mobility di luar aturan keamanan komunitas.',
      ],
      en: [
        'Using Jivlo public spaces to intimidate, defraud, or endanger other users.',
        'Abusing live streaming, Market, or Mobility features outside community safety boundaries.',
      ],
    },
    enforcementActions: {
      id: [
        'Peninjauan konten oleh AI otomatis dan moderator manusia.',
        'Peringatan edukatif hingga penghapusan konten apabila melanggar prinsip komunitas.',
      ],
      en: [
        'Automated AI and human moderator content review.',
        'Educational warnings up to content removal when community principles are breached.',
      ],
    },
  },
  {
    number: 2,
    category: 'safety',
    title: {
      id: '2. Keselamatan Pengguna',
      en: '2. User Safety',
    },
    explanation: {
      id: 'Keselamatan fisik maupun digital pengguna adalah prioritas tertinggi Jivlo, baik dalam interaksi sosial, pengiriman paket, perjalanan Mobility, maupun transaksi Market. Kami melarang keras konten atau tindakan apa pun yang menciptakan risiko cedera nyata, penguntitan, atau ancaman keamanan.',
      en: 'Physical and digital user safety is Jivlo’s highest priority across social interactions, courier deliveries, Mobility rides, and Market transactions. We strictly prohibit any content or conduct that creates a risk of real-world harm, stalking, or security threats.',
    },
    allowedExamples: {
      id: [
        'Berbagi tips keselamatan berkendara, panduan keamanan transaksi tatap muka, dan peringatan cuaca lokal.',
        'Menggunakan fitur pelaporan atau tombol darurat saat menemukan kondisi tidak aman.',
      ],
      en: [
        'Sharing road safety tips, safe in-person transaction guides, and local weather advisories.',
        'Using reporting features or emergency tools when encountering unsafe situations.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengajak pertemuan tatap muka untuk menjebak atau mengancam pihak lain.',
        'Membagikan instruksi yang membahayakan keselamatan penumpang, pengemudi, atau publik.',
      ],
      en: [
        'Arranging in-person meetups to ambush, coerce, or threaten another person.',
        'Sharing instructions that endanger passengers, drivers, or the general public.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan konten secara langsung dan pembekuan sementara akses perjalanan atau pesan.',
        'Pemblokiran permanen akun dan eskalasi kepada pihak berwenang jika terdapat ancaman nyata.',
      ],
      en: [
        'Immediate content removal and temporary freeze on ride or messaging access.',
        'Permanent account ban and escalation to law enforcement where credible threats exist.',
      ],
    },
  },
  {
    number: 3,
    category: 'safety',
    title: {
      id: '3. Larangan Kekerasan dan Ancaman',
      en: '3. Prohibition of Violence and Threats',
    },
    explanation: {
      id: 'Jivlo melarang segala bentuk ancaman kekerasan, penghasutan untuk menyerang individu atau kelompok, pemujaan terhadap organisasi teroris atau kriminal berbahaya, serta penyebaran konten kekerasan grafis yang tidak memiliki konteks edukatif atau jurnalistik yang sah.',
      en: 'Jivlo prohibits all threats of violence, incitement to attack individuals or groups, glorification of violent extremist or criminal organizations, and distribution of graphic violence lacking legitimate educational or journalistic context.',
    },
    allowedExamples: {
      id: [
        'Pelaporan berita mengenai keamanan publik tanpa menampilkan adegan penyiksaan eksplisit.',
        'Video aksi olahraga bela diri resmi atau adegan film fiksi yang jelas bertanda hiburan.',
      ],
      en: [
        'News reporting on public safety events without showing explicit gore or torture.',
        'Official martial arts sports clips or clearly staged fictional action sequences.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengancam akan melukai seseorang melalui komentar, video, atau obrolan pribadi.',
        'Menayangkan video perkelahian jalanan yang mendorong penyerangan atau penyiksaan hewan.',
      ],
      en: [
        'Threatening to injure someone via comments, videos, or private messages.',
        'Posting street-fight videos that encourage assault or depict animal cruelty.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan segera seluruh konten kekerasan dan penonaktifan akun tanpa toleransi untuk ancaman serius.',
        'Pelaporan insiden ke tim keselamatan internal dan otoritas hukum terkait bila diperlukan.',
      ],
      en: [
        'Immediate removal of violent content and zero-tolerance account termination for credible threats.',
        'Escalation to internal safety teams and relevant authorities when required.',
      ],
    },
  },
  {
    number: 4,
    category: 'safety',
    title: {
      id: '4. Larangan Perundungan, Penghinaan, dan Pelecehan',
      en: '4. Prohibition of Bullying, Insults, and Harassment',
    },
    explanation: {
      id: 'Setiap pengguna berhak berinteraksi di Jivlo tanpa mengalami perundungan siber, intimidasi berulang, penghinaan penampilan fisik, pengancaman penyebaran aib, atau serangan terkoordinasi terhadap kreator, penjual, maupun pengemudi.',
      en: 'Every user deserves to participate on Jivlo free from cyberbullying, repeated intimidation, body-shaming insults, extortionate exposure threats, or coordinated harassment campaigns against creators, sellers, or drivers.',
    },
    allowedExamples: {
      id: [
        'Ulasan jujur berbasis pengalaman nyata mengenai kualitas produk atau ketepatan waktu pengiriman.',
        'Diskusi publik mengenai isu sosial dengan argumen sopan tanpa kata-kata merendahkan.',
      ],
      en: [
        'Honest, experience-based reviews regarding product quality or delivery punctuality.',
        'Public debate on social topics using respectful arguments without demeaning slurs.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengirim komentar makian berulang ke unggahan seseorang atau mengajak pengikut untuk menyerang akun lain.',
        'Menghina kondisi fisik, disabilitas, atau latar belakang ekonomi pengguna lain untuk mempermalukannya.',
      ],
      en: [
        'Sending repeated abusive comments to a user’s posts or rallying followers to brigade another account.',
        'Mocking someone’s physical appearance, disability, or financial status to humiliate them.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan komentar/postingan pelecehan dan pembatasan fitur komentar atau pesan pribadi.',
        'Penangguhan akun sementara hingga pemblokiran permanen atas pelecehan berulang.',
      ],
      en: [
        'Removal of harassing comments/posts and restriction of commenting or direct messaging.',
        'Temporary suspension up to permanent ban for repeated harassment.',
      ],
    },
  },
  {
    number: 5,
    category: 'safety',
    title: {
      id: '5. Larangan Ujaran Kebencian dan Diskriminasi',
      en: '5. Prohibition of Hate Speech and Discrimination',
    },
    explanation: {
      id: 'Jivlo melarang segala konten yang menyerang, merendahkan, atau menghasut kebencian serta diskriminasi berdasarkan ras, etnis, kebangsaan, agama, kasta, orientasi seksual, identitas gender, usia, maupun disabilitas.',
      en: 'Jivlo prohibits content that attacks, dehumanizes, or incites hatred or discrimination based on race, ethnicity, nationality, religion, caste, sexual orientation, gender identity, age, or disability.',
    },
    allowedExamples: {
      id: [
        'Konten edukasi budaya, sejarah, atau dialog lintas agama yang mempromosikan pemahaman bersama.',
        'Kampanye kesadaran anti-diskriminasi yang mengutamakan kesetaraan dan penghormatan.',
      ],
      en: [
        'Cultural education, historical context, or interfaith dialogue promoting mutual understanding.',
        'Anti-discrimination awareness campaigns advocating equality and mutual respect.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menggunakan kata-kata kebencian, stereotip merendahkan, atau simbol supremasi untuk menyerang kelompok tertentu.',
        'Menolak layanan atau menghina pelanggan/pengemudi berdasarkan suku atau keyakinan mereka.',
      ],
      en: [
        'Using slurs, dehumanizing stereotypes, or supremacist symbols to attack protected groups.',
        'Refusing service or insulting customers/drivers based on their ethnicity or beliefs.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan konten ujaran kebencian serta pembatasan jangkauan distribusi algoritma.',
        'Peringatan keras, penangguhan akses LIVE/upload, atau pemutusan akun permanen.',
      ],
      en: [
        'Removal of hate speech content and immediate suppression from recommendation feeds.',
        'Formal strikes, LIVE/upload suspension, or permanent account termination.',
      ],
    },
  },
  {
    number: 6,
    category: 'safety',
    title: {
      id: '6. Perlindungan Anak dan Pengguna di Bawah Umur',
      en: '6. Child Safety and Protection of Minors',
    },
    explanation: {
      id: 'Jivlo menerapkan kebijakan nol toleransi terhadap segala bentuk eksploitasi, seksualisasi, penipuan, maupun pembahayaan terhadap anak-anak dan pengguna di bawah umur. Layanan transaksi berisiko serta fitur keuangan hanya dapat digunakan oleh pengguna yang memenuhi syarat usia hukum yang berlaku.',
      en: 'Jivlo enforces a strict zero-tolerance policy against any exploitation, sexualization, grooming, or endangerment of minors. Financial and high-risk service features are restricted strictly to users meeting applicable legal age thresholds.',
    },
    allowedExamples: {
      id: [
        'Konten edukasi keluarga, kreativitas anak yang aman di bawah pengawasan orang tua, dan materi pendidikan.',
        'Berbagi momen kebersamaan keluarga yang sopan tanpa menampilkan informasi sensitif lokasi anak.',
      ],
      en: [
        'Family education content, safe parent-supervised youth creativity, and learning materials.',
        'Sharing respectful family moments without exposing sensitive location details of minors.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Segala materi eksploitasi seksual anak (CSAM/CSAE), rayuan predator (grooming), atau komentar bernuansa seksual terhadap anak.',
        'Menampilkan anak melakukan aksi berbahaya atau mengekspos identitas sekolah/alamat rumah anak secara publik.',
      ],
      en: [
        'Any child sexual abuse or exploitation material (CSAM/CSAE), grooming, or sexualized remarks toward minors.',
        'Featuring minors in dangerous stunts or exposing a child’s school or home address publicly.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan konten seketika dan pemblokiran permanen seluruh akun serta perangkat terkait.',
        'Pelaporan wajib kepada lembaga perlindungan anak internasional dan penegak hukum yang berwenang.',
      ],
      en: [
        'Immediate content eradication and permanent termination of all associated accounts and devices.',
        'Mandatory reporting to international child protection agencies and law enforcement authorities.',
      ],
    },
  },
  {
    number: 7,
    category: 'safety',
    title: {
      id: '7. Larangan Eksploitasi dan Pelecehan Seksual',
      en: '7. Prohibition of Sexual Exploitation and Harassment',
    },
    explanation: {
      id: 'Kami melarang keras pemaksaan seksual, pemerasan intim (sextortion), penyebaran gambar intim non-konsensual, permintaan konten seksual tidak diinginkan, maupun perdagangan jasa seksual di seluruh ekosistem Jivlo.',
      en: 'We strictly prohibit sexual coercion, sextortion, distribution of non-consensual intimate imagery, unsolicited sexual advances, and solicitation or facilitation of sexual services anywhere on Jivlo.',
    },
    allowedExamples: {
      id: [
        'Informasi kesehatan reproduksi, edukasi persetujuan (consent), dan dukungan bagi penyintas kekerasan.',
        'Diskusi medis atau kampanye perlindungan hak korban secara profesional.',
      ],
      en: [
        'Reproductive health education, consent awareness, and support resources for survivors.',
        'Professional medical discussions or victim-rights advocacy campaigns.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengirim pesan rayuan seksual yang tidak diinginkan atau meminta foto intim melalui obrolan Jivlo.',
        'Mengancam akan menyebarkan foto/video pribadi seseorang kecuali tuntutan tertentu dipenuhi.',
      ],
      en: [
        'Sending unsolicited sexual propositions or demanding intimate photos via Jivlo chat.',
        'Threatening to leak private intimate photos or videos unless demands are met.',
      ],
    },
    enforcementActions: {
      id: [
        'Pemblokiran permanen akun pelaku, penghapusan seluruh jejak materi non-konsensual, dan perlindungan pelapor.',
        'Pencegahan pembuatan akun ulang menggunakan sidik perangkat yang sama.',
      ],
      en: [
        'Permanent ban of offending accounts, total purge of non-consensual materials, and reporter protection.',
        'Device-level restriction to prevent re-registration.',
      ],
    },
  },
  {
    number: 8,
    category: 'content',
    title: {
      id: '8. Konten Seksual dan Ketelanjangan yang Dilarang',
      en: '8. Prohibited Sexual Content and Nudity',
    },
    explanation: {
      id: 'Jivlo adalah platform lintas usia yang ramah komunitas. Konten pornografi, aktivitas seksual eksplisit, ketelanjangan alat kelamin, maupun materi fetisisme erotis dilarang pada unggahan Beranda, video pendek, siaran LIVE, foto produk Market, serta foto profil.',
      en: 'Jivlo is an inclusive cross-generational platform. Pornography, explicit sexual acts, genital nudity, and erotic fetish content are prohibited across Home posts, short videos, LIVE broadcasts, Market photos, and profile avatars.',
    },
    allowedExamples: {
      id: [
        'Konten kebugaran, busana pantai yang wajar pada konteks olahraga atau liburan, dan edukasi seni klasik.',
        'Edukasi kesehatan payudara atau menyusui dalam konteks informasi medis yang jelas.',
      ],
      en: [
        'Fitness routines, appropriate swimwear in beach or athletic contexts, and classical art education.',
        'Medical health awareness or breastfeeding education in clear informational contexts.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengunggah video atau gambar ketelanjangan eksplisit, adegan seksual, atau promosi situs dewasa.',
        'Memanfaatkan siaran LIVE untuk tarian atau pertunjukan erotis dengan imbalan hadiah virtual.',
      ],
      en: [
        'Uploading explicit nudity, sexual acts, or links promoting adult entertainment websites.',
        'Using LIVE streams for sexually suggestive performances in exchange for virtual gifts.',
      ],
    },
    enforcementActions: {
      id: [
        'Pemutusan siaran LIVE seketika dan penghapusan video/foto terkait oleh sistem moderasi AI maupun moderator.',
        'Pembatasan akun hingga pemblokiran permanen apabila terjadi pelanggaran berulang atau ekstrem.',
      ],
      en: [
        'Immediate termination of LIVE broadcasts and deletion of violating media by AI or human moderators.',
        'Account restriction up to permanent suspension for severe or repeated violations.',
      ],
    },
  },
  {
    number: 9,
    category: 'safety',
    title: {
      id: '9. Larangan Eksploitasi, Perdagangan Manusia, dan Aktivitas Berbahaya',
      en: '9. Prohibition of Exploitation, Human Trafficking, and Dangerous Activities',
    },
    explanation: {
      id: 'Jivlo melarang keras segala bentuk kerja paksa, perdagangan manusia, penyelundupan migran, serta pengorganisasian kejahatan terorganisir. Layanan Mobility dan Market tidak boleh digunakan untuk memfasilitasi pemindahan manusia secara ilegal atau eksploitasi tenaga kerja.',
      en: 'Jivlo strictly forbids forced labor, human trafficking, migrant smuggling, and organized crime facilitation. Mobility and Market services must never be used to transport exploited individuals or facilitate unlawful labor practices.',
    },
    allowedExamples: {
      id: [
        'Kampanye penyuluhan anti-perdagangan manusia serta layanan bantuan resmi tenaga kerja.',
        'Lowongan pekerjaan sah dengan informasi perusahaan, gaji, dan kontrak yang transparan.',
      ],
      en: [
        'Anti-human-trafficking awareness campaigns and official labor support hotlines.',
        'Legitimate job postings with transparent company identity, compensation, and lawful terms.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menawarkan jasa pengangkutan ilegal, dokumen imigrasi palsu, atau perekrutan kerja yang menahan dokumen pribadi.',
        'Mengiklankan layanan kerja paksa atau eksploitasi anak di bawah kedok agen penyalur.',
      ],
      en: [
        'Offering unlawful transport smuggling, forged immigration papers, or job schemes confiscating passports.',
        'Advertising forced labor or child labor disguised as recruitment agencies.',
      ],
    },
    enforcementActions: {
      id: [
        'Pemblokiran permanen seketika terhadap akun terkait dan penahanan seluruh saldo/layanan mitra.',
        'Koordinasi langsung dengan otoritas kepolisian dan lembaga keselamatan internasional.',
      ],
      en: [
        'Immediate permanent ban of involved accounts and suspension of partner payouts.',
        'Direct cooperation with law enforcement and international anti-trafficking bodies.',
      ],
    },
  },
  {
    number: 10,
    category: 'safety',
    title: {
      id: '10. Larangan Promosi Bunuh Diri dan Tindakan Menyakiti Diri',
      en: '10. Prohibition of Suicide Promotion and Self-Harm',
    },
    explanation: {
      id: 'Kami melarang konten yang mendorong, memberi instruksi, memuji, atau meromantisasi bunuh diri dan tindakan menyakiti diri sendiri. Jivlo berupaya menyediakan tautan informasi dukungan kesehatan mental apabila mendeteksi pengguna yang sedang berada dalam krisis.',
      en: 'We prohibit content that encourages, instructs, glorifies, or romanticizes suicide or self-harm. Jivlo strives to surface mental health support resources whenever users appear to be experiencing a crisis.',
    },
    allowedExamples: {
      id: [
        'Kisah pemulihan kesehatan mental yang memberi harapan tanpa menampilkan metode menyakiti diri.',
        'Berbagi nomor layanan konseling psikologis dan tips menjaga kesehatan mental.',
      ],
      en: [
        'Personal mental health recovery stories offering hope without depicting self-harm methods.',
        'Sharing verified psychological crisis helplines and wellness support guides.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menampilkan gambar luka menyakiti diri secara grafis atau mengajarkan cara mengakhiri hidup.',
        'Mengajak atau menantang orang lain untuk melakukan tindakan menyakiti diri.',
      ],
      en: [
        'Showing graphic self-injury images or describing methods for ending one’s life.',
        'Encouraging or daring others to engage in self-harm.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan konten pemicu secara otomatis dan pengiriman informasi dukungan darurat kepada pengunggah.',
        'Penangguhan akun yang secara aktif mengajak atau mempromosikan tindakan menyakiti diri.',
      ],
      en: [
        'Automated removal of triggering content and delivery of crisis support resources to the poster.',
        'Suspension of accounts actively promoting or encouraging self-harm.',
      ],
    },
  },
  {
    number: 11,
    category: 'safety',
    title: {
      id: '11. Larangan Konten yang Mendorong Tindakan Berbahaya',
      en: '11. Prohibition of Dangerous Stunts and Harmful Challenges',
    },
    explanation: {
      id: 'Jivlo melarang tantangan viral berbahaya, eksperimen bahan peledak atau kimia beracun di rumah, aksi ugal-ugalan di jalan raya, serta konsumsi zat berbahaya yang berpotensi mengakibatkan cedera serius atau kematian.',
      en: 'Jivlo prohibits dangerous viral challenges, amateur explosive or toxic chemical experiments, reckless traffic stunts, and consumption of hazardous substances that risk severe injury or death.',
    },
    allowedExamples: {
      id: [
        'Aksi olahraga ekstrem profesional yang dilengkapi alat pelindung lengkap dan peringatan keselamatan.',
        'Demonstrasi sains aman di laboratorium resmi dengan pengawasan ahli.',
      ],
      en: [
        'Professional extreme sports performed with full protective gear and clear safety disclaimers.',
        'Safe educational science demonstrations conducted in supervised laboratories.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengunggah video mengemudi sambil menutup mata, melompat ke kendaraan melaju, atau menelan cairan pembersih.',
        'Menantang pengguna muda meniru aksi berisiko tinggi tanpa pengawasan keselamatan.',
      ],
      en: [
        'Posting videos of blindfolded driving, jumping onto moving vehicles, or ingesting toxic household cleaners.',
        'Challenging young audiences to imitate life-threatening stunts.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan konten tantangan berbahaya dan pencegahan kemunculan kata kunci tantangan terkait di pencarian.',
        'Peringatan keras atau penangguhan permanen bagi pembuat tren berbahaya.',
      ],
      en: [
        'Removal of dangerous challenge content and suppression of related challenge tags in search.',
        'Formal strikes or permanent suspension for originators of harmful dares.',
      ],
    },
  },
  {
    number: 12,
    category: 'integrity',
    title: {
      id: '12. Larangan Penipuan, Phishing, dan Pencurian Identitas',
      en: '12. Prohibition of Fraud, Phishing, and Identity Theft',
    },
    explanation: {
      id: 'Segala bentuk skema penipuan finansial, tautan phishing, pencurian kata sandi atau kode OTP, penipuan hadiah Star atau investasi bodong, serta penyalahgunaan data kartu atau dokumen kependudukan dilarang keras di seluruh layanan Jivlo.',
      en: 'All financial scams, phishing links, credential or OTP harvesting, fraudulent Star gift or investment schemes, and misuse of payment cards or identity documents are strictly prohibited across Jivlo.',
    },
    allowedExamples: {
      id: [
        'Edukasi literasi digital tentang cara mengenali tautan palsu dan menjaga kerahasiaan OTP WhatsApp.',
        'Penawaran resmi produk dan jasa di Jivlo Market dengan harga serta deskripsi sebenarnya.',
      ],
      en: [
        'Digital literacy posts teaching users how to spot phishing links and safeguard WhatsApp OTPs.',
        'Legitimate product and service listings in Jivlo Market with truthful pricing and descriptions.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengirim tautan login palsu yang menyerupai Jivlo atau meminta pengguna menyerahkan kode OTP dengan alasan hadiah.',
        'Menjanjikan penggandaan saldo, Star gratis melalui situs luar, atau mengunggah dokumen KTP/SIM palsu untuk mendaftar Driver.',
      ],
      en: [
        'Sending lookalike Jivlo login links or tricking users into sharing OTP codes for fake prizes.',
        'Promising balance multipliers, external Star generators, or submitting forged ID/driver documents.',
      ],
    },
    enforcementActions: {
      id: [
        'Pemblokiran tautan berbahaya, penghentian seketika akun penipu, dan pembatalan transaksi mencurigakan.',
        'Pelaporan kasus penipuan terorganisir ke tim keamanan siber dan pihak berwajib.',
      ],
      en: [
        'Blocking malicious links, immediate termination of scam accounts, and freezing suspicious transactions.',
        'Reporting organized fraud schemes to cybersecurity teams and law enforcement.',
      ],
    },
  },
  {
    number: 13,
    category: 'integrity',
    title: {
      id: '13. Larangan Spam dan Manipulasi Interaksi',
      en: '13. Prohibition of Spam and Engagement Manipulation',
    },
    explanation: {
      id: 'Jivlo menjaga keaslian jangkauan konten. Pengguna dilarang menggunakan bot, skrip otomatis, pembelian pengikut/suka/komentar palsu, atau mengunggah ulang pesan promosi massal berulang yang mengganggu pengguna lain.',
      en: 'Jivlo protects the authenticity of content reach. Users must not deploy bots, automated scripts, paid fake followers/likes/comments, or repetitive bulk promotional spam that degrades user experience.',
    },
    allowedExamples: {
      id: [
        'Mempromosikan produk atau karya secara wajar kepada audiens yang relevan melalui fitur resmi Jivlo.',
        'Mengajak penonton berkomentar secara organik dalam diskusi konten yang bermakna.',
      ],
      en: [
        'Promoting products or creative work reasonably to interested audiences using official Jivlo tools.',
        'Inviting organic viewer comments in meaningful content discussions.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menempelkan komentar tautan iklan yang sama puluhan kali di berbagai video atau postingan orang lain.',
        'Menjual paket peningkatan tayangan, klik otomatis, atau menggunakan jaringan akun bot.',
      ],
      en: [
        'Pasting identical promotional links repeatedly across dozens of unrelated videos or posts.',
        'Selling view-boosting packages, automated click farms, or operating networks of bot accounts.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan interaksi palsu, penyembunyian komentar spam, dan penurunan jangkauan feed.',
        'Pembatasan sementara kemampuan komentar atau penonaktifan jaringan akun spam.',
      ],
      en: [
        'Purging artificial engagement, hiding spam comments, and limiting feed distribution.',
        'Temporary commenting cooldowns or permanent removal of spam account networks.',
      ],
    },
  },
  {
    number: 14,
    category: 'integrity',
    title: {
      id: '14. Larangan Akun Palsu dan Penyamaran Identitas',
      en: '14. Prohibition of Fake Accounts and Impersonation',
    },
    explanation: {
      id: 'Pengguna tidak diperbolehkan berpura-pura menjadi orang lain, tokoh publik, merek dagang, pengemudi resmi, atau staf/moderator Jivlo dengan tujuan menipu atau menyesatkan pengguna lain. Akun parodi harus diberi label jelas di nama atau bio.',
      en: 'Users must not impersonate other individuals, public figures, brands, official drivers, or Jivlo staff/moderators in a deceptive or misleading manner. Parody or fan accounts must clearly state their status in the account name or bio.',
    },
    allowedExamples: {
      id: [
        'Akun penggemar atau parodi yang mencantumkan kata "Fanpage" atau "Parodi" secara jelas di bio dan nama tampilan.',
        'Akun bisnis resmi milik pemilik merek sah yang telah melakukan verifikasi akun.',
      ],
      en: [
        'Fan or parody accounts clearly labeled "Fan Account" or "Parody" in their display name and bio.',
        'Official brand accounts operated by authorized trademark owners with verified status.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menggunakan foto, nama, dan username orang lain tanpa izin lalu meminta transfer uang atas nama orang tersebut.',
        'Mengaku sebagai "Admin Resmi Jivlo" atau "Customer Service" melalui chat untuk meminta data pribadi.',
      ],
      en: [
        'Copying another person’s photo, name, and handle to solicit money or deceive their contacts.',
        'Posing as "Official Jivlo Admin" or "Support Staff" in chat to harvest private user credentials.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan akun penyamar segera setelah identitas pemilik asli atau bukti pelanggaran diverifikasi.',
        'Peringatan keamanan kepada pengguna yang sempat berinteraksi dengan akun penyamar.',
      ],
      en: [
        'Immediate removal of impersonating accounts upon verification of the rightful identity or breach.',
        'Security alerts issued to users who recently interacted with the impersonator.',
      ],
    },
  },
  {
    number: 15,
    category: 'content',
    title: {
      id: '15. Aturan Hak Cipta dan Kekayaan Intelektual',
      en: '15. Copyright and Intellectual Property Rules',
    },
    explanation: {
      id: 'Jivlo menghormati hak cipta, merek dagang, paten, dan kekayaan intelektual kreator maupun pemegang hak secara internasional. Mengunggah karya berhak cipta milik pihak lain tanpa izin atau dasar penggunaan wajar yang sah merupakan pelanggaran aturan.',
      en: 'Jivlo respects copyrights, trademarks, and intellectual property rights of creators and rights holders internationally. Uploading copyrighted material owned by others without authorization or valid legal exception violates our policies.',
    },
    allowedExamples: {
      id: [
        'Mengunggah video, foto, tulisan, dan produk orisinal buatan sendiri atau menggunakan materi berlisensi bebas royalti.',
        'Kutipan pendek untuk ulasan kritis, parodi, atau pendidikan sesuai batas hukum yang berlaku.',
      ],
      en: [
        'Uploading original videos, photos, posts, and products you created or properly licensed royalty-free assets.',
        'Brief excerpts used for critical review, parody, or commentary within applicable legal exceptions.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengunggah ulang film utuh, siaran olahraga berbayar, atau video kreator lain secara penuh tanpa izin dan kredit.',
        'Menjual barang tiruan/bajakan dengan logo merek terdaftar seolah-olah asli di Jivlo Market.',
      ],
      en: [
        'Re-uploading full movies, pay-per-view sports broadcasts, or another creator’s entire video without permission.',
        'Selling counterfeit goods bearing registered trademarks as authentic merchandise in Jivlo Market.',
      ],
    },
    enforcementActions: {
      id: [
        'Penurunan konten berdasarkan laporan pelanggaran hak cipta (DMCA/hak cipta resmi) yang valid.',
        'Penerapan mekanisme teguran hak cipta hingga penutupan akun pelanggar berulang serta proses banding balik.',
      ],
      en: [
        'Removal of infringing content upon valid copyright takedown notices.',
        'Strike escalation up to repeat-infringer termination alongside a formal counter-notice appeal flow.',
      ],
    },
  },
  {
    number: 16,
    category: 'content',
    title: {
      id: '16. Aturan Musik, Video, Foto, dan Materi Milik Orang Lain',
      en: '16. Rules for Third-Party Music, Video, Photos, and Media',
    },
    explanation: {
      id: 'Saat menggabungkan musik, rekaman audio, cuplikan video, atau foto milik pihak ketiga dalam unggahan Beranda atau Social Video 60 detik, pengguna bertanggung jawab memastikan kepemilikan lisensi komersial/pribadi yang sah serta tidak menghapus tanda air atau kredit pencipta asli.',
      en: 'When incorporating third-party music, audio clips, video snippets, or photography into Home posts or 60-second Social Videos, users are responsible for holding appropriate usage rights and never stripping original creator watermarks or attributions.',
    },
    allowedExamples: {
      id: [
        'Menggunakan trek audio resmi dari pustaka musik berlisensi atau musik ciptaan sendiri.',
        'Menampilkan foto pribadi bersama produk yang difoto langsung oleh penjual.',
      ],
      en: [
        'Using licensed audio tracks from approved music libraries or original self-composed soundtracks.',
        'Showcasing authentic self-photographed product images in listings.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengambil foto katalog fotografer profesional atau influencer tanpa izin untuk mempromosikan toko lain.',
        'Memotong logo atau kredit kreator lain dari video populer lalu mengklaimnya sebagai karya sendiri.',
      ],
      en: [
        'Stealing professional photographer portfolios or influencer photos without consent to advertise unrelated stores.',
        'Cropping out another creator’s watermark or attribution to falsely claim original authorship.',
      ],
    },
    enforcementActions: {
      id: [
        'Pembisuan trek audio yang tidak berlisensi atau penghapusan media atas permintaan pemilik asli.',
        'Pembatasan unggahan sementara apabila pelanggaran berulang terhadap materi pihak ketiga.',
      ],
      en: [
        'Muting unlicensed audio tracks or removing disputed media upon valid rights-holder request.',
        'Temporary upload restrictions for repeated misuse of third-party media.',
      ],
    },
  },
  {
    number: 17,
    category: 'content',
    title: {
      id: '17. Aturan Siaran Langsung (LIVE)',
      en: '17. Live Streaming (LIVE) Rules',
    },
    explanation: {
      id: 'Siaran langsung (LIVE) di Jivlo memberikan interaksi waktu nyata dengan penonton. Karena sifatnya langsung, penyelenggara LIVE wajib menjaga kesopanan, keselamatan lokasi siaran (misalnya dilarang LIVE saat mengemudi), serta tidak melakukan promosi berbahaya atau eksploitasi hadiah.',
      en: 'Jivlo LIVE enables real-time interaction with viewers. Because broadcasts occur live, hosts must uphold community safety—including never streaming while operating a moving vehicle—and must avoid hazardous stunts or manipulative gift solicitation.',
    },
    allowedExamples: {
      id: [
        'Siaran langsung demo produk, konser musik akustik, memasak, tanya jawab komunitas, atau wisata aman.',
        'Menunjuk moderator ruang LIVE untuk menjaga kolom komentar tetap tertib.',
      ],
      en: [
        'Live product demonstrations, acoustic performances, cooking sessions, community Q&As, and safe travel vlogs.',
        'Appointing room moderators to keep live chat respectful and spam-free.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Melakukan siaran langsung sambil mengendarai motor atau mobil di jalan raya yang mengganggu fokus berkendara.',
        'Menayangkan tantangan menyakiti diri, perjudian langsung, atau konten dewasa saat siaran berlangsung.',
      ],
      en: [
        'Hosting a live stream while actively driving a motorcycle or car on public roads.',
        'Broadcasting self-harm dares, illegal live gambling, or explicit sexual material.',
      ],
    },
    enforcementActions: {
      id: [
        'Pemutusan siaran LIVE secara real-time oleh deteksi AI maupun tim moderator siaga.',
        'Pencabutan hak akses siaran LIVE selama 7 hari, 30 hari, hingga permanen.',
      ],
      en: [
        'Real-time termination of the LIVE stream by automated AI detection or on-duty moderators.',
        'Revocation of LIVE hosting privileges for 7 days, 30 days, or permanently.',
      ],
    },
  },
  {
    number: 18,
    category: 'content',
    title: {
      id: '18. Aturan Komentar dan Pesan Pribadi',
      en: '18. Comments and Direct Messaging Rules',
    },
    explanation: {
      id: 'Komentar publik dan obrolan pribadi antar pengguna, termasuk chat pembeli-penjual Market serta chat Driver-Customer Mobility, harus digunakan secara sopan dan relevan. Pengguna dapat mengendalikan siapa yang berhak berkomentar atau mengirim pesan melalui menu Privasi Jivlo.',
      en: 'Public comments and direct messages—including Market buyer-seller chats and Mobility Driver-Customer threads—must remain respectful and relevant. Users can control who may comment or message them via Jivlo Privacy Settings.',
    },
    allowedExamples: {
      id: [
        'Bertanya ketersediaan barang, kondisi produk, atau mengonfirmasi titik jemput perjalanan secara jelas.',
        'Memberikan apresiasi, masukan ramah, atau berbagi informasi bermanfaat di kolom komentar.',
      ],
      en: [
        'Asking about item availability, product condition, or clarifying ride pickup points politely.',
        'Leaving appreciative remarks, friendly feedback, or helpful tips in comment threads.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengirim pesan spam massal, ancaman kekerasan, komentar berbau pelecehan, atau memaksa transaksi di luar aturan keamanan.',
        'Melanjutkan menghubungi pengguna secara agresif melalui akun baru setelah sebelumnya diblokir.',
      ],
      en: [
        'Sending unsolicited bulk spam, violent threats, harassing remarks, or pressuring unsafe off-platform scams.',
        'Creating alternate accounts to bypass a user block and continue unwanted contact.',
      ],
    },
    enforcementActions: {
      id: [
        'Penyaringan otomatis komentar mengandung kata tersembunyi/bahasa kasar dan pemblokiran pengirim.',
        'Pembatasan fitur pesan sementara hingga penutupan akun atas pelecehan di ruang obrolan.',
      ],
      en: [
        'Automated filtering of comments matching hidden keywords or abusive language, plus sender blocking.',
        'Temporary messaging bans or permanent account removal for chat harassment.',
      ],
    },
  },
  {
    number: 19,
    category: 'commerce',
    title: {
      id: '19. Aturan Hadiah Virtual Star dan Transaksi',
      en: '19. Virtual Star Gifts and Transaction Rules',
    },
    explanation: {
      id: 'Fitur hadiah virtual Star memungkinkan penonton mendukung kreator secara sukarela selama konten atau siaran LIVE. Pemberian Star harus bebas dari paksaan, penipuan imbal balik palsu, pencucian uang, maupun transaksi ilegal terselubung.',
      en: 'Virtual Star gifts let viewers voluntarily support creators during content playback or LIVE streams. Gifting Stars must remain free from coercion, fake return-gift promises, money laundering, or disguised illicit payments.',
    },
    allowedExamples: {
      id: [
        'Memberikan hadiah Star secara sukarela untuk mengapresiasi karya musik, edukasi, atau hiburan kreator.',
        'Mengucapkan terima kasih dan menampilkan nama pendukung secara wajar selama siaran.',
      ],
      en: [
        'Sending Star gifts voluntarily to appreciate a creator’s music, educational stream, or creative show.',
        'Thanking supporters verbally or via on-screen acknowledgments during broadcasts.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengadakan undian berhadiah uang tunai tidak berizin yang mensyaratkan penonton mengirim Star sebagai tiket.',
        'Menggunakan metode pembayaran curian untuk membeli Star atau mencuci dana melalui akun ganda.',
      ],
      en: [
        'Running unlicensed cash lotteries or raffles requiring viewers to send Star gifts as entry tickets.',
        'Using stolen payment credentials to buy Stars or laundering funds across colluding accounts.',
      ],
    },
    enforcementActions: {
      id: [
        'Pembekuan hadiah dan saldo Star yang terindikasi pelanggaran, pembatalan transaksi tidak sah, serta penonaktifan monetisasi.',
        'Pemblokiran permanen akun yang menyalahgunakan sistem pembayaran Star.',
      ],
      en: [
        'Freezing disputed Star balances, reversing fraudulent purchases, and revoking monetization eligibility.',
        'Permanent account termination for payment abuse or fraudulent Star activity.',
      ],
    },
  },
  {
    number: 20,
    category: 'commerce',
    title: {
      id: '20. Aturan Jivlo Market, Penjual, Pembeli, dan Iklan',
      en: '20. Jivlo Market, Sellers, Buyers, and Listings Rules',
    },
    explanation: {
      id: 'Jivlo Market mempertemukan penjual dan pembeli lokal maupun lintas wilayah. Penjual wajib mencantumkan foto asli, kondisi produk jujur (Baru / Bekas Seperti Baru / Bekas Layak), harga akurat, serta lokasi perkiraan yang benar. Pembeli wajib bertransaksi dengan itikad baik.',
      en: 'Jivlo Market connects sellers and buyers locally and across regions. Sellers must provide real photos, truthful condition grades, accurate pricing, and honest area locations. Buyers must engage in good faith.',
    },
    allowedExamples: {
      id: [
        'Menjual barang elektronik, fesyen, hobi, atau perlengkapan rumah tangga yang sah dengan deskripsi kekurangan yang jujur.',
        'Menggunakan fitur chat Jivlo Market untuk menegosiasikan kondisi dan pengantaran via kurir resmi.',
      ],
      en: [
        'Listing legal electronics, fashion, hobby gear, or home goods with honest disclosure of wear or defects.',
        'Using Jivlo Market chat to confirm item condition and arrange safe courier delivery.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Memasang harga Rp 1 atau harga umpan palsu padahal harga jual jauh lebih tinggi di deskripsi.',
        'Mengunggah foto produk palsu, menipu pembeli dengan barang kosong/batu, atau melakukan spam iklan identik.',
      ],
      en: [
        'Posting bait prices (such as Rp 1) when the actual requested price is dramatically higher.',
        'Uploading deceptive photos, shipping empty packages, or flooding Market with duplicate spam listings.',
      ],
    },
    enforcementActions: {
      id: [
        'Penurunan iklan yang menyesatkan dan pembatasan hak berjualan di Jivlo Market.',
        'Pemblokiran permanen penjual maupun pembeli yang terbukti melakukan penipuan transaksi.',
      ],
      en: [
        'Delisting misleading product ads and restricting Jivlo Market selling privileges.',
        'Permanent ban for sellers or buyers proven to have committed transaction fraud.',
      ],
    },
  },
  {
    number: 21,
    category: 'commerce',
    title: {
      id: '21. Larangan Barang dan Jasa Ilegal',
      en: '21. Prohibition of Illegal Goods and Services',
    },
    explanation: {
      id: 'Jivlo melarang keras penjualan, promosi, maupun pengantaran (melalui Jivlo Courier, Pickup, Box, atau Truck) atas narkotika, psikotropika, senjata api, bahan peledak, satwa dilindungi, obat keras tanpa resep, dokumen negara palsu, maupun barang hasil curian.',
      en: 'Jivlo strictly prohibits selling, promoting, or transporting (via Jivlo Courier, Pickup, Box, or Truck) narcotics, illicit drugs, firearms, explosives, endangered wildlife, unprescribed controlled medications, forged official documents, or stolen property.',
    },
    allowedExamples: {
      id: [
        'Barang konsumen harian, gadget legal, furnitur, bahan pangan kemasan aman, dan perlengkapan kerja sah.',
        'Pengiriman barang pindahan rumah atau paket komersial resmi sesuai kapasitas kendaraan Mobility.',
      ],
      en: [
        'Everyday consumer goods, lawful electronics, furniture, packaged food items, and valid business cargo.',
        'Household moving shipments and legitimate commercial parcels compliant with Mobility capacity limits.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menjual atau mengirim paket berisi obat-obatan terlarang, senjata tajam terlarang, petasan/peledak, atau produk hewan langka.',
        'Menawarkan jasa pemalsuan ijazah, SIM, STNK, atau pembobolan akun digital.',
      ],
      en: [
        'Listing or shipping illegal drugs, prohibited weapons, fireworks/explosives, or endangered wildlife products.',
        'Advertising forged diplomas, driver licenses, vehicle registrations, or account-hacking services.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan seketika iklan atau pembatalan pengiriman, penolakan akses Driver/Customer, dan pemblokiran akun.',
        'Penyerahan informasi pelanggaran barang terlarang kepada pihak berwenang sesuai ketentuan hukum yang berlaku.',
      ],
      en: [
        'Immediate removal of listings or cancellation of shipments, access revocation, and permanent bans.',
        'Reporting contraband violations to relevant legal authorities under applicable law.',
      ],
    },
  },
  {
    number: 22,
    category: 'integrity',
    title: {
      id: '22. Aturan Privasi dan Perlindungan Data Pribadi',
      en: '22. Privacy Rules and Personal Data Protection',
    },
    explanation: {
      id: 'Pengguna dilarang membocorkan informasi pribadi orang lain tanpa izin (doxxing), termasuk alamat rumah, nomor KTP/SIM/paspor, nomor telepon pribadi, riwayat medis, atau data keuangan, termasuk data pribadi Customer maupun Driver yang diperoleh selama perjalanan Mobility.',
      en: 'Users must never expose another person’s private information without consent (doxxing), including home addresses, government ID/license numbers, personal phone numbers, medical records, or financial details—including Customer or Driver data encountered during Mobility trips.',
    },
    allowedExamples: {
      id: [
        'Menyamarkan pelat nomor, wajah orang asing, atau alamat rumah dalam tangkapan layar sebelum diunggah.',
        'Menggunakan kontrol Privasi Jivlo untuk mengatur visibilitas profil, video, pesan, dan lokasi.',
      ],
      en: [
        'Blurring license plates, bystanders’ faces, or private street addresses before sharing screenshots publicly.',
        'Using Jivlo Privacy Controls to restrict profile, video, messaging, and location visibility.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengunggah foto KTP penumpang/pengemudi atau menyebarkan nomor WhatsApp pribadi seseorang untuk dipermalukan.',
        'Menggunakan lokasi titik jemput/antar dari riwayat Mobility untuk melacak atau mengganggu pihak lain setelah perjalanan selesai.',
      ],
      en: [
        'Posting photos of someone’s ID card or leaking a private WhatsApp number to invite harassment.',
        'Using pickup/drop-off addresses from a completed Mobility order to track or harass someone afterward.',
      ],
    },
    enforcementActions: {
      id: [
        'Penghapusan cepat data pribadi yang tersebar, pencabutan akses pengemudi/pengguna, dan pemblokiran permanen.',
        'Peninjauan prioritas tinggi oleh tim privasi dan moderasi manusia.',
      ],
      en: [
        'Rapid removal of exposed private data, revocation of driver/user privileges, and permanent bans.',
        'High-priority review by privacy and human moderation specialists.',
      ],
    },
  },
  {
    number: 23,
    category: 'integrity',
    title: {
      id: '23. Larangan Manipulasi Sistem dan Keamanan Aplikasi',
      en: '23. Prohibition of System Manipulation and Security Attacks',
    },
    explanation: {
      id: 'Pengguna dilarang meretas, memodifikasi klien aplikasi, menggunakan pemalsu lokasi GPS (fake GPS) pada layanan Mobility atau Driver, melakukan scraping data massal, atau mengeksploitasi celah perangkat lunak untuk keuntungan tidak sah.',
      en: 'Users must not hack, tamper with client binaries, deploy GPS spoofers (fake GPS) in Mobility or Driver workflows, scrape platform data at scale, or exploit software bugs for unauthorized gain.',
    },
    allowedExamples: {
      id: [
        'Melaporkan temuan kendala teknis atau kerentanan keamanan secara bertanggung jawab melalui menu Dukungan & Keamanan Jivlo.',
        'Menggunakan GPS perangkat asli dan aplikasi resmi Jivlo versi terbaru.',
      ],
      en: [
        'Responsibly disclosing technical bugs or security vulnerabilities through Jivlo Support & Security channels.',
        'Operating genuine device GPS on official up-to-date versions of the Jivlo app.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Memasang aplikasi mock location / fake GPS agar menerima order Driver secara tidak adil atau memanipulasi jarak tarif.',
        'Mengirim permintaan API otomatis untuk membobol OTP, menguji celah tanpa izin, atau menyuntikkan skrip berbahaya.',
      ],
      en: [
        'Running mock-location / fake GPS apps to unfairly intercept Driver orders or manipulate trip fares.',
        'Sending automated API floods to brute-force OTPs, probe endpoints without authorization, or inject malicious scripts.',
      ],
    },
    enforcementActions: {
      id: [
        'Pemblokiran akses API dan perangkat secara otomatis, pembekuan akun, dan pembatalan insentif yang dimanipulasi.',
        'Tindakan hukum apabila terjadi serangan siber yang merugikan keamanan sistem atau pengguna lain.',
      ],
      en: [
        'Automated device and API blocking, account suspension, and forfeiture of manipulated incentives.',
        'Legal escalation for cyberattacks compromising system integrity or user safety.',
      ],
    },
  },
  {
    number: 24,
    category: 'content',
    title: {
      id: '24. Aturan Konten AI dan Konten Hasil Manipulasi Digital',
      en: '24. Rules for AI-Generated and Digitally Manipulated Content',
    },
    explanation: {
      id: 'Konten yang dihasilkan atau disunting secara substansial oleh AI (termasuk suara sintetis atau wajah realistis/deepfake) wajib disertai keterangan transparan jika berpotensi disalahpahami sebagai peristiwa nyata. Konten AI yang memfitnah, menipu, atau melanggar privasi dilarang keras.',
      en: 'Content generated or substantially altered by AI (including realistic synthetic voices or faces/deepfakes) must carry clear disclosure whenever it could reasonably be mistaken for real-world events or authentic endorsements. Defamatory, deceptive, or non-consensual AI media is strictly banned.',
    },
    allowedExamples: {
      id: [
        'Karya animasi AI, desain visual futuristik, atau parodi kreatif yang mencantumkan label "Dibuat dengan AI" pada deskripsi.',
        'Peningkatan pencahayaan atau terjemahan teks video yang tidak mengubah makna fakta.',
      ],
      en: [
        'Creative AI artwork, futuristic visual concepts, or clearly labeled "AI-generated" animations.',
        'Lighting adjustments or subtitle translations that do not distort factual meaning.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Membuat video atau suara tiruan AI yang seolah-olah memperlihatkan tokoh atau pengguna nyata mengucapkan pernyataan palsu untuk penipuan.',
        'Menghasilkan gambar intim sintetis (deepfake non-konsensual) yang menyerupai wajah seseorang tanpa persetujuan.',
      ],
      en: [
        'Creating synthetic AI video or voice clones depicting real people endorsing scams or making fabricated statements.',
        'Generating non-consensual synthetic intimate imagery resembling any real individual.',
      ],
    },
    enforcementActions: {
      id: [
        'Pemberian label peringatan wajib atau penghapusan segera atas konten manipulasi menyesatkan.',
        'Pemblokiran permanen akun untuk pembuatan deepfake non-konsensual atau penipuan berbasis AI.',
      ],
      en: [
        'Mandatory disclosure labeling or immediate removal of deceptive synthetic media.',
        'Permanent account ban for non-consensual deepfakes or AI-powered fraud.',
      ],
    },
  },
  {
    number: 25,
    category: 'governance',
    title: {
      id: '25. Proses Pelaporan Konten dan Akun',
      en: '25. Content and Account Reporting Process',
    },
    explanation: {
      id: 'Setiap pengguna dapat melaporkan postingan, video pendek, komentar, iklan Market, obrolan, siaran LIVE, atau akun yang diduga melanggar Panduan Komunitas melalui tombol Laporkan atau menu Pusat Moderasi & Pelaporan. Identitas pelapor dijaga kerahasiaannya dari pihak terlapor.',
      en: 'Any user may report posts, short videos, comments, Market listings, chats, LIVE streams, or accounts suspected of breaching Community Guidelines via the Report button or Moderation & Reporting Center. Reporter identities remain confidential from reported parties.',
    },
    allowedExamples: {
      id: [
        'Memilih kategori laporan yang akurat disertai keterangan singkat mengenai letak pelanggaran.',
        'Melaporkan penyalahgunaan berulang agar tim keselamatan dapat meninjau konteks lengkapnya.',
      ],
      en: [
        'Selecting the most accurate report category with clear context describing the suspected violation.',
        'Reporting repeated abuse so safety teams can review the full interaction thread.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menyalahgunakan fitur pelaporan secara massal dan palsu (mass false-reporting) untuk menjatuhkan pesaing atau kreator yang tidak disukai.',
        'Mengirimkan laporan kosong berulang kali untuk membanjiri antrean moderator.',
      ],
      en: [
        'Organizing coordinated false mass-reports to silence competitors or creators out of personal malice.',
        'Submitting repetitive blank or fabricated reports to flood moderation queues.',
      ],
    },
    enforcementActions: {
      id: [
        'Penerimaan laporan real-time dengan nomor tiket dan pembaruan status pemeriksaan secara transparan.',
        'Pembatasan fitur pelaporan apabila pengguna terbukti menyalahgunakan pelaporan palsu secara sengaja.',
      ],
      en: [
        'Real-time report intake with ticket tracking and transparent status updates.',
        'Restriction of reporting privileges for accounts proven to abuse false reporting.',
      ],
    },
  },
  {
    number: 26,
    category: 'governance',
    title: {
      id: '26. Proses Pemeriksaan dan Moderasi',
      en: '26. Review and Moderation Process',
    },
    explanation: {
      id: 'Jivlo menjalankan sistem moderasi tiga lapis: (1) Pemeriksaan otomatis menggunakan AI untuk menyaring risiko tinggi secara cepat, (2) Pemeriksaan moderator manusia terlatih untuk menilai konteks budaya dan kasus kompleks, serta (3) Tindak lanjut laporan langsung dari pengguna komunitas.',
      en: 'Jivlo operates a three-tier moderation framework: (1) Automated AI screening to detect high-risk signals rapidly, (2) Trained human moderator review to evaluate cultural context and nuanced disputes, and (3) Community user reports triggering prioritized investigation.',
    },
    allowedExamples: {
      id: [
        'Memantau status pemeriksaan laporan pada halaman Status Moderasi di Pusat Pengaturan.',
        'Menyediakan konteks lengkap saat ditanya dalam proses tinjauan lanjutan.',
      ],
      en: [
        'Tracking report progress transparently inside the Moderation Status screen in Settings.',
        'Providing accurate context when requested during secondary review.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Berusaha mengintimidasi moderator atau menggunakan metode teknis untuk melewati filter pemeriksaan AI.',
        'Membuat kembali konten yang sudah ditandai melanggar dengan mengubah sedikit ejaan kata.',
      ],
      en: [
        'Attempting to intimidate moderators or evade AI screening filters through obfuscated spelling tricks.',
        'Re-uploading previously removed violating content using minor edits.',
      ],
    },
    enforcementActions: {
      id: [
        'Klasifikasi risiko AI otomatis (Rendah, Sedang, Tinggi, Kritis) yang diteruskan ke antrean moderator manusia.',
        'Keputusan terdokumentasi beserta referensi pasal Panduan Komunitas yang relevan.',
      ],
      en: [
        'Automated AI risk triage (Low, Medium, High, Critical) routed to human moderator queues.',
        'Documented enforcement decisions citing the exact Community Guideline section applied.',
      ],
    },
  },
  {
    number: 27,
    category: 'governance',
    title: {
      id: '27. Peringatan, Pembatasan, Penghapusan Konten, Penangguhan, dan Pemblokiran Akun',
      en: '27. Warnings, Restrictions, Content Removal, Suspensions, and Account Bans',
    },
    explanation: {
      id: 'Tingkat sanksi di Jivlo bersifat proporsional berdasarkan tingkat keparahan pelanggaran, dampak keselamatan, dan riwayat akun. Tindakan meliputi peringatan resmi, pengurangan visibilitas feed, penghapusan konten, pembatasan fitur (LIVE/komentar/Market/Driver), penangguhan sementara, hingga pemblokiran permanen.',
      en: 'Enforcement actions on Jivlo are proportionate to violation severity, safety risk, and account history. Measures range from formal warnings and feed-reach reduction to content removal, feature locks (LIVE/comments/Market/Driver), temporary suspensions, and permanent account bans.',
    },
    allowedExamples: {
      id: [
        'Mempelajari alasan sanksi pada notifikasi moderasi dan memperbaiki kepatuhan unggahan berikutnya.',
        'Menggunakan mekanisme banding resmi bila meyakini sanksi terjadi karena kekeliruan konteks.',
      ],
      en: [
        'Reviewing enforcement notices to understand rule boundaries and improve future compliance.',
        'Submitting an official appeal when believing an action resulted from misunderstood context.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Membuat akun baru ("ban evasion") untuk menghindari penangguhan atau pemblokiran permanen yang sedang berlaku.',
        'Mengabaikan peringatan resmi dan terus mengunggah pelanggaran serupa.',
      ],
      en: [
        'Creating new accounts to evade an active suspension or permanent ban.',
        'Ignoring formal strikes and continuing identical policy violations.',
      ],
    },
    enforcementActions: {
      id: [
        'Pencatatan riwayat sanksi pada akun dan pengiriman pemberitahuan detail kepada pengguna.',
        'Penangguhan bertahap hingga pemblokiran permanen bagi pelanggar berat atau pengelak sanksi.',
      ],
      en: [
        'Recording strike history on the account and delivering clear enforcement notifications.',
        'Progressive suspension escalating to permanent ban for severe offenders or ban evaders.',
      ],
    },
  },
  {
    number: 28,
    category: 'governance',
    title: {
      id: '28. Mekanisme Banding Apabila Pengguna Merasa Keputusan Moderasi Keliru',
      en: '28. Appeals Mechanism for Disputed Moderation Decisions',
    },
    explanation: {
      id: 'Jika Anda meyakini konten atau akun Anda dikenai sanksi secara keliru oleh pemeriksaan otomatis maupun moderator, Anda berhak mengajukan banding resmi langsung melalui Pusat Moderasi & Pelaporan Jivlo. Setiap banding akan ditinjau ulang oleh peninjau manusia yang independen.',
      en: 'If you believe your content or account was mistakenly actioned by automated screening or a moderator, you have the right to submit an official appeal directly through the Jivlo Moderation & Reporting Center. Every appeal is re-evaluated by an independent human reviewer.',
    },
    allowedExamples: {
      id: [
        'Menjelaskan konteks edukasi, berita, atau seni yang terlewat oleh deteksi otomatis saat mengajukan banding.',
        'Melampirkan informasi klarifikasi yang sopan dan berbasis fakta pada formulir banding.',
      ],
      en: [
        'Explaining educational, news, or artistic context overlooked by automated filters in your appeal.',
        'Providing polite, fact-based clarification in the appeal submission form.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menggunakan formulir banding untuk mengancam petugas moderator atau mengirimkan teks spam.',
        'Mengajukan banding berulang kali atas pelanggaran berat yang sudah diputuskan final tanpa bukti baru.',
      ],
      en: [
        'Using the appeal form to threaten moderators or submit abusive spam.',
        'Flooding duplicate appeals for finalized severe violations without new evidence.',
      ],
    },
    enforcementActions: {
      id: [
        'Apabila banding disetujui: konten dipulihkan, catatan teguran dicabut, dan pembatasan akun diangkat.',
        'Apabila banding ditolak: keputusan akhir disertai penjelasan ringkas alasan penegakan aturan.',
      ],
      en: [
        'If appeal approved: content is restored, strike record is cleared, and restrictions are lifted.',
        'If appeal denied: final status is updated with a clear explanation of the policy basis.',
      ],
    },
  },
  {
    number: 29,
    category: 'governance',
    title: {
      id: '29. Kebijakan Pengulangan Pelanggaran',
      en: '29. Repeat Violation Policy',
    },
    explanation: {
      id: 'Jivlo menerapkan sistem akumulasi pelanggaran (strike). Pelanggaran ringan yang berulang menunjukkan pengabaian terhadap keselamatan komunitas dan akan memicu eskalasi sanksi otomatis, mulai dari pembatasan unggahan 24 jam, pembatasan fitur selama 7–30 hari, hingga penutupan akun permanen.',
      en: 'Jivlo enforces a cumulative strike system. Repeated minor violations demonstrate disregard for community safety and trigger automatic penalty escalation—from 24-hour posting cooldowns and 7–30 day feature locks to permanent account termination.',
    },
    allowedExamples: {
      id: [
        'Memperbaiki pola konten setelah menerima teguran pertama sehingga riwayat akun kembali bersih seiring waktu.',
        'Membaca Panduan Komunitas secara berkala sebelum memublikasikan konten sensitif.',
      ],
      en: [
        'Adjusting content habits after an initial warning so account standing remains healthy over time.',
        'Reviewing Community Guidelines before publishing borderline or sensitive topics.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Mengulang pelanggaran hak cipta, spam, pelecehan, atau manipulasi Market setelah berulang kali diperingatkan.',
        'Membagi pelanggaran ke beberapa akun cadangan untuk menghindari batas teguran.',
      ],
      en: [
        'Repeating copyright infringement, spam, harassment, or Market manipulation after prior warnings.',
        'Spreading violations across backup accounts to evade cumulative strike limits.',
      ],
    },
    enforcementActions: {
      id: [
        'Eskalasi bobot teguran secara bertingkat dan pencabutan akses monetisasi/Star maupun status penjual/Driver terverifikasi.',
        'Pemblokiran permanen seluruh akun terhubung bila ambang batas pelanggaran terlampaui.',
      ],
      en: [
        'Escalating strike penalties and revoking Star monetization or verified Seller/Driver privileges.',
        'Permanent closure of all linked accounts once repeat-offense thresholds are exceeded.',
      ],
    },
  },
  {
    number: 30,
    category: 'governance',
    title: {
      id: '30. Pembaruan Panduan Komunitas',
      en: '30. Updates to the Community Guidelines',
    },
    explanation: {
      id: 'Seiring perkembangan teknologi (termasuk AI dan fitur baru Jivlo) serta standar keselamatan global, Jivlo dapat memperbarui Panduan Komunitas secara berkala. Perubahan material akan diberitahukan melalui Pengumuman Jivlo dan menu Pusat Pengaturan agar seluruh pengguna selalu terinformasi.',
      en: 'As technology evolves (including AI and new Jivlo features) alongside global safety standards, Jivlo may update these Community Guidelines periodically. Material updates are communicated via Jivlo Announcements and the Settings Center so all users remain informed.',
    },
    allowedExamples: {
      id: [
        'Memeriksa tanggal pembaruan terbaru di bagian atas Panduan Komunitas dan memberikan masukan melalui Pusat Bantuan.',
        'Mengaktifkan notifikasi "Pengumuman Jivlo" agar tidak tertinggal informasi kebijakan penting.',
      ],
      en: [
        'Checking the latest effective date at the top of Community Guidelines and sharing feedback via Help Center.',
        'Enabling "Jivlo Announcements" notifications to stay updated on important policy changes.',
      ],
    },
    prohibitedExamples: {
      id: [
        'Menggunakan alasan tidak membaca pembaruan terbaru untuk melanjutkan aktivitas yang membahayakan komunitas.',
        'Menyebarkan versi palsu atau kutipan aturan yang dimanipulasi atas nama Jivlo.',
      ],
      en: [
        'Citing unfamiliarity with updated rules to continue harmful or unsafe conduct.',
        'Distributing forged or altered excerpts of Jivlo rules.',
      ],
    },
    enforcementActions: {
      id: [
        'Penyesuaian sistem penyaringan AI dan pelatihan moderator mengikuti versi panduan terbaru yang berlaku.',
        'Pemberitahuan penyesuaian kebijakan sebelum penerapan aturan baru pada fitur komersial atau monetisasi.',
      ],
      en: [
        'Updating AI screening classifiers and moderator rubrics to align with the latest active guidelines.',
        'Advance policy notices prior to enforcing new rules on commercial or monetization features.',
      ],
    },
  },
];

export function getGuidelineTitle(section: CommunityGuidelineSection, lang: AppLanguage): string {
  return lang === 'en' ? section.title.en : section.title.id;
}
