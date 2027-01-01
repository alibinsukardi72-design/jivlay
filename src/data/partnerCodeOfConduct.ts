export interface CodeOfConductSection {
  title: string;
  items: { number: number; text: string }[];
}

export interface PartnerEthicsQuestion {
  id: number;
  q: string;
  options: string[];
  answer: number;
}

export const PARTNER_CODE_OF_CONDUCT_TITLE = 'ADAB DAN AKHLAK PARTNER JIVLAY';
export const PARTNER_CODE_OF_CONDUCT_SUBTITLE = 'JIVLAY Partner Code of Conduct';
export const PARTNER_ETHICS_CHECKBOX_LABEL =
  'Saya telah membaca, memahami, dan menyetujui Adab dan Akhlak Partner JIVLAY';

export const PARTNER_ETHICS_TOTAL_QUESTIONS = 10;
export const PARTNER_ETHICS_PASS_CORRECT = 8;
export const PARTNER_ETHICS_PASS_SCORE = 80;

export const PARTNER_CODE_OF_CONDUCT_SECTIONS: CodeOfConductSection[] = [
  {
    title: 'Bagian Kesatu: Salam, Hormat, dan Penampilan',
    items: [
      {
        number: 1,
        text: 'Partner wajib mengucapkan salam kepada Customer pada awal perjalanan, seperti selamat pagi, selamat siang, selamat malam, atau assalamualaikum, serta memperlakukan Customer dengan penuh hormat layaknya raja dan ratu.',
      },
      {
        number: 2,
        text: 'Partner wajib menjaga kerapian dan kebersihan diri, menggunakan atribut resmi JIVLAY berupa jaket pemantul cahaya beridentitas, celana panjang, dan sepatu, membawa jas hujan, serta disarankan menggunakan wewangian secukupnya demi kenyamanan Customer.',
      },
      {
        number: 3,
        text: 'Partner wajib menawarkan helm kepada Customer dan menanyakan rute perjalanan yang dikehendaki.',
      },
      {
        number: 4,
        text: 'Partner wajib membantu membawakan barang bawaan Customer seperlunya dan mengucapkan terima kasih pada akhir perjalanan.',
      },
      {
        number: 5,
        text: 'Partner dilarang berkata kasar, membentak, serta melakukan perbuatan yang menimbulkan ketidaknyamanan bagi Customer.',
      },
    ],
  },
  {
    title: 'Bagian Kedua: Aman di Jalan',
    items: [
      {
        number: 6,
        text: 'Partner wajib mematuhi rambu lalu lintas dan ketentuan batas kecepatan, serta dilarang berkendara secara ugal-ugalan.',
      },
      {
        number: 7,
        text: 'Partner wajib dalam keadaan sehat, memiliki Surat Izin Mengemudi (SIM) dan Surat Tanda Nomor Kendaraan (STNK) yang masih berlaku, serta memeriksa dan memastikan kendaraan dalam kondisi layak jalan sebelum beroperasi.',
      },
      {
        number: 8,
        text: 'Partner dan Customer wajib menggunakan helm berstandar nasional selama perjalanan, dan Partner dilarang mengangkut lebih dari satu orang Customer.',
      },
      {
        number: 9,
        text: 'Partner dilarang membawa senjata tajam, senjata api, bahan peledak, serta benda lain yang membahayakan keselamatan Customer dan pengguna jalan lainnya selama menjalankan pesanan.',
      },
      {
        number: 10,
        text: 'Partner dilarang menggunakan telepon genggam, merokok, serta berkendara dalam keadaan mengantuk atau di bawah pengaruh minuman beralkohol dan obat-obatan terlarang.',
      },
      {
        number: 11,
        text: 'Partner wajib mengutamakan keselamatan Customer di atas kecepatan perjalanan.',
      },
    ],
  },
  {
    title: 'Bagian Ketiga: Jujur dan Amanah',
    items: [
      {
        number: 12,
        text: 'Partner dilarang menggunakan dokumen palsu, serta wajib menggunakan kendaraan dan tanda nomor kendaraan yang sama dengan yang terdaftar dalam aplikasi.',
      },
      {
        number: 13,
        text: 'Partner dilarang memindahtangankan akun kepada pihak lain.',
      },
      {
        number: 14,
        text: 'Partner dilarang menolak pesanan tanpa alasan yang dapat dipertanggungjawabkan.',
      },
      {
        number: 15,
        text: 'Partner dilarang meminta pembayaran di luar tarif yang ditetapkan dalam aplikasi.',
      },
      {
        number: 16,
        text: 'Partner dilarang melakukan pesanan fiktif dan segala bentuk kecurangan untuk memperoleh keuntungan.',
      },
      {
        number: 17,
        text: 'Partner wajib menjaga kerahasiaan data Customer dan dilarang menghubunginya di luar kepentingan pesanan.',
      },
      {
        number: 18,
        text: 'Partner wajib melaporkan dan mengembalikan barang Customer yang tertinggal.',
      },
      {
        number: 19,
        text: 'Partner wajib memenuhi ketentuan setoran dan bagi hasil sesuai yang ditetapkan dalam aplikasi.',
      },
      {
        number: 20,
        text: 'Partner dilarang melakukan perbuatan yang termasuk tindak pidana, antara lain pelecehan, pencurian, penggelapan barang Customer, dan penganiayaan. Partner yang terbukti melakukannya dikenakan pencabutan status Partner dan dilaporkan kepada pihak kepolisian.',
      },
      {
        number: 21,
        text: 'Partner yang melanggar Adab dan Akhlak ini dikenakan sanksi berupa peringatan, penangguhan akun, hingga pencabutan status Partner.',
      },
    ],
  },
];

export const PARTNER_ETHICS_EXAM_QUESTIONS: PartnerEthicsQuestion[] = [
  {
    id: 1,
    q: 'Apa yang wajib dilakukan Partner kepada Customer pada awal perjalanan?',
    options: [
      'Mengucapkan salam dan memperlakukan Customer dengan penuh hormat layaknya raja dan ratu',
      'Langsung berangkat tanpa berbicara agar lebih cepat sampai',
      'Meminta tambahan biaya sebelum memulai perjalanan',
      'Menentukan sendiri rute tanpa menanyakan Customer',
    ],
    answer: 0,
  },
  {
    id: 2,
    q: 'Atribut resmi JIVLAY apa saja yang wajib digunakan Partner saat beroperasi?',
    options: [
      'Kaos bebas dan sandal jepit agar santai',
      'Jaket pemantul cahaya beridentitas, celana panjang, dan sepatu',
      'Jaket tanpa identitas dan celana pendek',
      'Jas hujan saja tanpa sepatu',
    ],
    answer: 1,
  },
  {
    id: 3,
    q: 'Apa kewajiban Partner sebelum berangkat dan saat mengakhiri perjalanan bersama Customer?',
    options: [
      'Menawarkan helm, menanyakan rute yang dikehendaki, membantu membawakan barang bawaan seperlunya, dan mengucapkan terima kasih',
      'Memilih rute sendiri tanpa bertanya dan langsung pergi setelah Customer turun',
      'Meminta Customer membawa barang sendiri tanpa menawarkan helm',
      'Meminta tip tambahan setelah perjalanan selesai',
    ],
    answer: 0,
  },
  {
    id: 4,
    q: 'Prinsip apa yang wajib diutamakan Partner saat berkendara di jalan raya?',
    options: [
      'Kecepatan perjalanan agar bisa menerima lebih banyak pesanan',
      'Mematuhi rambu lalu lintas, ketentuan batas kecepatan, dan mengutamakan keselamatan Customer di atas kecepatan perjalanan',
      'Berkendara ugal-ugalan selama Customer tidak mengeluh',
      'Menerobos lampu merah jika jalan terlihat sepi',
    ],
    answer: 1,
  },
  {
    id: 5,
    q: 'Bagaimana ketentuan penggunaan helm dan jumlah Customer selama perjalanan?',
    options: [
      'Hanya Partner yang wajib memakai helm dan boleh membawa dua orang Customer',
      'Helm tidak wajib dipakai untuk perjalanan jarak dekat',
      'Partner dan Customer wajib menggunakan helm berstandar nasional, dan Partner dilarang mengangkut lebih dari satu orang Customer',
      'Customer tidak perlu memakai helm jika buru-buru',
    ],
    answer: 2,
  },
  {
    id: 6,
    q: 'Hal apa saja yang DILARANG dilakukan Partner selama menjalankan pesanan di jalan?',
    options: [
      'Membawa jas hujan dan menggunakan wewangian secukupnya',
      'Memeriksa kendaraan agar layak jalan sebelum beroperasi',
      'Membawa senjata tajam/senjata api/bahan peledak, menggunakan telepon genggam, merokok, atau berkendara saat mengantuk dan di bawah pengaruh alkohol/obat terlarang',
      'Memastikan SIM dan STNK masih berlaku',
    ],
    answer: 2,
  },
  {
    id: 7,
    q: 'Apa ketentuan terkait dokumen, kendaraan, dan akun Partner JIVLAY?',
    options: [
      'Partner boleh meminjamkan akun kepada teman atau keluarga saat libur',
      'Partner boleh menggunakan kendaraan berbeda selama mereknya mirip',
      'Partner dilarang menggunakan dokumen palsu, wajib memakai kendaraan dan tanda nomor kendaraan sesuai aplikasi, serta dilarang memindahtangankan akun kepada pihak lain',
      'Partner cukup menggunakan foto dokumen sementara meski belum sesuai',
    ],
    answer: 2,
  },
  {
    id: 8,
    q: 'Tindakan apa yang DILARANG Partner terkait pesanan dan tarif dari Customer?',
    options: [
      'Menerima pembayaran sesuai tarif yang ditetapkan dalam aplikasi',
      'Menolak pesanan tanpa alasan yang dapat dipertanggungjawabkan, meminta pembayaran di luar tarif aplikasi, serta melakukan pesanan fiktif',
      'Menanyakan rute perjalanan yang dikehendaki Customer',
      'Memenuhi ketentuan setoran dan bagi hasil dalam aplikasi',
    ],
    answer: 1,
  },
  {
    id: 9,
    q: 'Apa kewajiban Partner terhadap data pribadi Customer dan barang Customer yang tertinggal?',
    options: [
      'Menghubungi Customer di luar kepentingan pesanan kapan saja',
      'Menyimpan barang Customer yang tertinggal tanpa melapor',
      'Menjaga kerahasiaan data Customer, dilarang menghubunginya di luar kepentingan pesanan, serta wajib melaporkan dan mengembalikan barang Customer yang tertinggal',
      'Membagikan nomor kontak Customer kepada pihak lain',
    ],
    answer: 2,
  },
  {
    id: 10,
    q: 'Apa sanksi bagi Partner yang terbukti melakukan tindak pidana seperti pelecehan, pencurian, penggelapan barang Customer, atau penganiayaan?',
    options: [
      'Hanya teguran lisan tanpa sanksi lanjutan',
      'Penangguhan akun selama satu hari saja',
      'Pencabutan status Partner dan dilaporkan kepada pihak kepolisian',
      'Dibiarkan tetap beroperasi tanpa pemeriksaan',
    ],
    answer: 2,
  },
];
