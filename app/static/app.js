'use strict';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rup = n => 'Rp ' + Math.round(Number(n || 0)).toLocaleString('id-ID');
const dt = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

let token = sessionStorage.getItem('p2b_token') || localStorage.getItem('p2b_token') || '';
let user = null;
let current = 'beranda';
let sub = 'profil';
let mod = 'komersial';
let marketTab = 'sicantik';
let internalPage = 'dashboard';
let pendingModule = null;
let pendingAction = null;
let rows = [];
let dash = {};
let poll = null;
let editing = null;
let formModule = '';
let formData = {};
let search = '';
let publicNewsList = [];
let publicCateringPartners = [];
let publicTicketingPartners = [];
let pubCalMonth = dt().slice(0, 7);
let pubAvailability = { month: '', rumah_singgah: [], persewaan: [] };
let newsSlideIdx = 0;
let newsSlideTimer = null;

const defaultHomeSlides = [
  {
    title: 'Layanan Pemesanan Online Fasilitas, Catering, dan Perjalanan Dinas P2B',
    date: 'Info Resmi P2B',
    summary: 'Sivitas akademika, unit kerja, dan masyarakat dapat memeriksa ketersediaan kamar Rumah Singgah, ruang pertemuan, serta mengajukan pemesanan langsung melalui portal P2B.',
    image: '',
    link: ''
  },
  {
    title: 'Peningkatan Fasilitas Rumah Singgah & Ruang Pertemuan Kampus',
    date: 'Unit Komersial & Aset',
    summary: 'Tersedia 12 kamar tamu Reguler dan VIP serta hall pertemuan berkapasitas hingga 200 orang untuk kebutuhan akademik, seminar, dan tamu universitas.',
    image: '',
    link: ''
  },
  {
    title: 'Kemitraan Usaha & Perjanjian Kerja Sama (PKS) BLU UIN Malang',
    date: 'Kerja Sama P2B',
    summary: 'P2B membuka peluang kemitraan bagi instansi, dunia usaha, penyedia katering halal, dan biro perjalanan dalam ekosistem Badan Layanan Umum UIN Maulana Malik Ibrahim Malang.',
    image: '',
    link: ''
  }
];

/* ==========================================================================
   DATA MASTER KELEMBAGAAN P2B UIN MAULANA MALIK IBRAHIM MALANG
   ========================================================================== */
const modules = [
  ['komersial', 'Komersial & Aset', '01', 'Pemanfaatan aset universitas, rumah singgah, laundry, kantin, persewaan, katering kampus, serta ticketing & travel dinas.'],
  ['klinik', 'Klinik Pratama', '02', 'Pelayanan medis primer dokter umum dan gigi, BPJS Kesehatan, MCU civitas, dan homecare.'],
  ['press', 'UIN Maliki Press', '03', 'Penerbitan buku referensi, monograf, buku ajar, e-book, pencetakan, hak cipta (HKI) dan royalti.'],
  ['diklat', 'Pendidikan & Pelatihan', '04', 'Daycare ramah anak, Labschool PAUD, pelatihan profesi, kursus bahasa dan sertifikasi kompetensi BNSP.'],
  ['lph', 'Lembaga Pemeriksa Halal', '05', 'Jasa pemeriksaan teknis, audit kehalalan produk pangan, obat, dan kosmetik berstandar BPJPH.'],
  ['halal', 'Halal Center', '06', 'Pelatihan penyelia halal, pendampingan sertifikasi halal UMKM, edukasi dan inkubasi halal kampus.']
];

const people = [
  ['Kepala P2B', 'Dr. H. Suud Fuadi, S.HI., M.EI'],
  ['Sekretaris', 'Dr. Choirul Rozi, M.Pd'],
  ['Manajer Operasional', 'Dr. Diah Ambarumi Munawaroh, M.Pd'],
  ['Manajer Keuangan & Risiko', 'Dr. Sulis Rochayatun, M.Akun'],
  ['Manajer Marketing & IT', 'Akhmad Farroh Hasan, S.HI., M.Si'],
  ['Divisi Komersial & Aset', 'Dr. Nihayatu Aslamatis Solekah, S.E., M.M'],
  ['Divisi Klinik', 'dr. Ikrimah'],
  ['Divisi UIN Press', 'Benny Afwadzi, M.Hum'],
  ['Divisi Pendidikan & Pelatihan', 'Dessy Putri Wahyuningtyas, M.Pd'],
  ['Divisi LPH', 'Prilya Dewi Fitriasari, M.Sc'],
  ['Divisi Halal Center', 'Eny Yulianti, S.Si., M.Si']
];

const roadmap = [
  ['2025', 'Penguatan Tata Kelola', 'Penyusunan data dasar pendapatan dan aset, penetapan SOP layanan, serta penataan sistem pelaporan kinerja.'],
  ['2026', 'Pengembangan & Integrasi Layanan', 'Pelaksanaan rencana bisnis divisi, pengembangan layanan katering dan perjalanan dinas, serta integrasi pembayaran non-tunai.'],
  ['2027', 'Perluasan Kemitraan', 'Penguatan kerja sama dengan instansi dan dunia usaha, diversifikasi layanan, serta optimalisasi aset produktif.'],
  ['2028', 'Pengembangan Usaha & Hilirisasi', 'Hilirisasi hasil riset universitas, perluasan kerja sama aset skala besar, dan pemantapan layanan terpadu.'],
  ['2029', 'Kemandirian & Keberlanjutan', 'Pengelolaan layanan usaha yang mandiri, akuntabel, dan berkelanjutan sebagai penopang BLU universitas.']
];

const priorities = [
  'Penguatan tata kelola keuangan, RBA, indikator kinerja, dan manajemen risiko BLU',
  'Pengelolaan kantin non-tunai (QRIS), layanan katering kampus, perjalanan dinas, dan kemitraan tenant',
  'Perluasan layanan pemeriksaan kehalalan LPH dan pendampingan sertifikasi halal UMKM di Halal Center',
  'Pengembangan layanan Klinik Pratama, MCU berkala, BPJS Kesehatan, dan homecare civitas',
  'Penyelenggaraan Labschool, Daycare, dan pelatihan profesi bersertifikat BNSP',
  'Penerbitan buku cetak maupun digital UIN Maliki Press serta pengelolaan royalti penulis',
  'Optimalisasi penyewaan gedung, ruang pertemuan, Rumah Singgah, dan lahan kampus',
  'Penguatan sistem informasi layanan terpadu dan hilirisasi produk riset akademik'
];

const offerings = {
  klinik: [
    'Klinik Pratama & pelayanan dokter umum dan gigi',
    'Layanan faskes BPJS Kesehatan & rujukan medis',
    'Paket Medical Check-Up (MCU) berkala civitas',
    'Apotek penunjang, penyuluhan & homecare civitas'
  ],
  press: [
    'Penerbitan buku ajar, referensi cetak & e-book',
    'Pengelolaan naskah, editorial & tata letak ilmiah',
    'Pencatatan royalti penulis transparan & sistematis',
    'Distribusi nasional, pameran buku & pemasaran'
  ],
  diklat: [
    'Daycare modern & ramah anak bagi keluarga civitas',
    'Labschool pendidikan anak usia dini percontohan',
    'Pelatihan profesi, kursus bahasa & sertifikasi BNSP',
    'Workshop peningkatan kompetensi dosen & tenaga kependidikan'
  ],
  lph: [
    'Pemeriksaan teknis kehalalan produk pangan & kosmetika',
    'Pemberdayaan auditor halal teregistrasi BPJPH',
    'Uji laboratorium dan audit lapangan terakreditasi',
    'Kemitraan strategis dengan pelaku industri dan UMKM'
  ],
  halal: [
    'Pelatihan dan sertifikasi Penyelia Halal resmi',
    'Pendampingan sertifikasi halal gratis / self-declare UMKM',
    'Edukasi dan literasi kesadaran produk halal bagi masyarakat',
    'Inkubasi dan pengembangan ekosistem halal kampus'
  ]
};

const internalNames = {
  dashboard: 'Ringkasan Operasional P2B',
  sicakep_app: 'SiCAKeP • Anggaran, Kegiatan & Pendapatan',
  service_control: 'SiCanTik • Catering & Ticketing',
  catering_app: 'Layanan Catering P2B',
  ticketing_app: 'Ticketing & Travel P2B',
  pks: 'Perjanjian Kerja Sama (PKS)',
  tagihan: 'Tagihan & Piutang',
  tugas: 'Kewajiban & Tugas PKS',
  laundry: 'Maliki Laundry',
  rumah_reservasi: 'Rumah Singgah • Reservasi',
  rumah_transaksi: 'Rumah Singgah • Keuangan',
  rumah_stok: 'Rumah Singgah • Persediaan',
  kantin: 'Pengelolaan Kantin Kampus',
  persewaan: 'Persewaan Aset & Ruang',
  pesanan_merch: 'Pesanan Merchandise',
  kinerja_divisi: 'Kinerja & Program Divisi',
  berita: 'Publikasi Berita',
  kontak: 'Pesan Kontak Masuk',
  users: 'Manajemen Pengguna',
  audit: 'Log Audit Aktivitas',
  migrasi: 'Impor & Migrasi Data'
};

const DIVS = [
  ['komersial', 'Komersial & Aset'],
  ['klinik', 'Klinik Pratama'],
  ['uin_press', 'UIN Maliki Press'],
  ['pendidikan', 'Pendidikan & Pelatihan'],
  ['lph', 'LPH (Pemeriksa Halal)'],
  ['halal_center', 'Halal Center'],
  ['p2b', 'P2B / Umum']
];

const ROLES = [
  ['kepala', 'Kepala P2B'],
  ['sekretaris', 'Sekretaris'],
  ['manajer_operasional', 'Manajer Operasional'],
  ['manajer_keuangan', 'Manajer Keuangan & Risiko'],
  ['manajer_it', 'Manajer Marketing & IT'],
  ['kepala_divisi', 'Kepala Divisi'],
  ['ppk', 'PPK (Pejabat Pembuat Komitmen)'],
  ['bendahara', 'Bendahara Pengeluaran'],
  ['perencana', 'Perencana / Staf PPK'],
  ['operator', 'Operator Divisi / Admin P2B'],
  ['viewer', 'Pembaca / Auditor'],
  ['pemesan', 'Pemesan (Catering & Ticketing)'],
  ['mitra_catering', 'Mitra Catering'],
  ['mitra_travel', 'Mitra Travel / Ticketing']
];

const LOCS = [
  ['k1p', 'Ma’had Putera Kampus 1'],
  ['k3p', 'Ma’had Putra Kampus 3'],
  ['k3w', 'Ma’had Putri Kampus 3']
];

const ASSETS = [
  ...Array.from({ length: 12 }, (_, i) => ['K' + String(i + 1).padStart(2, '0'), 'Kamar ' + String(i + 1).padStart(2, '0')]),
  ['HB4', 'Hall Besar Lt. 4'],
  ['HK3A', 'Hall Kecil A Lt. 3'],
  ['HK3B', 'Hall Kecil B Lt. 3']
];

const S = {
  pks: [
    ['number', 'Nomor PKS'],
    ['title', 'Judul / Objek PKS'],
    ['partner', 'Nama Mitra'],
    ['division', 'Divisi', 'select', DIVS],
    ['start', 'Tanggal Mulai', 'date'],
    ['end', 'Tanggal Akhir', 'date'],
    ['value', 'Nilai PKS (Rp)', 'number'],
    ['stage', 'Tahap', 'select', [['active', 'Aktif'], ['draft', 'Draft'], ['terminated', 'Dihentikan']]],
    ['pic', 'PIC Penanggung Jawab'],
    ['terms', 'Klausul / Catatan Penting', 'textarea'],
    ['doc', 'URL / Berkas Dokumen']
  ],
  tagihan: [
    ['number', 'Nomor Tagihan'],
    ['contractId', 'ID PKS terkait (opsional)'],
    ['division', 'Divisi', 'select', DIVS],
    ['amount', 'Jumlah Tagihan (Rp)', 'number'],
    ['due', 'Jatuh Tempo', 'date'],
    ['note', 'Keterangan'],
    ['payments', 'Riwayat Pembayaran (JSON)', 'json']
  ],
  tugas: [
    ['title', 'Uraian Kewajiban / Tugas'],
    ['contractId', 'ID PKS'],
    ['division', 'Divisi', 'select', DIVS],
    ['due', 'Batas Waktu', 'date'],
    ['pic', 'PIC Penanggung Jawab'],
    ['status', 'Status', 'select', [['open', 'Belum Selesai'], ['done', 'Selesai']]],
    ['priority', 'Prioritas', 'select', [['Tinggi', 'Tinggi'], ['Sedang', 'Sedang'], ['Rendah', 'Rendah']]]
  ],
  laundry: [
    ['date', 'Tanggal', 'date'],
    ['site', 'Lokasi Cabang', 'select', LOCS],
    ['type', 'Jenis Transaksi', 'select', [['income', 'Pendapatan'], ['expense', 'Pengeluaran']]],
    ['category', 'Kategori Layanan'],
    ['amount', 'Nominal (Rp)', 'number'],
    ['method', 'Metode Pembayaran', 'select', [['Tunai', 'Tunai'], ['Transfer', 'Transfer Bank'], ['QRIS', 'QRIS']]],
    ['note', 'Keterangan']
  ],
  rumah_reservasi: [
    ['code', 'Kode Reservasi'],
    ['assetId', 'Kamar / Hall', 'select', ASSETS],
    ['guest', 'Penyewa / Nama Tamu'],
    ['contact', 'Kontak / No. HP'],
    ['start', 'Check-in / Mulai', 'date'],
    ['end', 'Check-out / Selesai', 'date'],
    ['status', 'Status', 'select', [['Dipesan', 'Terpesan (Booked)'], ['Check-in', 'Terisi (Check-in)'], ['Selesai', 'Selesai'], ['Dibatalkan', 'Dibatalkan']]],
    ['total', 'Total Tagihan (Rp)', 'number'],
    ['note', 'Catatan Tambahan']
  ],
  rumah_transaksi: [
    ['date', 'Tanggal', 'date'],
    ['type', 'Jenis Transaksi', 'select', [['Pendapatan', 'Pendapatan'], ['Pengeluaran', 'Pengeluaran']]],
    ['category', 'Kategori'],
    ['bookingId', 'ID Reservasi Terkait'],
    ['amount', 'Nominal (Rp)', 'number'],
    ['stage', 'Tahap Pembayaran', 'select', [['DP', 'DP (Uang Muka)'], ['Lunas', 'Lunas'], ['Tidak terkait', 'Operasional Rutin']]],
    ['note', 'Keterangan']
  ],
  rumah_stok: [
    ['name', 'Nama Barang / Linen'],
    ['unit', 'Satuan (Pcs/Set/Box)'],
    ['quantity', 'Jumlah Stok Tersedia', 'number'],
    ['min', 'Batas Stok Minimum', 'number'],
    ['note', 'Catatan']
  ],
  kantin: [
    ['date', 'Tanggal', 'date'],
    ['tenant', 'Nama Tenant / Gerai'],
    ['type', 'Jenis Transaksi', 'select', [['income', 'Pendapatan / Bagi Hasil'], ['expense', 'Pengeluaran / Biaya']]],
    ['category', 'Kategori'],
    ['amount', 'Nominal (Rp)', 'number'],
    ['method', 'Metode Pembayaran', 'select', [['Tunai', 'Tunai'], ['Transfer', 'Transfer'], ['QRIS', 'QRIS']]],
    ['note', 'Keterangan']
  ],
  persewaan: [
    ['code', 'Kode Sewa'],
    ['asset', 'Kode / Nama Fasilitas Aset'],
    ['category', 'Kategori', 'select', [['Gedung', 'Gedung Serbaguna'], ['Ruang', 'Ruang Pertemuan / Kelas'], ['Lahan', 'Lahan / Area Terbuka'], ['Kendaraan', 'Kendaraan Operasional'], ['Peralatan', 'Peralatan / Sound System']]],
    ['tenant', 'Nama Penyewa / Lembaga'],
    ['start', 'Tanggal Mulai', 'date'],
    ['end', 'Tanggal Selesai (Eksklusif)', 'date'],
    ['amount', 'Nilai Sewa (Rp)', 'number'],
    ['paid', 'Total Terbayar (Rp)', 'number'],
    ['status', 'Status', 'select', [['Dipesan', 'Dipesan'], ['Berjalan', 'Berjalan'], ['Selesai', 'Selesai'], ['Batal', 'Batal']]],
    ['note', 'Keterangan']
  ],
  pesanan_merch: [
    ['code', 'Kode Pesanan'],
    ['date', 'Tanggal', 'date'],
    ['product', 'Nama Produk'],
    ['variant', 'Varian / Ukuran'],
    ['qty', 'Jumlah', 'number'],
    ['total', 'Total (Rp)', 'number'],
    ['buyer', 'Nama Pemesan'],
    ['contact', 'Kontak / No. HP'],
    ['deliveryMethod', 'Pengambilan', 'select', [['Ambil di Kantor P2B', 'Ambil di Kantor P2B'], ['Antar Area Kampus', 'Antar Area Kampus']]],
    ['status', 'Status', 'select', [['Menunggu Konfirmasi', 'Menunggu Konfirmasi'], ['Diproses', 'Diproses'], ['Siap Diambil', 'Siap Diambil'], ['Selesai', 'Selesai'], ['Dibatalkan', 'Dibatalkan']]],
    ['note', 'Catatan']
  ],
  kinerja_divisi: [
    ['division', 'Divisi', 'select', DIVS],
    ['date', 'Tanggal Laporan', 'date'],
    ['program', 'Program / Kegiatan Strategis'],
    ['indicator', 'Indikator Kinerja Utama (IKU)'],
    ['target', 'Target Capaian'],
    ['realization', 'Realisasi / Progress Lapangan'],
    ['status', 'Status Capaian', 'select', [['Rencana', 'Rencana'], ['Berjalan', 'Sedang Berjalan'], ['Selesai', 'Selesai'], ['Tertunda', 'Tertunda']]],
    ['pic', 'PIC Penanggung Jawab'],
    ['note', 'Kendala & Rencana Tindak Lanjut', 'textarea']
  ],
  berita: [
    ['title', 'Judul Berita'],
    ['date', 'Tanggal Publikasi', 'date'],
    ['summary', 'Ringkasan Berita', 'textarea'],
    ['image', 'URL Gambar Berita (Opsional)'],
    ['link', 'Tautan Berita Lengkap'],
    ['published', 'Tampilkan ke Publik', 'checkbox']
  ],
  kontak: [
    ['date', 'Tanggal', 'date'],
    ['name', 'Nama Pengirim'],
    ['email', 'Email'],
    ['subject', 'Perihal / Subjek'],
    ['message', 'Isi Pesan', 'textarea'],
    ['status', 'Status Tindak Lanjut', 'select', [['Baru', 'Baru'], ['Diproses', 'Sedang Diproses'], ['Selesai', 'Selesai']]]
  ]
};

const moneyFields = new Set(['value', 'amount', 'paid', 'total']);

/* ==========================================================================
   API & AUTHENTICATION
   ========================================================================== */
async function api(path, method = 'GET', body) {
  let res = await fetch('/api' + path, {
    method,
    headers: {
      ...(token ? { 'Authorization': 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store'
  });
  let out = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      signout();
      throw Error('Sesi telah berakhir. Silakan masuk kembali.');
    }
    throw Error(typeof out.detail === 'string' ? out.detail : 'Permintaan gagal (' + res.status + ')');
  }
  return out;
}

function toast(t) {
  const el = $('toast');
  if (!el) return;
  el.textContent = t;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 3600);
}

function defaultInternalPageFor(u) {
  if (!u) return 'dashboard';
  if (u.role === 'mitra_catering') return 'catering_app';
  if (u.role === 'mitra_travel') return 'ticketing_app';
  if (u.role === 'pemesan') return 'service_control';
  if (['ppk', 'bendahara', 'perencana'].includes(u.role)) return 'sicakep_app';
  return 'dashboard';
}

const BAGIAN_GROUPS_FALLBACK = [
  { id: 'pimpinan', label: 'Pimpinan & Manajemen P2B' },
  { id: 'divisi', label: 'Kepala Divisi (6 Unit Usaha)' },
  { id: 'anggaran', label: 'Pengelola Anggaran & Audit (SiCAKeP)' },
  { id: 'sicantik', label: 'Layanan SiCanTik (Admin, Pemesan & Mitra)' }
];
let bagianGroups = [...BAGIAN_GROUPS_FALLBACK];
let bagianItems = [];
let bagianActiveGroup = 'all';
let bagianLoaded = false;

async function loadBagianCatalog() {
  if (bagianLoaded && bagianItems.length) return;
  try {
    const res = await api('/auth/bagian');
    if (Array.isArray(res.groups) && res.groups.length) bagianGroups = res.groups;
    if (Array.isArray(res.items)) bagianItems = res.items;
    bagianLoaded = true;
    populateBagianSelect(bagianActiveGroup);
  } catch (e) {
    console.warn('Gagal memuat daftar bagian:', e);
  }
}

function populateBagianSelect(groupFilter = 'all') {
  bagianActiveGroup = groupFilter;
  document.querySelectorAll('[data-bagian-group]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.bagianGroup === groupFilter);
  });
  const sel = $('loginBagianSelect');
  if (!sel) return;
  const prevVal = sel.value;
  let html = `<option value="">Semua Bagian (Otomatis sesuai akun)</option>`;
  const groupsToShow = groupFilter === 'all'
    ? bagianGroups
    : bagianGroups.filter(g => g.id === groupFilter);

  for (const g of groupsToShow) {
    const opts = bagianItems.filter(b => b.group === g.id);
    if (!opts.length) continue;
    html += `<optgroup label="${esc(g.label)}">${opts.map(b => `<option value="${esc(b.key)}">${esc(b.label)} — @${esc(b.username)}</option>`).join('')}</optgroup>`;
  }
  sel.innerHTML = html;
  if (prevVal && [...sel.options].some(o => o.value === prevVal)) {
    sel.value = prevVal;
  } else if (groupFilter !== 'all') {
    const first = bagianItems.find(b => b.group === groupFilter);
    if (first) sel.value = first.key;
  }
  updateBagianInfo(false);
}

function updateBagianInfo(fillUsername = true) {
  const sel = $('loginBagianSelect');
  const box = $('loginBagianInfo');
  const uIn = $('loginUsernameInput');
  if (!sel || !box) return;
  const item = bagianItems.find(b => b.key === sel.value);
  if (!item) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML = `
    <div><strong>${esc(item.label)}</strong> • Username: <code>${esc(item.username)}</code></div>
    <div style="margin-top:3px;">SiCAKeP: <b>${esc(item.sicakep_role)}</b> • SiCanTik: <b>${esc(item.sicantik_role)}</b></div>
    <div style="color:#4f6b61;margin-top:2px;">${esc(item.scope)}</div>
  `;
  if (fillUsername && uIn) {
    uIn.value = item.username;
  }
}

document.querySelectorAll('[data-bagian-group]').forEach(btn => {
  btn.onclick = () => populateBagianSelect(btn.dataset.bagianGroup);
});
if ($('loginBagianSelect')) {
  $('loginBagianSelect').onchange = () => updateBagianInfo(true);
}

function setAuthMode(mode) {
  document.querySelectorAll('[data-auth-mode]').forEach(b => {
    b.classList.toggle('active', b.dataset.authMode === mode);
  });
  if ($('loginForm')) $('loginForm').hidden = mode !== 'login';
  if ($('registerForm')) $('registerForm').hidden = mode !== 'register';
  if ($('authModalTitle')) {
    $('authModalTitle').textContent = mode === 'login' ? 'Masuk per Bagian' : 'Daftar Akun Pemesan';
  }
  if ($('authError')) $('authError').textContent = '';
}

function openAuthModal(mode = 'login', targetMod = null, action = null) {
  pendingModule = targetMod;
  pendingAction = action;
  setAuthMode(mode);
  updateBagianInfo(false);
  loadBagianCatalog();
  if ($('authOverlay')) $('authOverlay').hidden = false;
}

/* ==========================================================================
   ROUTING & NAVIGASI DINAMIS
   ========================================================================== */
function normalizeMarketTab(tab) {
  if (tab === 'catering' || tab === 'ticketing') return 'sicantik';
  return tab;
}

function nav(to, tab) {
  current = to;
  if (to === 'beranda' && tab) sub = tab;
  if (to === 'divisi' && tab) mod = tab;
  if (to === 'marketplace' && tab) marketTab = normalizeMarketTab(tab);
  const hashTab = to === 'marketplace' ? marketTab : tab;
  location.hash = to + (hashTab ? '/' + hashTab : '');
  if (to !== 'dashboard') {
    if ($('publicSite')) $('publicSite').hidden = false;
    if ($('internalApp')) $('internalApp').hidden = true;
    const f = document.querySelector('footer');
    if (f) f.hidden = false;
    updateAccessBtn();
  }
  draw();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bindNav() {
  document.querySelectorAll('[data-go]').forEach(b => {
    b.onclick = () => nav(b.dataset.go);
  });
  document.querySelectorAll('[data-nav]').forEach(b => {
    b.onclick = e => {
      e.preventDefault();
      nav(b.dataset.nav);
    };
  });
  document.querySelectorAll('.navbtn').forEach(b => {
    b.classList.toggle('active', b.dataset.go === current);
  });
  document.querySelectorAll('.dropdown-item[data-tab-nav]').forEach(b => {
    const [to, tab] = b.dataset.tabNav.split('|');
    b.classList.toggle('active', current === to && marketTab === tab);
    b.onclick = e => {
      e.preventDefault();
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      nav(to, tab);
    };
  });
  if ($('publicNav')) $('publicNav').classList.remove('open');
}

function draw() {
  bindNav();
  updateAccessBtn();
  const v = $('view');
  if (!v) return;

  if (current === 'beranda') v.innerHTML = homeView();
  else if (current === 'divisi') v.innerHTML = divisionView();
  else if (current === 'marketplace') v.innerHTML = marketplaceView();
  else if (current === 'berita') v.innerHTML = newsView();
  else if (current === 'kerjasama') v.innerHTML = cooperationView();
  else if (current === 'kontak') v.innerHTML = contactView();
  else if (current === 'sicakep') {
    if (user && token && user.is_staff) {
      v.innerHTML = sicakepView();
    } else if (user && !user.is_staff) {
      toast('Menu SiCAKeP hanya dapat diakses oleh akun internal P2B.');
      nav('beranda');
      return;
    } else if (token && !user) {
      v.innerHTML = '<main class="page container"><p class="subtle">Memverifikasi sesi P2B...</p></main>';
      return;
    } else {
      openAuthModal('login', 'public_sicakep');
      toast('Silakan masuk dengan akun internal P2B untuk mengakses SiCAKeP.');
      nav('beranda');
      return;
    }
  }
  else if (current === 'dashboard') {
    if (user) internal();
    else {
      openAuthModal('login');
      nav('beranda');
    }
    return;
  }

  attachViewListeners();
}

function head(k, title, desc = '') {
  return `<div class="kicker">${esc(k)}</div><h2 class="sectiontitle">${esc(title)}</h2>${desc ? `<p class="sectiondesc">${esc(desc)}</p>` : ''}`;
}

function tile(t) {
  return `
    <div class="card divisionbox">
      <div>
        <div class="glyph">${t[2]}</div>
        <h3>${esc(t[1])}</h3>
        <p>${esc(t[3])}</p>
      </div>
      <a class="arrowlink" href="#divisi/${t[0]}" data-tab-nav="divisi|${t[0]}">Lihat layanan &rarr;</a>
    </div>
  `;
}

function getHomeSlides() {
  return publicNewsList.length ? publicNewsList.slice(0, 6) : defaultHomeSlides;
}

function newsSliderSection() {
  const slides = getHomeSlides();
  if (newsSlideIdx >= slides.length) newsSlideIdx = 0;
  return `
    <section class="news-slider-section">
      <div class="news-slider-header">
        <div>${head('Berita Terbaru', 'Info & Berita P2B')}</div>
        <button class="ghost" data-go="berita">Semua Berita &rarr;</button>
      </div>
      <div class="news-slider-box" id="newsSliderBox">
        <button type="button" class="news-nav-btn prev" id="newsPrev" aria-label="Berita sebelumnya">&#8249;</button>
        <div class="news-track" id="newsTrack" style="transform:translateX(-${newsSlideIdx * 100}%);">
          ${slides.map((item, i) => `
            <article class="news-slide">
              <div class="news-slide-media">
                ${item.image ? `<img src="${esc(item.image)}" alt="${esc(item.title || 'Berita P2B')}">` : `
                  <div class="news-slide-placeholder">
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                    <span>Foto Berita ${i + 1}</span>
                  </div>
                `}
              </div>
              <div class="news-slide-body">
                <div class="news-slide-meta">
                  <span class="pill">Berita P2B</span>
                  <span>${esc(item.date || '')}</span>
                </div>
                <h3>${esc(item.title || 'Informasi P2B')}</h3>
                <p>${esc(item.summary || '')}</p>
                <div class="news-slide-actions">
                  ${item.link && /^https?:\/\//.test(item.link)
                    ? `<a class="btn sm" target="_blank" rel="noopener noreferrer" href="${esc(item.link)}">Baca Selengkapnya &rarr;</a>`
                    : `<button class="btn sm" data-go="berita">Lihat Berita &rarr;</button>`}
                </div>
              </div>
            </article>
          `).join('')}
        </div>
        <button type="button" class="news-nav-btn next" id="newsNext" aria-label="Berita berikutnya">&#8250;</button>
        <div class="news-dots" id="newsDots">
          ${slides.map((_, i) => `<button type="button" class="news-dot ${i === newsSlideIdx ? 'active' : ''}" data-slide-to="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
        </div>
      </div>
    </section>
  `;
}

function initNewsSlider() {
  if (newsSlideTimer) {
    clearInterval(newsSlideTimer);
    newsSlideTimer = null;
  }
  const box = $('newsSliderBox');
  const track = $('newsTrack');
  if (!box || !track) return;
  const total = track.children.length;
  if (total <= 1) return;

  const goTo = idx => {
    newsSlideIdx = (idx + total) % total;
    track.style.transform = `translateX(-${newsSlideIdx * 100}%)`;
    box.querySelectorAll('.news-dot').forEach((d, i) => d.classList.toggle('active', i === newsSlideIdx));
  };

  const startAuto = () => {
    if (newsSlideTimer) clearInterval(newsSlideTimer);
    newsSlideTimer = setInterval(() => goTo(newsSlideIdx + 1), 4500);
  };

  const prev = $('newsPrev');
  const next = $('newsNext');
  if (prev) prev.onclick = () => { goTo(newsSlideIdx - 1); startAuto(); };
  if (next) next.onclick = () => { goTo(newsSlideIdx + 1); startAuto(); };
  box.querySelectorAll('[data-slide-to]').forEach(d => {
    d.onclick = () => { goTo(Number(d.dataset.slideTo)); startAuto(); };
  });
  box.onmouseenter = () => { if (newsSlideTimer) clearInterval(newsSlideTimer); };
  box.onmouseleave = startAuto;

  startAuto();
}

/* ==========================================================================
   HALAMAN 1: BERANDA
   ========================================================================== */
function homeView() {
  return `
    <div class="hero">
      <div class="container">
        <div class="heroinner">
          <div class="eyebrow">PUSAT PENGEMBANGAN BISNIS • UIN MAULANA MALIK IBRAHIM MALANG</div>
          <h1>Layanan bisnis, fasilitas kampus, dan <em>kemitraan resmi</em> universitas.</h1>
        </div>
      </div>
    </div>

    <div class="page container">
      ${newsSliderSection()}

      <div class="quicknav">
        ${[
          ['profil', 'Profil'],
          ['visi', 'Visi & Misi'],
          ['roadmap', 'Peta Jalan 2025–2029'],
          ['prioritas', 'Program Prioritas'],
          ['struktur', 'Struktur Organisasi']
        ].map(([k, v]) => `
          <button class="chip ${sub === k ? 'active' : ''}" data-home-sub="${k}">${v}</button>
        `).join('')}
      </div>

      <div id="homecontent">
        ${homeTab()}
      </div>

      <!-- Layanan Utama P2B -->
      <section class="sectiongap">
        ${head('Layanan', 'Layanan Utama P2B')}
        <div class="grid four">
          <div class="card">
            <span class="pill">Fasilitas &amp; Produk</span>
            <h3 style="margin-top:10px;">Belanja &amp; Sewa Fasilitas</h3>
            <button class="btn sm" data-tab-nav="marketplace|belanja" style="width:100%; margin-top:12px;">Lihat Katalog &rarr;</button>
          </div>
          <div class="card">
            <span class="pill">Catering &amp; Travel</span>
            <h3 style="margin-top:10px;">SiCanTik V2.1</h3>
            <button class="btn sm" data-tab-nav="marketplace|sicantik" style="width:100%; margin-top:12px;">Buka SiCanTik &rarr;</button>
          </div>
          <div class="card">
            <span class="pill">Anggaran &amp; IKU</span>
            <h3 style="margin-top:10px;">SiCAKeP v1.5</h3>
            <button class="btn sm" data-go="sicakep" style="width:100%; margin-top:12px;">Buka SiCAKeP &rarr;</button>
          </div>
          <div class="card">
            <span class="pill">Staf &amp; Mitra</span>
            <h3 style="margin-top:10px;">Portal Control Center</h3>
            <button class="btn sm alt" data-open-module="dashboard" style="width:100%; margin-top:12px;">Masuk Portal &rarr;</button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function homeTab() {
  if (sub === 'visi') {
    return `
      ${head('Kelembagaan', 'Visi & Misi P2B UIN Malang')}
      <div class="grid two">
        <div class="card">
          <div class="kicker">Visi 2025–2029</div>
          <h3>Profesional • Produktif • Akuntabel • Inovatif • Berkelanjutan</h3>
          <p>Menjadi pusat pengembangan bisnis universitas yang profesional, produktif, akuntabel, inovatif, dan berkelanjutan dalam mendukung kemandirian BLU serta pencapaian visi UIN Maulana Malik Ibrahim Malang sebagai perguruan tinggi Islam unggul dan bereputasi internasional.</p>
        </div>
        <div class="card">
          <div class="kicker">Misi</div>
          <ol class="bullets">
            <li>Mengoptimalkan sumber pendapatan dari unit bisnis dan aset produktif universitas.</li>
            <li>Mengembangkan sumber pendapatan baru berbasis inovasi, kepakaran dosen, dan tridharma.</li>
            <li>Mendorong hilirisasi riset terapan dan komersialisasi kekayaan intelektual (HKI).</li>
            <li>Memperkuat kemitraan dengan pemerintah, BUMN, industri, dan masyarakat.</li>
            <li>Menyelenggarakan tata kelola bisnis yang transparan, efisien, dan akuntabel.</li>
          </ol>
        </div>
      </div>
    `;
  }

  if (sub === 'roadmap') {
    return `
      ${head('Perencanaan', 'Peta Jalan P2B 2025–2029')}
      <div class="road">
        ${roadmap.map(x => `
          <div class="card ${x[0] === '2026' ? 'active-year' : ''}">
            <h3>${esc(x[0])}</h3>
            <strong>${esc(x[1])} ${x[0] === '2026' ? '(Tahun Berjalan)' : ''}</strong>
            <p>${esc(x[2])}</p>
          </div>
        `).join('')}
      </div>
    `;
  }

  if (sub === 'prioritas') {
    return `
      ${head('Rencana Kerja', 'Program Prioritas P2B')}
      <div class="grid two">
        ${priorities.map((x, i) => `
          <div class="card badgeicon">
            <span class="glyph" style="flex:none">${String(i + 1).padStart(2, '0')}</span>
            <strong>${esc(x)}</strong>
          </div>
        `).join('')}
      </div>
    `;
  }

  if (sub === 'struktur') {
    return `
      ${head('Organisasi', 'Struktur Organisasi P2B')}
      <div class="card orgtop">
        <div class="chief-photo-wrap">
          <img src="/static/kepala-p2b.jpg" alt="Foto ${esc(people[0][1])}" class="chief-photo">
        </div>
        <div class="role">${esc(people[0][0])}</div>
        <div class="name" style="font-size:17.5px; margin-top:4px;">${esc(people[0][1])}</div>
        <small class="smallnote" style="display:block; margin-top:4px; color:var(--green); font-weight:600;">Pusat Pengembangan Bisnis UIN Malang</small>
      </div>
      <div class="orgsub">
        ${people.slice(1, 5).map(x => `
          <div class="card">
            <div class="role">${esc(x[0])}</div>
            <div class="name">${esc(x[1])}</div>
          </div>
        `).join('')}
      </div>
      <div class="grid three" style="margin-top:20px;">
        ${people.slice(5).map(x => `
          <div class="card">
            <div class="role">${esc(x[0])}</div>
            <div class="name">${esc(x[1])}</div>
          </div>
        `).join('')}
      </div>
      <p class="smallnote centered">Ditetapkan berdasarkan Surat Keputusan Rektor UIN Maulana Malik Ibrahim Malang.</p>
    `;
  }

  return `
    ${head('Profil', 'Pusat Pengembangan Bisnis UIN Malang')}
    <div class="intro">
      <div class="grid two">
        <div>
          <h2 style="font-size:24px; line-height:1.35; color:var(--green-dark); margin:0 0 14px;">Pengelola Usaha dan Aset Universitas</h2>
          <p>Pusat Pengembangan Bisnis (P2B) merupakan unit di lingkungan UIN Maulana Malik Ibrahim Malang yang mengelola usaha, optimalisasi fasilitas, serta kerja sama untuk mendukung kemandirian Badan Layanan Umum (BLU).</p>
        </div>
        <div>
          <p>Layanan P2B mencakup enam divisi: Divisi Komersial &amp; Aset (Rumah Singgah, Maliki Laundry, Kantin, Persewaan, Catering Kampus, serta Ticketing &amp; Travel), Klinik Pratama, UIN Maliki Press, Pendidikan &amp; Pelatihan, Lembaga Pemeriksa Halal (LPH), dan Halal Center.</p>
          <button class="btn" data-home-sub="visi">Visi &amp; Misi &rarr;</button>
        </div>
      </div>
    </div>
  `;
}

/* ==========================================================================
   HALAMAN 2: DIVISI
   ========================================================================== */
function divisionView() {
  let m = modules.find(x => x[0] === mod) || modules[0];
  return `
    <main class="page container">
      ${head('Divisi Usaha', 'Enam Divisi P2B UIN Malang')}

      <div class="quicknav">
        ${modules.map(x => `
          <button class="chip ${mod === x[0] ? 'active' : ''}" data-div-mod="${x[0]}">${x[1]}</button>
        `).join('')}
      </div>

      <div class="card" style="background:linear-gradient(110deg,#eaf5f0 0%,#ffffff 100%); margin-bottom:24px; border-left:4px solid var(--green);">
        <div style="display:flex; align-items:center; gap:16px;">
          <div>
            <h2 class="sectiontitle" style="margin:0 0 6px 0; font-size:26px;">${esc(m[1])}</h2>
            <p style="margin:0; color:var(--muted);">${esc(m[3])}</p>
          </div>
        </div>
      </div>

      ${mod === 'komersial' ? commercialView() : otherDivisionView(mod)}
    </main>
  `;
}

const merchandiseWa = '6281217122934';
const rumahSinggahWa = '6281288335532';

const merchandiseList = [
  ['Kaos UIN Maliki', 95000, 'Kaos katun dengan sablon logo UIN Maliki Malang, tersedia berbagai warna.', 'Kaos.jpeg'],
  ['Mug Maliki Islamic University', 35000, 'Mug keramik dengan desain Maliki Islamic University dan The Ulul Albab Journey.', 'Mug.jpeg'],
  ['Lanyard Ulul Albab', 15000, 'Lanyard dengan motif khas UIN Maliki, tersedia warna hijau, putih, dan biru.', 'Lanyard.jpeg'],
  ['Songkok Exclusive', 75000, 'Songkok hitam eksklusif dengan logo Maliki Islamic University.', 'Songkok.jpeg'],
  ['Tote Bag UIN Maliki', 45000, 'Tote bag dengan logo UIN Maliki Malang, tersedia bahan kanvas, spunbond, dan denim.', 'Tote bag.jpeg'],
  ['Korek UIN Maliki', 10000, 'Korek api dengan logo UIN Maliki Malang.', 'Korek.jpeg']
];

const marketplaceTabs = [
  ['sicantik', 'SiCanTik (Catering & Ticketing)', 'Aplikasi Catering (10%) & Ticketing/Travel (5%) Terpadu'],
  ['belanja', 'Belanja', 'Mart & Merchandise Resmi Kampus'],
  ['rumah_singgah', 'Pesan Rumah Singgah', 'Reservasi Kamar Tamu & Penginapan'],
  ['sewa_ruang', 'Sewa Ruang', 'Hall Pertemuan, Ruang Rapat & Kelas'],
  ['sewa_gedung', 'Sewa Gedung & Lahan', 'Gedung Serbaguna, Aula & Area Terbuka']
];

const rumahSinggahList = [
  ['Kamar Tamu Reguler (K01 – K08)', 250000, 'per malam', 'Kamar nyaman untuk tamu akademik, wali mahasiswa, dan umum. Tersedia 8 unit kamar terstandarisasi.', ['AC & TV LED', 'Kamar Mandi Dalam (Water Heater)', 'Wi-Fi Kampus Cepat', '2 Tempat Tidur / Twin Bed', 'Air Mineral & Perlengkapan Mandi']],
  ['Kamar Tamu VIP / Family (K09 – K12)', 350000, 'per malam', 'Kamar lebih luas dengan fasilitas ekstra untuk tamu kehormatan, narasumber, atau keluarga civitas.', ['AC, Smart TV & Meja Kerja', 'Kamar Mandi Dalam + Water Heater', 'Double / King Bed Nyaman', 'Area Duduk & Sofa Tamu', 'Layanan Kebersihan Harian']],
  ['Paket Menginap Rombongan / Kegiatan', 225000, 'per kamar / malam (min. 5 kamar)', 'Harga khusus untuk rombongan studi banding, peserta konferensi, atau kegiatan resmi fakultas/lembaga.', ['Akses Parkir Bus & Kendaraan Luas', 'Dekat Masjid & Kantin Kampus', 'Opsi Tambahan Konsumsi / Catering', 'Check-in Fleksibel Sesuai Jadwal']]
];

const sewaRuangList = [
  ['Hall Besar Lt. 4 (Kode: HB4)', 1500000, 'per sesi / hari', 'Ruang pertemuan representatif berkapasitas besar untuk seminar, workshop, rapat kerja, dan pelatihan.', 'Kapasitas ±150–200 Orang', ['Full AC Sentral', 'Sound System & Wireless Mic', 'Proyektor LCD / Layar Lebar', 'Kursi & Meja Konferensi', 'Akses Lift & Lobby']],
  ['Hall Kecil A Lt. 3 (Kode: HK3A)', 750000, 'per sesi / hari', 'Ruang rapat menengah yang ideal untuk diskusi panel, FGD, ujian terbuka, atau bimbingan teknis.', 'Kapasitas ±50–75 Orang', ['AC & Tata Suara Standar', 'Smart TV / Proyektor', 'Papan Tulis / Flipchart', 'Wi-Fi Dedicated', 'Meja & Kursi Modular']],
  ['Hall Kecil B Lt. 3 (Kode: HK3B)', 750000, 'per sesi / hari', 'Ruang pertemuan nyaman untuk rapat koordinasi mitra, pelatihan singkat, dan kegiatan organisasi.', 'Kapasitas ±50–75 Orang', ['AC & Sound System', 'Proyektor & Layar', 'Konfigurasi Kursi Fleksibel', 'Koneksi Internet Cepat', 'Area Transit Tamu']],
  ['Ruang Kelas & Pelatihan Profesi', 450000, 'per sesi / hari', 'Ruang kelas berstandar akademik untuk kursus bahasa, sertifikasi kompetensi BNSP, dan bimbel.', 'Kapasitas ±30–40 Orang', ['AC & Pencahayaan Optimal', 'LCD Proyektor & Whiteboard', 'Kursi Kuliah / Meja Lipat', 'Lingkungan Kondusif']]
];

const sewaGedungList = [
  ['Gedung Serbaguna / Auditorium Kampus', 7500000, 'per hari', 'Gedung berkapasitas besar untuk acara wisuda, konferensi internasional, simposium, dan resepsi.', 'Kapasitas ±800–1.500 Orang', ['Panggung Utama & Backstage', 'Tata Suara & Lighting Profesional', 'Ruang VIP Transit', 'Area Parkir Luas & Keamanan', 'Dukungan Kebersihan & Teknisi']],
  ['Aula Sport Center & Gelanggang', 4500000, 'per hari', 'Fasilitas indoor serbaguna untuk turnamen olahraga, expo pendidikan, bursa kerja (job fair), dan gathering.', 'Kapasitas ±500–1.000 Orang', ['Tribun Penonton', 'Lapangan Indoor Standar', 'Ruang Ganti & Toilet Lengkap', 'Akses Loading Barang Mudah']],
  ['Lahan Terbuka & Area Bazar / Event', 1500000, 'per hari / zona', 'Area terbuka strategis di lingkungan kampus untuk pameran UMKM, bazar mahasiswa, dan festival.', 'Zona Strategis Kampus', ['Akses Listrik & Air', 'Titik Strategis Lalu Lintas Civitas', 'Izin Keramaian Internal Kampus', 'Opsi Sewa Tenda & Booth']],
  ['Kios Komersial & Space Tenant Kampus', 12000000, 'per tahun / kontrak PKS', 'Penyewaan ruang usaha, gerai kantin, layanan perbankan/ATM, dan kemitraan ritel di Kampus 1, 2, & 3.', 'Mitra Usaha & UMKM', ['Kontrak Resmi PKS BLU', 'Pasar Aktif Ribuan Mahasiswa', 'Ekosistem Transaksi Cashless QRIS', 'Fasilitas Listrik & Keamanan 24 Jam']]
];

function commercialView() {
  return `
    ${head('Unit Usaha', 'Layanan Divisi Komersial & Aset')}

    <div class="grid three">
      ${[
        ['marketplace|sicantik', 'Catering 10% & Travel 5%', 'SiCanTik (Catering & Ticketing)', 'Layanan pemesanan katering kegiatan dan tiket/travel dinas dari mitra resmi P2B dalam satu modul.', 'Buka SiCanTik'],
        ['marketplace|rumah_singgah', '12 Kamar & 3 Hall', 'Rumah Singgah', 'Reservasi kamar tamu dan hall pertemuan di lingkungan kampus UIN Malang.', 'Pesan Rumah Singgah'],
        ['marketplace|sewa_ruang', 'Ruang & Gedung', 'Persewaan Aset & Ruang', 'Penyewaan hall pertemuan, ruang kelas, gedung serbaguna, dan lahan kampus.', 'Sewa Ruang / Gedung'],
        ['marketplace|belanja', 'Produk Kampus', 'Mart & Merchandise', 'Kaos, mug, lanyard, songkok, dan cendera mata resmi UIN Maliki Malang.', 'Belanja Produk'],
        ['kontak|', '3 Cabang Ma’had & Kantin', 'Maliki Laundry & Kantin', 'Layanan laundry cabang Ma’had Kampus 1 & 3 serta tenant kantin non-tunai QRIS.', 'Informasi & Kontak']
      ].map(x => `
        <div class="card">
          <span class="pill">${esc(x[1])}</span>
          <h3 style="margin-top:10px;">${esc(x[2])}</h3>
          <p>${esc(x[3])}</p>
          <button class="btn sm" data-tab-nav="${x[0]}" style="width:100%; margin-top:8px;">${x[4]} &rarr;</button>
        </div>
      `).join('')}
    </div>
  `;
}

/* ==========================================================================
   HALAMAN 3: MARKETPLACE & LAYANAN (PEMESANAN PUBLIK TANPA LOGIN)
   ========================================================================== */
function marketplaceView() {
  marketTab = normalizeMarketTab(marketTab);
  if (!marketplaceTabs.some(x => x[0] === marketTab)) marketTab = 'sicantik';
  const isLoggedSicantik = marketTab === 'sicantik' && user && token;
  return `
    <main class="page container${isLoggedSicantik ? ' container-wide' : ''}">
      <div class="${isLoggedSicantik ? 'market-header-compact' : ''}" style="${isLoggedSicantik ? '' : 'display:flex; justify-content:space-between; align-items:flex-end; gap:16px; flex-wrap:wrap; margin-bottom:14px;'}">
        <div>${isLoggedSicantik ? '<h2 class="sectiontitle">Marketplace &amp; SiCanTik P2B</h2>' : head('Layanan & Pemesanan', 'Marketplace P2B UIN Malang')}</div>
        <button class="ghost${isLoggedSicantik ? ' sm' : ''}" id="openTrackBtn" style="${isLoggedSicantik ? '' : 'margin-bottom:8px;'}">Cek Status Pesanan</button>
      </div>

      <div class="quicknav market-tabs${isLoggedSicantik ? ' market-tabs-compact' : ''}">
        ${marketplaceTabs.map(([k, label]) => `
          <button class="chip ${marketTab === k ? 'active' : ''}" data-market-tab="${k}">${esc(label)}</button>
        `).join('')}
      </div>

      <div id="marketContent">
        ${marketplaceTabContent()}
      </div>
    </main>
  `;
}

function renderLiveServicePartners(partners, serviceType) {
  if (!partners.length) {
    return `
      <div class="card" style="grid-column:1/-1; text-align:center; padding:32px 20px;">
        <h4 style="margin:0 0 12px;">Ajukan Permintaan ${serviceType === 'catering' ? 'Catering Kampus' : 'Tiket & Travel'}</h4>
        <button class="btn sm" data-pub-book="${serviceType}">+ Isi Formulir Pemesanan &rarr;</button>
      </div>
    `;
  }

  return partners.map(p => `
    <div class="card live-partner-card">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
        <div>
          <span class="pill">Mitra PKS Aktif</span>
          <h3 style="margin:8px 0 2px;">${esc(p.name)}</h3>
          <small style="color:var(--muted);">PIC: ${esc(p.pic)} • ${esc(p.phone || '—')} • PKS: ${esc(p.contract || '—')}</small>
        </div>
      </div>
      <div class="live-catalog-list">
        ${(p.catalog || []).length ? p.catalog.slice(0, 5).map(item => `
          <div class="live-catalog-item">
            <div>
              <strong>${esc(item.name)}</strong>
              <small>${esc(item.kind || 'Layanan')} • Min. ${item.minOrder || 1} ${esc(item.unit || 'unit')}${item.description ? ' — ' + esc(item.description).slice(0, 90) : ''}</small>
            </div>
            <div class="live-catalog-price">${rup(item.price)}<br><small style="font-weight:500;color:var(--muted);">/ ${esc(item.unit || 'unit')}</small></div>
          </div>
        `).join('') : '<small style="color:var(--muted);">Pilihan menu/layanan dapat dituliskan langsung pada formulir pemesanan.</small>'}
      </div>
      <div style="margin-top:auto; padding-top:8px;">
        <button class="btn sm" style="width:100%;" data-pub-book="${serviceType}" data-book-partner="${esc(p.id)}">
          Pesan ke Mitra Ini &rarr;
        </button>
      </div>
    </div>
  `).join('');
}

function marketplaceTabContent() {
  if (marketTab === 'sicantik') {
    if (user && token) {
      let src = '/sicantik?embedded=1&v=20261217o';
      let fullHref = '/sicantik';
      if (user.role === 'mitra_catering') {
        src = '/catering?embedded=1&v=20261217o';
        fullHref = '/catering';
      } else if (user.role === 'mitra_travel') {
        src = '/ticketing?embedded=1&v=20261217o';
        fullHref = '/ticketing';
      }
      return `
        <div class="public-app-shell">
          <div class="public-app-bar">
            <div class="public-app-bar-meta">
              <span class="pill">SiCanTik V2.1</span>
              <strong>${esc(user.name)}</strong>
              <span style="color:var(--muted);">• ${esc(user.sicantik_role || user.role)}</span>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="ghost sm" id="marketSicantikReload">↻ Segarkan</button>
              <a class="btn sm" href="${fullHref}" target="_blank" rel="noopener">↗ Layar Penuh</a>
            </div>
          </div>
          <iframe id="marketSicantikFrame" class="public-app-frame" src="${src}" title="SiCanTik V2.1 — Catering & Ticketing Terpadu"></iframe>
        </div>
      `;
    }

    return `
      <div class="card market-banner">
        <div>
          <span class="pill">SiCanTik V2.1 • Catering (10%) &amp; Ticketing (5%)</span>
          <h3 style="font-size:22px; margin:8px 0 4px;">SiCanTik — Layanan Catering &amp; Ticketing P2B</h3>
          <p style="margin:0; color:var(--muted); font-size:13.5px;">Pesan langsung tanpa login lewat formulir di bawah, atau masuk per bagian untuk membuka aplikasi SiCanTik V2.1 lengkap (Pemesan, Mitra, Keuangan, Admin, Kepala P2B).</p>
        </div>
        <div class="market-banner-actions">
          <button class="btn" data-open-module="marketplace_sicantik">Masuk ke SiCanTik V2.1</button>
          <button class="ghost" data-pub-book="catering">+ Pesan Catering</button>
          <button class="ghost" data-pub-book="ticketing">+ Pesan Tiket &amp; Travel</button>
        </div>
      </div>

      <h3 style="margin:18px 0 10px; color:var(--green-dark);">Mitra &amp; Katalog Catering Kampus (Bagi Hasil 10%)</h3>
      <div class="grid two" style="margin-bottom:24px;">
        ${renderLiveServicePartners(publicCateringPartners, 'catering')}
      </div>

      <h3 style="margin:18px 0 10px; color:var(--green-dark);">Mitra &amp; Layanan Ticketing &amp; Travel (Komisi 5%)</h3>
      <div class="grid four" style="margin-bottom:18px;">
        ${[
          ['Tiket Pesawat', 'Penerbangan domestik dan internasional untuk perjalanan dinas maupun narasumber.'],
          ['Tiket Kereta', 'Perjalanan kereta api eksekutif, bisnis, maupun ekonomi antar kota.'],
          ['Tiket Kapal Laut', 'Pelayaran kapal laut dan penyeberangan antar pulau (PELNI / feri eksekutif).'],
          ['Tiket Bus', 'Tiket bus antar kota / antar provinsi (AKAP) maupun bus pariwisata.'],
          ['Voucher Hotel', 'Akomodasi penginapan kegiatan dinas, rapat kerja, dan tamu universitas.'],
          ['Sewa Kendaraan', 'Armada operasional (HiAce, Innova, dan kendaraan dinas) dengan pengemudi.'],
          ['Paket All-in Travel', 'Pengaturan perjalanan terpadu untuk rombongan studi banding & konferensi.']
        ].map(([t, d]) => `
          <div class="card" style="display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
            <div>
              <h4 style="margin:0 0 6px;">${t}</h4>
              <p style="margin:0; font-size:13px; color:var(--muted);">${d}</p>
            </div>
            <button class="btn sm" data-pub-book="ticketing" data-book-service="${esc(t)}" style="width:100%;">Pesan ${esc(t)} &rarr;</button>
          </div>
        `).join('')}
      </div>
      <div class="grid two">
        ${renderLiveServicePartners(publicTicketingPartners, 'ticketing')}
      </div>
    `;
  }

  if (marketTab === 'rumah_singgah') {
    return `
      <div class="card market-banner">
        <div>
          <span class="pill">Penginapan Resmi Kampus • 12 Kamar Tamu</span>
          <h3 style="font-size:22px; margin:8px 0 0;">Pesan Rumah Singgah P2B UIN Malang</h3>
        </div>
        <div class="market-banner-actions">
          <button class="btn" data-pub-book="rumah" data-book-idx="0">+ Reservasi Kamar Online</button>
          <a class="cp-wa" target="_blank" rel="noopener noreferrer"
             href="https://wa.me/${rumahSinggahWa}?text=${encodeURIComponent('Halo Admin Rumah Singgah P2B UIN Malang, saya ingin menanyakan ketersediaan kamar.')}">Chat CP Rumah Singgah</a>
        </div>
      </div>

      ${publicCalendarCard('rumah')}

      <div class="grid three" style="margin-top:22px;">
        ${rumahSinggahList.map(([name, price, unit, desc, perks], idx) => `
          <div class="card rental-card">
            <div class="rental-head"><span class="pill">Tersedia Reservasi</span></div>
            <h3>${esc(name)}</h3>
            <p>${esc(desc)}</p>
            <ul class="rental-perks">${perks.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
            <div class="rental-foot">
              <div>
                <small style="color:var(--muted); display:block;">Tarif</small>
                <div class="merch-price">${rup(price)} <span style="font-size:12px; font-weight:600; color:var(--muted);">${esc(unit)}</span></div>
              </div>
              <button class="btn sm" data-pub-book="rumah" data-book-idx="${idx}">Pesan Kamar</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  if (marketTab === 'sewa_ruang') {
    return `
      <div class="card market-banner">
        <div>
          <span class="pill">Fasilitas Ruang Pertemuan &amp; Kelas</span>
          <h3 style="font-size:22px; margin:8px 0 0;">Sewa Ruang Pertemuan, Hall &amp; Kelas</h3>
        </div>
        <div class="market-banner-actions">
          <button class="btn" data-pub-book="ruang" data-book-idx="0">+ Ajukan Sewa Ruang</button>
          <a class="cp-wa" target="_blank" rel="noopener noreferrer"
             href="https://wa.me/${merchandiseWa}?text=${encodeURIComponent('Halo Admin Komersial P2B, saya ingin menanyakan ketersediaan sewa ruang pertemuan.')}">Hubungi CP Komersial</a>
        </div>
      </div>

      ${publicCalendarCard('ruang')}

      <div class="grid two" style="margin-top:22px;">
        ${sewaRuangList.map(([name, price, unit, desc, cap, perks], idx) => `
          <div class="card rental-card">
            <div class="rental-head"><span class="pill">${esc(cap)}</span></div>
            <h3>${esc(name)}</h3>
            <p>${esc(desc)}</p>
            <ul class="rental-perks">${perks.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
            <div class="rental-foot">
              <div>
                <small style="color:var(--muted); display:block;">Estimasi Tarif BLU</small>
                <div class="merch-price">${rup(price)} <span style="font-size:12px; font-weight:600; color:var(--muted);">${esc(unit)}</span></div>
              </div>
              <button class="btn sm" data-pub-book="ruang" data-book-idx="${idx}">Sewa Ruang</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  if (marketTab === 'sewa_gedung') {
    return `
      <div class="card market-banner">
        <div>
          <span class="pill">Aset Gedung &amp; Lahan BLU</span>
          <h3 style="font-size:22px; margin:8px 0 0;">Sewa Gedung Serbaguna, Aula &amp; Lahan Kampus</h3>
        </div>
        <div class="market-banner-actions">
          <button class="btn" data-pub-book="gedung" data-book-idx="0">+ Ajukan Sewa Gedung / Lahan</button>
          <a class="cp-wa" target="_blank" rel="noopener noreferrer"
             href="https://wa.me/${merchandiseWa}?text=${encodeURIComponent('Halo Admin Komersial P2B, saya ingin berkonsultasi mengenai penyewaan gedung/lahan kampus.')}">Konsultasi Sewa Aset</a>
        </div>
      </div>

      ${publicCalendarCard('gedung')}

      <div class="grid two" style="margin-top:22px;">
        ${sewaGedungList.map(([name, price, unit, desc, cap, perks], idx) => `
          <div class="card rental-card">
            <div class="rental-head"><span class="pill">${esc(cap)}</span></div>
            <h3>${esc(name)}</h3>
            <p>${esc(desc)}</p>
            <ul class="rental-perks">${perks.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
            <div class="rental-foot">
              <div>
                <small style="color:var(--muted); display:block;">Estimasi Tarif BLU</small>
                <div class="merch-price">${rup(price)} <span style="font-size:12px; font-weight:600; color:var(--muted);">${esc(unit)}</span></div>
              </div>
              <button class="btn sm" data-pub-book="gedung" data-book-idx="${idx}">Ajukan Sewa</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  return `
    <div class="card market-banner">
      <div>
        <span class="pill">Mart &amp; Merchandise Resmi</span>
        <h3 style="font-size:22px; margin:8px 0 0;">Belanja Produk &amp; Merchandise UIN Maliki</h3>
      </div>
      <div class="market-banner-actions">
        <a class="cp-wa" target="_blank" rel="noopener noreferrer"
           href="https://wa.me/${merchandiseWa}?text=${encodeURIComponent('Halo admin P2B, saya ingin bertanya tentang katalog merchandise UIN Maliki.')}">Hubungi CP Mart &amp; Merch</a>
      </div>
    </div>

    <div class="merch-grid">
      ${merchandiseList.map(([name, price, desc, img], idx) => `
        <div class="card merch-card">
          ${img
            ? `<img class="merch-img" src="/static/merch/${esc(img)}" alt="${esc(name)}">`
            : `<div class="merch-img merch-noimg">Foto produk</div>`}
          <h4>${esc(name)}</h4>
          <p>${esc(desc)}</p>
          <div class="merch-price">${rup(price)}</div>
          <button class="btn sm" style="width:100%;" data-pub-book="merch" data-book-idx="${idx}">Pesan Produk</button>
        </div>
      `).join('')}
    </div>
  `;
}

function otherDivisionView(k) {
  let list = offerings[k] || [];
  let divPerson = people.find(p => p[0].toLowerCase().includes(k)) || ['Koordinator', 'Pengelola Divisi P2B'];
  return `
    <div class="grid two">
      ${list.map((x, i) => `
        <div class="card">
          <span class="pill">Layanan ${i + 1}</span>
          <h3 style="margin:10px 0 0;">${esc(x)}</h3>
        </div>
      `).join('')}
    </div>

    <div class="card" style="margin-top:24px; background:var(--mint); border-color:var(--green);">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
        <div>
          <strong style="color:var(--green-dark); font-size:15px; display:block;">Koordinator Bidang: ${esc(divPerson[1])}</strong>
        </div>
        <button class="btn" data-tab-nav="kontak|">Hubungi Layanan &rarr;</button>
      </div>
    </div>
  `;
}

/* ==========================================================================
   HALAMAN 4, 5, 6: BERITA, KERJA SAMA, KONTAK
   ========================================================================== */
function newsView() {
  return `
    <main class="page container">
      ${head('Publikasi', 'Info & Berita P2B')}
      <div id="newsGrid" class="grid three">
        ${publicNewsList.length ? publicNewsList.map(x => `
          <article class="card">
            <span class="pill">Berita P2B</span>
            <p class="smallnote" style="margin-top:12px;">${esc(x.date || '')}</p>
            <h3>${esc(x.title || 'Informasi')}</h3>
            <p>${esc(x.summary || '')}</p>
            ${x.link && /^https?:\/\//.test(x.link) ? `<a class="arrowlink" target="_blank" rel="noopener noreferrer" href="${esc(x.link)}">Baca selengkapnya &rarr;</a>` : ''}
          </article>
        `).join('') : `
          <div class="card" style="grid-column:1/-1; text-align:center; padding:48px 24px;">
            <h3 style="margin-top:0;">Belum Ada Berita</h3>
            <p>Pengumuman dan informasi kegiatan P2B akan tampil di halaman ini.</p>
            <a class="arrowlink" target="_blank" rel="noopener" href="https://uin-malang.ac.id/">Berita UIN Malang ↗</a>
          </div>
        `}
      </div>
    </main>
  `;
}

function cooperationView() {
  return `
    <main class="page container">
      ${head('Kemitraan', 'Kerja Sama & PKS')}
      <div class="grid two">
        <div class="card" style="display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <div class="glyph">PKS</div>
            <h3 style="font-size:20px;">Pengajuan Kerja Sama</h3>
            <p>P2B menerima pengajuan kemitraan dari instansi pemerintah, BUMN, perusahaan swasta, perbankan, mitra katering, biro perjalanan, dan UMKM untuk pemanfaatan aset serta layanan kampus.</p>
          </div>
          <button class="btn" data-tab-nav="kontak|" style="width:fit-content; margin-top:14px;">Ajukan Kerja Sama &rarr;</button>
        </div>

        <div class="card" style="display:flex; flex-direction:column; justify-content:space-between; border-left:4px solid var(--gold);">
          <div>
            <div class="glyph">BLU</div>
            <h3 style="font-size:20px;">Administrasi PKS &amp; Tagihan</h3>
            <p>Pengelolaan dokumen Perjanjian Kerja Sama (PKS), masa berlaku kontrak mitra, jadwal tagihan, dan penugasan PIC bagi staf P2B.</p>
          </div>
          <button class="btn alt" data-open-module="pks" style="width:fit-content; margin-top:14px;">Masuk Pengelolaan PKS &rarr;</button>
        </div>
      </div>

      <div class="notice ok">
        Seluruh kerja sama operasional dan pemanfaatan aset kampus dilaksanakan sesuai ketentuan Badan Layanan Umum (BLU) UIN Maulana Malik Ibrahim Malang.
      </div>
    </main>
  `;
}

const divisionContacts = [
  ['CP Klinik', '+62 895-3392-36000', '62895339236000'],
  ['CP LPH', '+62 858-1100-0565', '6285811000565'],
  ['CP Penerbitan', '+62 851-6869-4146', '6285168694146'],
  ['CP Komersil / Catering / Ticketing', '+62 812-1712-2934', '6281217122934'],
  ['CP Pendidikan & Pelatihan', '+62 857-3250-4095', '6285732504095'],
  ['CP Rumah Singgah', '+62 812-8833-5532', '6281288335532']
];

function contactView() {
  return `
    <main class="page container">
      ${head('Kontak', 'Hubungi P2B UIN Malang')}
      <div class="grid two">
        <div class="card">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:18px; padding-bottom:14px; border-bottom:1px solid var(--line);">
            <img src="/static/emblem-uin.png" alt="UIN Malang" width="48" height="48">
            <div>
              <strong style="color:var(--green-dark); font-size:16px; display:block;">Pusat Pengembangan Bisnis (P2B)</strong>
              <small style="color:var(--muted);">UIN Maulana Malik Ibrahim Malang</small>
            </div>
          </div>
          <p><strong>Alamat Kantor:</strong><br>Jl. Gajayana No. 50, Dinoyo, Kec. Lowokwaru, Kota Malang, Jawa Timur 65144</p>
          <p><strong>Lokasi:</strong><br>Kampus 1, Gedung Rektorat UIN Maulana Malik Ibrahim Malang</p>
          <p><strong>Telepon:</strong><br><a href="tel:+62341551354" style="color:var(--green); font-weight:700;">(0341) 551354</a></p>
          <p><strong>Situs Universitas:</strong><br><a href="https://uin-malang.ac.id/" target="_blank" rel="noopener" style="color:var(--green); text-decoration:underline;">https://uin-malang.ac.id/</a></p>
        </div>

        <div class="card">
          <h3 style="margin-top:0; margin-bottom:16px;">Formulir Pesan</h3>
          <form id="contactForm" class="formgrid">
            <label class="field"><span class="input-label-text">Nama Lengkap</span><input name="name" required placeholder="Nama Anda"></label>
            <label class="field"><span class="input-label-text">Alamat Email</span><input name="email" type="email" required placeholder="email@contoh.com"></label>
            <label class="field full"><span class="input-label-text">Perihal / Subjek</span><input name="subject" required placeholder="contoh: Permohonan Sewa Gedung / Kemitraan Catering"></label>
            <label class="field full"><span class="input-label-text">Isi Pesan</span><textarea name="message" required placeholder="Tuliskan rincian kebutuhan Anda..."></textarea></label>
            <div class="full">
              <button class="btn" type="submit">Kirim Pesan ke P2B</button>
            </div>
          </form>
        </div>
      </div>

      <section class="cp-section">
        <div class="kicker">Kontak Divisi</div>
        <h3 class="cp-title">Contact Person Divisi P2B</h3>
        <div class="cp-grid">
          ${divisionContacts.map(([name, phone, wa]) => `
            <div class="card cp-card">
              <h4>${esc(name)}</h4>
              <a class="cp-phone" href="tel:+${wa}">${esc(phone)}</a>
              <a class="cp-wa" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">Chat WhatsApp</a>
            </div>
          `).join('')}
        </div>
      </section>
    </main>
  `;
}

/* ==========================================================================
   HALAMAN 7: SiCAKeP v1.5 (ANGGARAN, KEGIATAN & PENDAPATAN)
   ========================================================================== */
function sicakepView() {
  if (!user || !token || !user.is_staff) return '';
  return `
    <main class="page container container-wide">
      <div class="public-app-shell">
        <div class="public-app-bar">
          <div class="public-app-bar-meta">
            <span class="pill">SiCAKeP v1.5</span>
            <strong>${esc(user.name)}</strong>
            <span style="color:var(--muted);">• Peran SiCAKeP: ${esc(user.sicakep_role || user.role)}</span>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="ghost sm" id="publicSicakepReload">↻ Segarkan</button>
            <a class="btn sm" href="/sicakep" target="_blank" rel="noopener">↗ Layar Penuh</a>
          </div>
        </div>
        <iframe id="publicSicakepFrame" class="public-app-frame" src="/sicakep?embedded=1&v=20261217o" title="SiCAKeP v1.5 — P2B Maliki Islamic University"></iframe>
      </div>
    </main>
  `;
}

/* ==========================================================================
   EVENT LISTENER HALAMAN PUBLIK
   ========================================================================== */
function attachViewListeners() {
  document.querySelectorAll('[data-home-sub]').forEach(b => {
    b.onclick = () => {
      sub = b.dataset.homeSub;
      location.hash = 'beranda/' + sub;
      const el = $('homecontent');
      if (el) el.innerHTML = homeTab();
      document.querySelectorAll('[data-home-sub]').forEach(x => x.classList.toggle('active', x.dataset.homeSub === sub));
      attachViewListeners();
    };
  });

  document.querySelectorAll('[data-div-mod]').forEach(b => {
    b.onclick = () => {
      mod = b.dataset.divMod;
      location.hash = 'divisi/' + mod;
      draw();
    };
  });

  document.querySelectorAll('[data-market-tab]').forEach(b => {
    b.onclick = () => {
      marketTab = b.dataset.marketTab;
      location.hash = 'marketplace/' + marketTab;
      draw();
    };
  });

  document.querySelectorAll('[data-tab-nav]').forEach(b => {
    b.onclick = e => {
      e.preventDefault();
      const [to, tab] = b.dataset.tabNav.split('|');
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      nav(to, tab);
    };
  });

  document.querySelectorAll('[data-open-module]').forEach(b => {
    b.onclick = () => {
      const targetMod = b.dataset.openModule;
      const action = b.dataset.openAction || null;
      if (user) {
        internal(targetMod, action);
      } else {
        const defaultTab = action === 'newOrder' ? 'login' : 'login';
        openAuthModal(defaultTab, targetMod, action);
        toast('Silakan masuk (atau daftar sebagai Pemesan) untuk melanjutkan.');
      }
    };
  });

  const cf = $('contactForm');
  if (cf) {
    cf.onsubmit = async e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(cf));
      try {
        await api('/public/contact', 'POST', d);
        toast('Terima kasih! Pesan Anda berhasil tersimpan di sistem P2B.');
        cf.reset();
      } catch (err) {
        toast('Gagal mengirim pesan: ' + err.message);
      }
    };
  }

  // Public booking buttons (NO admin login required!)
  document.querySelectorAll('[data-pub-book]').forEach(b => {
    b.onclick = () => {
      openPublicBooking(b.dataset.pubBook, {
        idx: b.dataset.bookIdx !== undefined ? Number(b.dataset.bookIdx) : 0,
        partnerId: b.dataset.bookPartner || '',
        service: b.dataset.bookService || ''
      });
    };
  });

  const trkBtn = $('openTrackBtn');
  if (trkBtn) {
    trkBtn.onclick = () => {
      if ($('trackResult')) $('trackResult').innerHTML = '';
      if ($('trackOverlay')) $('trackOverlay').hidden = false;
    };
  }

  document.querySelectorAll('[data-open-sicakep]').forEach(b => {
    b.onclick = () => {
      openAuthModal('login', 'public_sicakep', null);
      toast('Silakan masuk dengan akun Pimpinan / Kadiv / PPK / Bendahara / Perencana / Auditor.');
    };
  });

  const mSicFrame = $('marketSicantikFrame');
  if (mSicFrame) {
    mSicFrame.onload = () => {
      if (token) mSicFrame.contentWindow?.postMessage({ type: 'p2b-token-sync', token }, '*');
    };
    const mReload = $('marketSicantikReload');
    if (mReload) {
      mReload.onclick = () => {
        mSicFrame.contentWindow?.postMessage({ type: 'p2b-refresh' }, '*');
        toast('Menyegarkan data SiCanTik...');
      };
    }
  }

  const pSicFrame = $('publicSicakepFrame');
  if (pSicFrame) {
    pSicFrame.onload = () => {
      if (token) pSicFrame.contentWindow?.postMessage({ type: 'p2b-token-sync', token }, '*');
    };
    const pReload = $('publicSicakepReload');
    if (pReload) {
      pReload.onclick = () => {
        pSicFrame.contentWindow?.postMessage({ type: 'p2b-refresh' }, '*');
        toast('Menyegarkan data SiCAKeP...');
      };
    }
  }

  // Public interactive availability calendar controls & cell click-to-book
  const calInput = $('pubCalMonthInput');
  if (calInput) {
    calInput.value = pubCalMonth;
    calInput.onchange = async () => {
      pubCalMonth = calInput.value || dt().slice(0, 7);
      await fetchPublicAvailability(pubCalMonth);
    };
    if (pubAvailability.month !== pubCalMonth) {
      fetchPublicAvailability(pubCalMonth);
    }
  }
  const calRefresh = $('pubCalRefreshBtn');
  if (calRefresh) {
    calRefresh.onclick = () => fetchPublicAvailability(pubCalMonth);
  }
  document.querySelectorAll('#view [data-go]').forEach(b => {
    b.onclick = () => nav(b.dataset.go);
  });

  bindPublicCalCells();
  initNewsSlider();
}

/* ==========================================================================
   KALENDER KETERSEDIAAN PUBLIK (RUMAH SINGGAH, SEWA RUANG, SEWA GEDUNG)
   ========================================================================== */
function publicCalendarItems(kind) {
  if (kind === 'rumah') {
    return [
      ...Array.from({ length: 8 }, (_, i) => {
        const id = 'K' + String(i + 1).padStart(2, '0');
        return { key: id, label: `Kamar ${String(i + 1).padStart(2, '0')} (Reguler)`, idx: 0, assetId: id };
      }),
      ...Array.from({ length: 4 }, (_, i) => {
        const id = 'K' + String(i + 9).padStart(2, '0');
        return { key: id, label: `Kamar ${String(i + 9).padStart(2, '0')} (VIP)`, idx: 1, assetId: id };
      })
    ];
  }
  if (kind === 'ruang') {
    return sewaRuangList.map((r, i) => ({ key: r[0], label: r[0], idx: i, assetId: r[0] }));
  }
  return sewaGedungList.map((r, i) => ({ key: r[0], label: r[0], idx: i, assetId: r[0] }));
}

function buildPublicCalTable(kind) {
  const m = pubCalMonth || dt().slice(0, 7);
  const year = Number(m.slice(0, 4));
  const month = Number(m.slice(5, 7));
  const days = new Date(year, month, 0).getDate();
  const todayStr = dt();
  const ranges = kind === 'rumah' ? (pubAvailability.rumah_singgah || []) : (pubAvailability.persewaan || []);
  const items = publicCalendarItems(kind);

  const headCells = Array.from({ length: days }, (_, i) => `<th>${i + 1}</th>`).join('');
  const bodyRows = items.map(it => {
    const cells = Array.from({ length: days }, (_, i) => {
      const day = `${m}-${String(i + 1).padStart(2, '0')}`;
      const matched = ranges.filter(r => r.key === it.key && r.start <= day && day < r.end);
      if (matched.some(r => r.status === 'Check-in' || r.status === 'Berjalan')) {
        return `<td class="cal-occupied" title="${esc(it.label)} • ${day} • Terisi">■</td>`;
      }
      if (matched.length > 0) {
        return `<td class="cal-booked" title="${esc(it.label)} • ${day} • Sudah Dipesan">●</td>`;
      }
      if (day < todayStr) {
        return `<td class="cal-past" title="${esc(it.label)} • ${day} • Tanggal telah lewat">·</td>`;
      }
      return `<td class="cal-free" data-cal-pick="${kind}" data-cal-idx="${it.idx}" data-cal-asset="${esc(it.assetId)}" data-cal-date="${day}" title="Tersedia — klik untuk pesan ${esc(it.label)} tanggal ${day}">✓</td>`;
    }).join('');
    return `<tr><th>${esc(it.label)}</th>${cells}</tr>`;
  }).join('');

  return `
    <table class="pub-cal-table">
      <thead><tr><th>${kind === 'rumah' ? 'Kamar' : 'Fasilitas'}</th>${headCells}</tr></thead>
      <tbody>${bodyRows}</tbody>
    </table>
  `;
}

function publicCalendarCard(kind) {
  const title = kind === 'rumah'
    ? 'Jadwal & Ketersediaan Kamar'
    : kind === 'ruang'
      ? 'Jadwal & Ketersediaan Ruang'
      : 'Jadwal & Ketersediaan Gedung & Lahan';
  return `
    <div class="card pub-cal-card" data-pub-cal-kind="${kind}">
      <div class="pub-cal-head">
        <h3>${title}</h3>
        <div class="pub-cal-controls">
          <label style="display:inline-flex; align-items:center; gap:8px; margin:0; font-size:13px; font-weight:600;">
            <span>Bulan:</span>
            <input type="month" id="pubCalMonthInput" value="${esc(pubCalMonth)}">
          </label>
          <button type="button" class="ghost" id="pubCalRefreshBtn">Segarkan</button>
        </div>
      </div>
      <div class="pub-cal-legend">
        <span><i class="cal-dot free"></i> Tersedia (klik tanggal untuk langsung pesan)</span>
        <span><i class="cal-dot booked"></i> Sudah Dipesan</span>
        <span><i class="cal-dot occupied"></i> Sedang Terisi</span>
        <span><i class="cal-dot past"></i> Tanggal Lewat</span>
      </div>
      <div class="pub-cal-wrap" id="pubCalWrap">
        ${buildPublicCalTable(kind)}
      </div>
    </div>
  `;
}

function bindPublicCalCells() {
  document.querySelectorAll('[data-cal-pick]').forEach(td => {
    td.onclick = () => {
      openPublicBooking(td.dataset.calPick, {
        idx: Number(td.dataset.calIdx || 0),
        assetId: td.dataset.calAsset || 'AUTO',
        startDate: td.dataset.calDate || dt()
      });
    };
  });
}

async function fetchPublicAvailability(month) {
  try {
    const m = month || pubCalMonth || dt().slice(0, 7);
    const res = await api('/public/availability?month=' + encodeURIComponent(m));
    pubAvailability = res;
    const card = document.querySelector('[data-pub-cal-kind]');
    const wrap = $('pubCalWrap');
    if (card && wrap) {
      wrap.innerHTML = buildPublicCalTable(card.dataset.pubCalKind);
      bindPublicCalCells();
    }
  } catch (e) {
    console.warn(e);
  }
}

/* ==========================================================================
   MODAL PEMESANAN PUBLIK (TANPA LOGIN) & CEK STATUS PESANAN
   ========================================================================== */
function addDaysStr(baseDateStr, offset) {
  const d = new Date((baseDateStr || dt()) + 'T12:00:00');
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

if ($('closePublicBooking')) {
  $('closePublicBooking').onclick = () => ($('publicBookingOverlay').hidden = true);
}
if ($('closeTrack')) {
  $('closeTrack').onclick = () => ($('trackOverlay').hidden = true);
}

if ($('trackForm')) {
  $('trackForm').onsubmit = async e => {
    e.preventDefault();
    const code = String(new FormData(e.target).get('code') || '').trim();
    const resBox = $('trackResult');
    resBox.innerHTML = '<p class="smallnote">Mencari pesanan...</p>';
    try {
      const r = await api('/public/track/' + encodeURIComponent(code));
      resBox.innerHTML = `
        <div class="track-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <strong>${esc(r.code)}</strong>
            <span class="pill">${esc(r.status)}</span>
          </div>
          <div><strong>Layanan:</strong> ${esc(r.category)} — ${esc(r.title)}</div>
          <div><strong>Pemesan:</strong> ${esc(r.requester)}</div>
          <div><strong>Jadwal:</strong> ${esc(r.schedule)}</div>
          <div><strong>Estimasi / Total:</strong> ${rup(r.total)}</div>
          ${r.detail ? `<div><strong>Keterangan:</strong> ${esc(r.detail)}</div>` : ''}
        </div>
      `;
    } catch (err) {
      resBox.innerHTML = `<div class="alert late">${esc(err.message)}</div>`;
    }
  };
}

function renderBookingReceipt({ code, title, rows: kvRows, waPhone, waText }) {
  $('pubBookBadge').textContent = 'PESANAN TERCATAT';
  $('pubBookTitle').textContent = 'Pemesanan Berhasil Dikirim';
  $('pubBookBody').innerHTML = `
    <div class="booking-receipt">
      <div class="booking-receipt-icon">✓</div>
      <p style="margin:0; color:var(--muted);">Simpan kode pesanan berikut untuk memantau status pesanan Anda:</p>
      <div class="booking-code-pill" id="receiptCode">${esc(code)}</div>
      <div class="receipt-kv">
        ${kvRows.map(([k, v]) => `<div><span style="color:var(--muted);">${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}
      </div>
      <div class="actions" style="justify-content:center; flex-wrap:wrap; gap:10px;">
        <button type="button" class="ghost" id="copyReceiptCode">Salin Kode</button>
        <a class="cp-wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}">Konfirmasi via WhatsApp</a>
        <button type="button" class="btn" id="donePublicBooking">Selesai</button>
      </div>
    </div>
  `;
  $('copyReceiptCode').onclick = () => {
    navigator.clipboard?.writeText(code).then(() => toast('Kode ' + code + ' disalin.')).catch(() => {});
  };
  $('donePublicBooking').onclick = () => ($('publicBookingOverlay').hidden = true);
}

function openPublicBooking(kind, opts = {}) {
  const overlay = $('publicBookingOverlay');
  const body = $('pubBookBody');
  const todayStr = dt();
  const tomorrowStr = addDaysStr(todayStr, 1);

  if (kind === 'rumah') {
    const idx = opts.idx || 0;
    const selected = rumahSinggahList[idx] || rumahSinggahList[0];
    const startInit = opts.startDate || todayStr;
    const endInit = addDaysStr(startInit, 1);
    const chosenAssetInit = opts.assetId || 'AUTO';
    $('pubBookBadge').textContent = 'RESERVASI RUMAH SINGGAH';
    $('pubBookTitle').textContent = 'Pesan Kamar Rumah Singgah';
    body.innerHTML = `
      <form id="pubBookForm">
        <div class="formgrid">
          <label>
            <span class="input-label-text">Tipe Kamar</span>
            <select name="roomIdx" id="pubRoomIdx">
              ${rumahSinggahList.map((r, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${esc(r[0])} — ${rup(r[1])}</option>`).join('')}
            </select>
          </label>
          <label>
            <span class="input-label-text">Nomor Kamar</span>
            <select name="assetId" id="pubRoomAsset"></select>
          </label>
          <label>
            <span class="input-label-text">Tanggal Check-in</span>
            <input type="date" name="start" id="pubStart" min="${todayStr}" value="${startInit}" required>
          </label>
          <label>
            <span class="input-label-text">Tanggal Check-out</span>
            <input type="date" name="end" id="pubEnd" min="${tomorrowStr}" value="${endInit}" required>
          </label>
          <label>
            <span class="input-label-text">Jumlah Kamar</span>
            <input type="number" name="roomsCount" id="pubRooms" min="1" max="12" value="${idx === 2 ? 5 : 1}" required>
          </label>
          <label>
            <span class="input-label-text">Jumlah Tamu</span>
            <input type="number" name="guestsCount" min="1" max="50" value="2" required>
          </label>
          <label>
            <span class="input-label-text">Nama Lengkap Pemesan</span>
            <input name="guest" required placeholder="Nama tamu / pemesan">
          </label>
          <label>
            <span class="input-label-text">No. WhatsApp / HP</span>
            <input name="contact" required placeholder="Contoh: 081234567890">
          </label>
          <label class="full">
            <span class="input-label-text">Email (Opsional)</span>
            <input name="email" type="email" placeholder="nama@email.com">
          </label>
          <label class="full">
            <span class="input-label-text">Catatan Tambahan (Opsional)</span>
            <textarea name="note" placeholder="Jam kedatangan, permintaan khusus, dll."></textarea>
          </label>
        </div>
        <div class="booking-summary-box">
          <div><small id="pubCalcDetail">1 malam × 1 kamar</small><strong id="pubCalcTotal">${rup(selected[1])}</strong></div>
          <button type="submit" class="btn" id="pubBookSubmit">Kirim Reservasi</button>
        </div>
        <p id="pubBookErr" class="error"></p>
      </form>
    `;

    const fillRoomOptions = (keepVal) => {
      const rIdx = Number($('pubRoomIdx').value);
      const s = $('pubStart').value;
      const e = $('pubEnd').value;
      const ranges = pubAvailability.rumah_singgah || [];
      const ids = rIdx === 1
        ? Array.from({ length: 4 }, (_, i) => 'K' + String(i + 9).padStart(2, '0'))
        : Array.from({ length: 8 }, (_, i) => 'K' + String(i + 1).padStart(2, '0'));
      const sel = $('pubRoomAsset');
      const prev = keepVal || sel.value || 'AUTO';
      sel.innerHTML = `<option value="AUTO">Otomatis (Pilih Kamar Tersedia)</option>` + ids.map(id => {
        const busy = ranges.some(b => b.key === id && s < b.end && b.start < e);
        return `<option value="${id}" ${busy ? 'disabled' : ''} ${prev === id && !busy ? 'selected' : ''}>Kamar ${id.slice(1)} ${busy ? '(Sudah Dipesan)' : '(Tersedia)'}</option>`;
      }).join('');
    };

    const recalc = () => {
      const r = rumahSinggahList[Number($('pubRoomIdx').value)] || rumahSinggahList[0];
      const d1 = new Date($('pubStart').value + 'T12:00:00');
      const d2 = new Date($('pubEnd').value + 'T12:00:00');
      const nights = Math.max(1, Math.round((d2 - d1) / 86400000));
      const rooms = Math.max(1, Number($('pubRooms').value || 1));
      $('pubCalcDetail').textContent = `${nights} malam × ${rooms} kamar × ${rup(r[1])}`;
      $('pubCalcTotal').textContent = rup(nights * rooms * r[1]);
      fillRoomOptions();
    };
    ['pubRoomIdx', 'pubStart', 'pubEnd', 'pubRooms'].forEach(id => $(id).addEventListener('input', recalc));
    fillRoomOptions(chosenAssetInit);
    recalc();

    $('pubBookForm').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const r = rumahSinggahList[Number(fd.get('roomIdx'))] || rumahSinggahList[0];
      const errEl = $('pubBookErr');
      const btn = $('pubBookSubmit');
      errEl.textContent = '';
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
      try {
        const res = await api('/public/book/rumah-singgah', 'POST', {
          roomType: r[0],
          assetId: String(fd.get('assetId') || 'AUTO'),
          guest: String(fd.get('guest') || '').trim(),
          contact: String(fd.get('contact') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          guestsCount: Number(fd.get('guestsCount') || 1),
          roomsCount: Number(fd.get('roomsCount') || 1),
          start: String(fd.get('start')),
          end: String(fd.get('end')),
          unitPrice: r[1],
          note: String(fd.get('note') || '').trim()
        });
        fetchPublicAvailability(String(fd.get('start')).slice(0, 7));
        renderBookingReceipt({
          code: res.code,
          title: r[0],
          rows: [
            ['Tipe Kamar', r[0]],
            ['Unit Kamar', res.assetId],
            ['Check-in / Check-out', `${fd.get('start')} s/d ${fd.get('end')} (${res.nights} malam)`],
            ['Nama Pemesan', String(fd.get('guest'))],
            ['Estimasi Total', rup(res.total)],
            ['Status', res.status]
          ],
          waPhone: rumahSinggahWa,
          waText: `Halo Admin Rumah Singgah P2B, saya sudah melakukan reservasi online dengan kode ${res.code} (${r[0]}, kamar ${res.assetId}, ${fd.get('start')} s/d ${fd.get('end')}) atas nama ${fd.get('guest')}.`
        });
        toast('Reservasi Rumah Singgah berhasil dikirim!');
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false;
        btn.textContent = 'Kirim Reservasi';
      }
    };
  } else if (kind === 'ruang' || kind === 'gedung') {
    const isGedung = kind === 'gedung';
    const list = isGedung ? sewaGedungList : sewaRuangList;
    const idx = opts.idx || 0;
    const selected = list[idx] || list[0];
    const startInit = opts.startDate || todayStr;
    $('pubBookBadge').textContent = isGedung ? 'SEWA GEDUNG & LAHAN' : 'SEWA RUANG PERTEMUAN';
    $('pubBookTitle').textContent = isGedung ? 'Formulir Sewa Gedung / Lahan' : 'Formulir Sewa Ruang';
    body.innerHTML = `
      <form id="pubBookForm">
        <div class="formgrid">
          <label class="full">
            <span class="input-label-text">Pilih Fasilitas</span>
            <select name="itemIdx" id="pubAssetIdx">
              ${list.map((r, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${esc(r[0])} — ${rup(r[1])} ${esc(r[2])}</option>`).join('')}
            </select>
          </label>
          <label>
            <span class="input-label-text">Tanggal Mulai</span>
            <input type="date" name="start" id="pubStart" min="${todayStr}" value="${startInit}" required>
          </label>
          <label>
            <span class="input-label-text">Tanggal Selesai</span>
            <input type="date" name="end" id="pubEnd" min="${todayStr}" value="${startInit}" required>
          </label>
          <label>
            <span class="input-label-text">Nama Penyewa / Lembaga</span>
            <input name="tenant" required placeholder="Nama pribadi / fakultas / instansi">
          </label>
          <label>
            <span class="input-label-text">No. WhatsApp / HP</span>
            <input name="contact" required placeholder="Contoh: 081234567890">
          </label>
          <label class="full">
            <span class="input-label-text">Nama Kegiatan / Keperluan</span>
            <input name="eventName" required placeholder="Contoh: Seminar Nasional / Workshop / Rapat Kerja">
          </label>
          <label class="full">
            <span class="input-label-text">Email (Opsional)</span>
            <input name="email" type="email" placeholder="nama@email.com">
          </label>
          <label class="full">
            <span class="input-label-text">Catatan Tambahan (Opsional)</span>
            <textarea name="note" placeholder="Kebutuhan sound system, layout kursi, dll."></textarea>
          </label>
        </div>
        <div class="booking-summary-box">
          <div><small id="pubCalcDetail">1 hari × ${rup(selected[1])}</small><strong id="pubCalcTotal">${rup(selected[1])}</strong></div>
          <button type="submit" class="btn" id="pubBookSubmit">Ajukan Sewa</button>
        </div>
        <p id="pubBookErr" class="error"></p>
      </form>
    `;

    const recalc = () => {
      const r = list[Number($('pubAssetIdx').value)] || list[0];
      const d1 = new Date($('pubStart').value + 'T12:00:00');
      const d2 = new Date($('pubEnd').value + 'T12:00:00');
      const days = Math.max(1, Math.round((d2 - d1) / 86400000) + 1);
      $('pubCalcDetail').textContent = `${days} hari/sesi × ${rup(r[1])}`;
      $('pubCalcTotal').textContent = rup(days * r[1]);
    };
    ['pubAssetIdx', 'pubStart', 'pubEnd'].forEach(id => $(id).addEventListener('input', recalc));
    recalc();

    $('pubBookForm').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const r = list[Number(fd.get('itemIdx'))] || list[0];
      const startStr = String(fd.get('start'));
      const endInclusive = String(fd.get('end'));
      if (endInclusive < startStr) {
        $('pubBookErr').textContent = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
        return;
      }
      const endExclusive = addDaysStr(endInclusive, 1);
      const cat = isGedung ? (r[0].toLowerCase().includes('lahan') ? 'Lahan' : 'Gedung') : 'Ruang';
      const errEl = $('pubBookErr');
      const btn = $('pubBookSubmit');
      errEl.textContent = '';
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
      try {
        const res = await api('/public/book/persewaan', 'POST', {
          asset: r[0],
          category: cat,
          tenant: String(fd.get('tenant') || '').trim(),
          contact: String(fd.get('contact') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          eventName: String(fd.get('eventName') || '').trim(),
          start: startStr,
          end: endExclusive,
          unitPrice: r[1],
          note: String(fd.get('note') || '').trim()
        });
        fetchPublicAvailability(startStr.slice(0, 7));
        renderBookingReceipt({
          code: res.code,
          title: r[0],
          rows: [
            ['Fasilitas', r[0]],
            ['Tanggal', `${startStr} s/d ${endInclusive} (${res.days} hari)`],
            ['Penyewa', String(fd.get('tenant'))],
            ['Kegiatan', String(fd.get('eventName'))],
            ['Estimasi Tarif', rup(res.total)],
            ['Status', res.status]
          ],
          waPhone: merchandiseWa,
          waText: `Halo Admin P2B, saya sudah mengajukan sewa ${r[0]} dengan kode ${res.code} untuk tanggal ${startStr} s/d ${endInclusive} atas nama ${fd.get('tenant')}.`
        });
        toast('Pengajuan sewa berhasil dikirim!');
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false;
        btn.textContent = 'Ajukan Sewa';
      }
    };
  } else if (kind === 'merch') {
    const idx = opts.idx || 0;
    const item = merchandiseList[idx] || merchandiseList[0];
    $('pubBookBadge').textContent = 'PEMESANAN MERCHANDISE';
    $('pubBookTitle').textContent = 'Pesan ' + item[0];
    body.innerHTML = `
      <form id="pubBookForm">
        <div class="formgrid">
          <label class="full">
            <span class="input-label-text">Produk</span>
            <select name="itemIdx" id="pubMerchIdx">
              ${merchandiseList.map((m, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${esc(m[0])} — ${rup(m[1])}</option>`).join('')}
            </select>
          </label>
          <label>
            <span class="input-label-text">Jumlah</span>
            <input type="number" name="qty" id="pubQty" min="1" max="1000" value="1" required>
          </label>
          <label>
            <span class="input-label-text">Ukuran / Warna</span>
            <input name="variant" placeholder="Contoh: Size L / Hijau">
          </label>
          <label>
            <span class="input-label-text">Nama Pemesan</span>
            <input name="buyer" required placeholder="Nama lengkap">
          </label>
          <label>
            <span class="input-label-text">No. WhatsApp / HP</span>
            <input name="contact" required placeholder="Contoh: 081234567890">
          </label>
          <label>
            <span class="input-label-text">Pengambilan</span>
            <select name="deliveryMethod">
              <option value="Ambil di Kantor P2B">Ambil di Kantor P2B (Kampus 1)</option>
              <option value="Antar Area Kampus">Antar Area Kampus</option>
            </select>
          </label>
          <label>
            <span class="input-label-text">Email (Opsional)</span>
            <input name="email" type="email" placeholder="nama@email.com">
          </label>
          <label class="full">
            <span class="input-label-text">Catatan (Opsional)</span>
            <textarea name="note" placeholder="Keterangan tambahan..."></textarea>
          </label>
        </div>
        <div class="booking-summary-box">
          <div><small id="pubCalcDetail">1 × ${rup(item[1])}</small><strong id="pubCalcTotal">${rup(item[1])}</strong></div>
          <button type="submit" class="btn" id="pubBookSubmit">Kirim Pesanan</button>
        </div>
        <p id="pubBookErr" class="error"></p>
      </form>
    `;

    const recalc = () => {
      const m = merchandiseList[Number($('pubMerchIdx').value)] || merchandiseList[0];
      const q = Math.max(1, Number($('pubQty').value || 1));
      $('pubCalcDetail').textContent = `${q} × ${rup(m[1])}`;
      $('pubCalcTotal').textContent = rup(q * m[1]);
    };
    ['pubMerchIdx', 'pubQty'].forEach(id => $(id).addEventListener('input', recalc));
    recalc();

    $('pubBookForm').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const m = merchandiseList[Number(fd.get('itemIdx'))] || merchandiseList[0];
      const errEl = $('pubBookErr');
      const btn = $('pubBookSubmit');
      errEl.textContent = '';
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
      try {
        const res = await api('/public/book/merchandise', 'POST', {
          product: m[0],
          price: m[1],
          qty: Number(fd.get('qty') || 1),
          variant: String(fd.get('variant') || '').trim(),
          buyer: String(fd.get('buyer') || '').trim(),
          contact: String(fd.get('contact') || '').trim(),
          email: String(fd.get('email') || '').trim(),
          deliveryMethod: String(fd.get('deliveryMethod') || 'Ambil di Kantor P2B'),
          note: String(fd.get('note') || '').trim()
        });
        renderBookingReceipt({
          code: res.code,
          title: m[0],
          rows: [
            ['Produk', `${m[0]} (${fd.get('variant') || 'Standar'})`],
            ['Jumlah', `${fd.get('qty')} pcs`],
            ['Pemesan', String(fd.get('buyer'))],
            ['Total', rup(res.total)],
            ['Status', res.status]
          ],
          waPhone: merchandiseWa,
          waText: `Halo Admin P2B, saya sudah memesan ${m[0]} (${fd.get('qty')} pcs) dengan kode pesanan ${res.code} atas nama ${fd.get('buyer')}.`
        });
        toast('Pesanan merchandise berhasil dikirim!');
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false;
        btn.textContent = 'Kirim Pesanan';
      }
    };
  } else if (kind === 'catering') {
    const partners = publicCateringPartners;
    const defPid = opts.partnerId || (partners[0]?.id || '');
    $('pubBookBadge').textContent = 'PEMESANAN CATERING KAMPUS';
    $('pubBookTitle').textContent = 'Formulir Pemesanan Catering';
    body.innerHTML = `
      <form id="pubBookForm">
        <div class="formgrid">
          <label>
            <span class="input-label-text">Asal Pemesan</span>
            <select name="type" required>
              <option value="Rektorat">Rektorat</option>
              <option value="Fakultas" selected>Fakultas</option>
              <option value="Pascasarjana">Pascasarjana</option>
              <option value="Unit">Unit</option>
              <option value="Umum">Umum</option>
            </select>
          </label>
          <label>
            <span class="input-label-text">Nama Fakultas / Unit / Instansi</span>
            <input name="unit" required placeholder="Contoh: Fakultas Sains & Teknologi">
          </label>
          <label>
            <span class="input-label-text">Nama Penanggung Jawab</span>
            <input name="requester" required placeholder="Nama pemesan / PIC">
          </label>
          <label>
            <span class="input-label-text">No. WhatsApp / HP</span>
            <input name="contact" required placeholder="Contoh: 081234567890">
          </label>
          <label class="full">
            <span class="input-label-text">Nama Kegiatan</span>
            <input name="event" required placeholder="Contoh: Rapat Kerja / Seminar Nasional">
          </label>
          <label>
            <span class="input-label-text">Tanggal Pengantaran</span>
            <input type="date" name="eventDate" min="${todayStr}" value="${addDaysStr(todayStr, 3)}" required>
          </label>
          <label>
            <span class="input-label-text">Jam Pengantaran</span>
            <input type="time" name="eventTime" value="11:30" required>
          </label>
          <label class="full">
            <span class="input-label-text">Alamat / Ruang Pengantaran</span>
            <input name="address" required value="Kampus UIN Maulana Malik Ibrahim Malang">
          </label>
          ${partners.length ? `
            <label>
              <span class="input-label-text">Mitra Catering</span>
              <select name="partnerId" id="pubCatPartner">
                ${partners.map(p => `<option value="${esc(p.id)}" ${p.id === defPid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
              </select>
            </label>
            <label>
              <span class="input-label-text">Pilih Paket / Menu Katalog</span>
              <select name="catalogId" id="pubCatItem"></select>
            </label>
          ` : `
            <label class="full">
              <span class="input-label-text">Nama Paket / Menu yang Dipesan</span>
              <input name="customName" id="pubCustomMenu" required placeholder="Contoh: Nasi Kotak Ayam Bakar + Snack Box">
            </label>
          `}
          <label>
            <span class="input-label-text">Jumlah Porsi / Box</span>
            <input type="number" name="qty" id="pubCatQty" min="1" max="10000" value="50" required>
          </label>
          <label>
            <span class="input-label-text">Estimasi Harga Satuan (Rp)</span>
            <input type="number" name="price" id="pubCatPrice" min="0" value="35000" required>
          </label>
          <label class="full">
            <span class="input-label-text">Catatan Tambahan (Opsional)</span>
            <textarea name="note" placeholder="Permintaan menu khusus, alergi, dll."></textarea>
          </label>
        </div>
        <div class="booking-summary-box">
          <div><small id="pubCalcDetail">Estimasi nilai pesanan</small><strong id="pubCalcTotal">Rp 0</strong></div>
          <button type="submit" class="btn" id="pubBookSubmit">Kirim Pesanan Catering</button>
        </div>
        <p id="pubBookErr" class="error"></p>
      </form>
    `;

    const fillCatalog = () => {
      const selP = $('pubCatPartner');
      const selI = $('pubCatItem');
      if (!selP || !selI) return;
      const p = partners.find(x => x.id === selP.value);
      const items = p?.catalog || [];
      selI.innerHTML = items.map(c => `<option value="${esc(c.id)}" data-price="${c.price}" data-min="${c.minOrder || 1}" data-name="${esc(c.name)}">${esc(c.name)} — ${rup(c.price)}/${esc(c.unit || 'box')}</option>`).join('') + '<option value="" data-price="35000" data-min="1" data-name="Menu Khusus">Menu Khusus / Konsultasi</option>';
      applyCatalogPrice();
    };
    const applyCatalogPrice = () => {
      const selI = $('pubCatItem');
      if (selI) {
        const opt = selI.selectedOptions[0];
        if (opt) {
          $('pubCatPrice').value = Number(opt.dataset.price || 0);
          const minQ = Number(opt.dataset.min || 1);
          if (Number($('pubCatQty').value) < minQ) $('pubCatQty').value = minQ;
        }
      }
      recalc();
    };
    const recalc = () => {
      const q = Math.max(1, Number($('pubCatQty').value || 1));
      const pr = Math.max(0, Number($('pubCatPrice').value || 0));
      $('pubCalcDetail').textContent = `${q} porsi × ${rup(pr)}`;
      $('pubCalcTotal').textContent = rup(q * pr);
    };
    if ($('pubCatPartner')) $('pubCatPartner').addEventListener('change', fillCatalog);
    if ($('pubCatItem')) $('pubCatItem').addEventListener('change', applyCatalogPrice);
    ['pubCatQty', 'pubCatPrice'].forEach(id => $(id).addEventListener('input', recalc));
    fillCatalog();
    recalc();

    $('pubBookForm').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const selI = $('pubCatItem');
      const itemName = selI ? (selI.selectedOptions[0]?.dataset.name || 'Paket Catering') : String(fd.get('customName') || 'Paket Catering');
      const catalogId = selI ? selI.value : '';
      const errEl = $('pubBookErr');
      const btn = $('pubBookSubmit');
      errEl.textContent = '';
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
      try {
        const res = await api('/public/book/catering', 'POST', {
          type: String(fd.get('type') || 'Umum'),
          unit: String(fd.get('unit') || '').trim(),
          requester: String(fd.get('requester') || '').trim(),
          contact: String(fd.get('contact') || '').trim(),
          event: String(fd.get('event') || '').trim(),
          eventDate: String(fd.get('eventDate')),
          eventTime: String(fd.get('eventTime') || '11:30'),
          address: String(fd.get('address') || '').trim(),
          partnerId: String(fd.get('partnerId') || ''),
          items: [{ name: itemName, qty: Number(fd.get('qty') || 1), price: Number(fd.get('price') || 0), catalogId }],
          note: String(fd.get('note') || '').trim()
        });
        renderBookingReceipt({
          code: res.code,
          title: itemName,
          rows: [
            ['Paket / Menu', `${itemName} × ${fd.get('qty')}`],
            ['Kegiatan', String(fd.get('event'))],
            ['Pengantaran', `${fd.get('eventDate')} ${fd.get('eventTime')}`],
            ['Pemesan', `${fd.get('requester')} (${fd.get('unit')})`],
            ['Estimasi Nilai PO', rup(res.total)],
            ['Status', res.status]
          ],
          waPhone: merchandiseWa,
          waText: `Halo Admin P2B, saya sudah mengajukan pesanan catering dengan Nomor PO ${res.code} untuk kegiatan ${fd.get('event')} pada ${fd.get('eventDate')}.`
        });
        toast('Pesanan Catering berhasil dikirim!');
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false;
        btn.textContent = 'Kirim Pesanan Catering';
      }
    };
  } else if (kind === 'ticketing') {
    const partners = publicTicketingPartners;
    const defPid = opts.partnerId || (partners[0]?.id || '');
    const defSrv = opts.service || 'Tiket Pesawat';
    $('pubBookBadge').textContent = 'PEMESANAN TICKETING & TRAVEL';
    $('pubBookTitle').textContent = 'Formulir Pemesanan Perjalanan';
    body.innerHTML = `
      <form id="pubBookForm">
        <div class="formgrid">
          <label>
            <span class="input-label-text">Jenis Layanan</span>
            <select name="service" id="pubTrvService">
              ${['Tiket Pesawat', 'Tiket Kereta', 'Tiket Kapal Laut', 'Tiket Bus', 'Voucher Hotel', 'Sewa Kendaraan', 'Paket All-in Travel'].map(s => `<option ${s === defSrv ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
          <label>
            <span class="input-label-text">Asal Pemesan</span>
            <select name="type" required>
              <option value="Rektorat">Rektorat</option>
              <option value="Fakultas" selected>Fakultas</option>
              <option value="Pascasarjana">Pascasarjana</option>
              <option value="Unit">Unit</option>
              <option value="Umum">Umum</option>
            </select>
          </label>
          <label>
            <span class="input-label-text">Nama Fakultas / Unit / Instansi</span>
            <input name="unit" required placeholder="Contoh: Pascasarjana">
          </label>
          <label>
            <span class="input-label-text">Nama Penanggung Jawab</span>
            <input name="requester" required placeholder="Nama PIC pemesan">
          </label>
          <label>
            <span class="input-label-text">No. WhatsApp / HP</span>
            <input name="contact" required placeholder="Contoh: 081234567890">
          </label>
          <label>
            <span class="input-label-text">Keperluan Perjalanan</span>
            <input name="event" required placeholder="Contoh: Rapat Koordinasi / Dinas Luar Kota">
          </label>
          <label>
            <span class="input-label-text">Kota Asal / Titik Jemput</span>
            <input name="origin" required value="Malang / Surabaya">
          </label>
          <label>
            <span class="input-label-text">Kota Tujuan / Lokasi Hotel</span>
            <input name="address" required placeholder="Contoh: Jakarta Pusat">
          </label>
          <label>
            <span class="input-label-text">Tanggal Berangkat / Check-in</span>
            <input type="date" name="eventDate" min="${todayStr}" value="${addDaysStr(todayStr, 3)}" required>
          </label>
          <label>
            <span class="input-label-text">Tanggal Kembali / Check-out</span>
            <input type="date" name="endDate" min="${todayStr}" value="${addDaysStr(todayStr, 5)}" required>
          </label>
          <label class="full">
            <span class="input-label-text">Daftar Nama Penumpang / Tamu (sesuai KTP/Paspor)</span>
            <textarea name="travelers" required placeholder="Tuliskan nama penumpang/tamu yang berangkat..."></textarea>
          </label>
          ${partners.length ? `
            <label>
              <span class="input-label-text">Mitra Travel</span>
              <select name="partnerId" id="pubTrvPartner">
                ${partners.map(p => `<option value="${esc(p.id)}" ${p.id === defPid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
              </select>
            </label>
            <label>
              <span class="input-label-text">Paket / Layanan Katalog</span>
              <select name="catalogId" id="pubTrvItem"></select>
            </label>
          ` : ''}
          <label>
            <span class="input-label-text">Jumlah Orang / Unit / Malam</span>
            <input type="number" name="qty" id="pubTrvQty" min="1" max="500" value="1" required>
          </label>
          <label>
            <span class="input-label-text">Estimasi Tarif Satuan (Rp)</span>
            <input type="number" name="price" id="pubTrvPrice" min="0" value="1500000" required>
          </label>
          <label class="full">
            <span class="input-label-text">Preferensi Perjalanan (Maskapai / Kereta / Kapal / Bus / Hotel)</span>
            <textarea name="travelNotes" placeholder="Maskapai, nama kereta/kapal/PO bus, kelas, jam berangkat, tipe kamar, bagasi, dll."></textarea>
          </label>
        </div>
        <div class="booking-summary-box">
          <div><small id="pubCalcDetail">Estimasi nilai perjalanan</small><strong id="pubCalcTotal">Rp 0</strong></div>
          <button type="submit" class="btn" id="pubBookSubmit">Kirim Pesanan Travel</button>
        </div>
        <p id="pubBookErr" class="error"></p>
      </form>
    `;

    const fillTrvCatalog = () => {
      const selP = $('pubTrvPartner');
      const selI = $('pubTrvItem');
      if (!selP || !selI) return;
      const p = partners.find(x => x.id === selP.value);
      const items = p?.catalog || [];
      selI.innerHTML = items.map(c => `<option value="${esc(c.id)}" data-price="${c.price}" data-name="${esc(c.name)}">${esc(c.name)} — ${rup(c.price)}/${esc(c.unit || 'orang')}</option>`).join('') + '<option value="" data-price="1500000" data-name="Permintaan Perjalanan Khusus">Layanan Khusus / Sesuai Penawaran</option>';
      applyTrvPrice();
    };
    const applyTrvPrice = () => {
      const selI = $('pubTrvItem');
      if (selI && selI.selectedOptions[0]) {
        $('pubTrvPrice').value = Number(selI.selectedOptions[0].dataset.price || 0);
      }
      recalc();
    };
    const recalc = () => {
      const q = Math.max(1, Number($('pubTrvQty').value || 1));
      const pr = Math.max(0, Number($('pubTrvPrice').value || 0));
      $('pubCalcDetail').textContent = `${q} × ${rup(pr)}`;
      $('pubCalcTotal').textContent = rup(q * pr);
    };
    if ($('pubTrvPartner')) $('pubTrvPartner').addEventListener('change', fillTrvCatalog);
    if ($('pubTrvItem')) $('pubTrvItem').addEventListener('change', applyTrvPrice);
    ['pubTrvQty', 'pubTrvPrice'].forEach(id => $(id).addEventListener('input', recalc));
    fillTrvCatalog();
    recalc();

    $('pubBookForm').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const selI = $('pubTrvItem');
      const srv = String(fd.get('service') || 'Tiket Pesawat');
      const itemName = selI ? (selI.selectedOptions[0]?.dataset.name || srv) : srv;
      const catalogId = selI ? selI.value : '';
      const errEl = $('pubBookErr');
      const btn = $('pubBookSubmit');
      errEl.textContent = '';
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
      try {
        const res = await api('/public/book/ticketing', 'POST', {
          type: String(fd.get('type') || 'Umum'),
          unit: String(fd.get('unit') || '').trim(),
          requester: String(fd.get('requester') || '').trim(),
          contact: String(fd.get('contact') || '').trim(),
          service: srv,
          origin: String(fd.get('origin') || '').trim(),
          address: String(fd.get('address') || '').trim(),
          travelers: String(fd.get('travelers') || '').trim(),
          event: String(fd.get('event') || '').trim(),
          eventDate: String(fd.get('eventDate')),
          eventTime: '08:00',
          endDate: String(fd.get('endDate')),
          partnerId: String(fd.get('partnerId') || ''),
          items: [{ name: itemName, qty: Number(fd.get('qty') || 1), price: Number(fd.get('price') || 0), catalogId }],
          travelNotes: String(fd.get('travelNotes') || '').trim()
        });
        renderBookingReceipt({
          code: res.code,
          title: itemName,
          rows: [
            ['Layanan', `${srv} — ${itemName}`],
            ['Rute / Tujuan', `${fd.get('origin')} → ${fd.get('address')}`],
            ['Jadwal', `${fd.get('eventDate')} s/d ${fd.get('endDate')}`],
            ['Pemesan', `${fd.get('requester')} (${fd.get('unit')})`],
            ['Estimasi Nilai PO', rup(res.total)],
            ['Status', res.status]
          ],
          waPhone: merchandiseWa,
          waText: `Halo Admin P2B, saya sudah mengajukan pesanan ${srv} dengan Nomor PO ${res.code} rute ${fd.get('origin')} - ${fd.get('address')} tanggal ${fd.get('eventDate')}.`
        });
        toast('Pesanan Ticketing & Travel berhasil dikirim!');
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false;
        btn.textContent = 'Kirim Pesanan Travel';
      }
    };
  }

  overlay.hidden = false;
}

/* ==========================================================================
   INTERNAL CONTROL CENTER & SUPERAPP WORKSPACE
   ========================================================================== */
if ($('menuToggle')) {
  $('menuToggle').onclick = () => $('publicNav').classList.toggle('open');
}

document.querySelectorAll('[data-auth-mode]').forEach(b => {
  b.onclick = () => setAuthMode(b.dataset.authMode);
});

function updateAccessBtn() {
  const btn = $('accessBtn');
  if (!btn) return;
  if (!user) {
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg> <span>Masuk per Bagian</span>`;
    btn.onclick = () => openAuthModal('login');
    return;
  }

  const isInternal = $('internalApp') && !$('internalApp').hidden;
  if (isInternal) {
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg> <span>Beranda Publik</span>`;
    btn.onclick = () => nav('beranda');
  } else {
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg> <span>Buka Portal Internal</span>`;
    btn.onclick = () => internal();
  }
}

if ($('accessBtn')) updateAccessBtn();
if ($('closeAuth')) $('closeAuth').onclick = () => ($('authOverlay').hidden = true);

if ($('loginForm')) {
  $('loginForm').onsubmit = async e => {
    e.preventDefault();
    $('authError').textContent = '';
    let d = Object.fromEntries(new FormData(e.target));
    try {
      let r = await api('/login', 'POST', d);
      token = r.access_token;
      user = r.user;
      sessionStorage.setItem('p2b_token', token);
      localStorage.setItem('p2b_token', token);
      e.target.reset();
      $('authOverlay').hidden = true;
      const target = pendingModule || defaultInternalPageFor(user);
      const act = pendingAction;
      pendingModule = null;
      pendingAction = null;
      if (target === 'public_sicakep') {
        if (user.is_staff) {
          nav('sicakep');
        } else {
          toast('Akun Pemesan / Mitra tidak memiliki akses ke SiCAKeP.');
          internal(defaultInternalPageFor(user));
        }
      } else if (target === 'marketplace_sicantik') {
        nav('marketplace', 'sicantik');
      } else {
        internal(target, act);
      }
      toast('Selamat datang, ' + user.name);
    } catch (err) {
      $('authError').textContent = err.message;
    }
  };
}

if ($('registerForm')) {
  $('registerForm').onsubmit = async e => {
    e.preventDefault();
    $('authError').textContent = '';
    let d = Object.fromEntries(new FormData(e.target));
    try {
      let r = await api('/register', 'POST', d);
      token = r.access_token;
      user = r.user;
      sessionStorage.setItem('p2b_token', token);
      localStorage.setItem('p2b_token', token);
      e.target.reset();
      $('authOverlay').hidden = true;
      const target = pendingModule && ['service_control', 'catering_app', 'ticketing_app', 'marketplace_sicantik'].includes(pendingModule)
        ? pendingModule
        : 'service_control';
      const act = pendingAction;
      pendingModule = null;
      pendingAction = null;
      if (target === 'marketplace_sicantik') {
        nav('marketplace', 'sicantik');
      } else {
        internal(target, act);
      }
      toast('Akun Pemesan berhasil dibuat! Selamat datang, ' + user.name);
    } catch (err) {
      $('authError').textContent = err.message;
    }
  };
}

if ($('logoutBtn')) $('logoutBtn').onclick = signout;

function signout() {
  token = '';
  user = null;
  sessionStorage.removeItem('p2b_token');
  localStorage.removeItem('p2b_token');
  if (poll) clearInterval(poll);
  $('publicSite').hidden = false;
  $('internalApp').hidden = true;
  document.querySelector('footer').hidden = false;
  updateAccessBtn();
  nav('beranda');
}

const SIDE_LABELS = {
  dashboard: 'Dashboard',
  sicakep_app: 'SiCAKeP',
  service_control: 'SiCanTik',
  catering_app: 'Catering P2B',
  ticketing_app: 'Ticketing & Travel',
  pks: 'Data PKS',
  tagihan: 'Tagihan & Piutang',
  tugas: 'Tugas PKS',
  laundry: 'Laundry',
  rumah_reservasi: 'RS • Reservasi',
  rumah_transaksi: 'RS • Keuangan',
  rumah_stok: 'RS • Persediaan',
  kantin: 'Kantin',
  persewaan: 'Persewaan Aset',
  pesanan_merch: 'Merchandise',
  kinerja_divisi: 'Kinerja Divisi',
  berita: 'Berita',
  kontak: 'Kontak Masuk',
  migrasi: 'Migrasi Data',
  users: 'Pengguna',
  audit: 'Log Audit'
};

function sideItem(id, tag = '') {
  return tag ? { id, label: SIDE_LABELS[id] || id, tag } : { id, label: SIDE_LABELS[id] || id };
}

function sideLinkItem(id, label, action = '', tag = '') {
  const item = { id, label: label || SIDE_LABELS[id] || id };
  if (action) item.action = action;
  if (tag) item.tag = tag;
  return item;
}

function buildSidebarGroups(u) {
  const divShort = (DIVS.find(x => x[0] === u.division)?.[1] || u.division || 'Divisi');

  if (u.role === 'pemesan') {
    return {
      primary: sideLinkItem('service_control', 'Layanan SiCanTik', '', 'V2.1'),
      groups: []
    };
  }
  if (u.role === 'mitra_catering') {
    return {
      primary: sideLinkItem('catering_app', 'Kendali Catering (10%)'),
      groups: []
    };
  }
  if (u.role === 'mitra_travel') {
    return {
      primary: sideLinkItem('ticketing_app', 'Kendali Ticketing (5%)'),
      groups: []
    };
  }
  if (u.role === 'ppk') {
    return {
      primary: sideLinkItem('sicakep_app', 'Dashboard PPK', 'dashboard'),
      groups: [
        {
          title: 'OTORISASI & ANGGARAN',
          collapsible: true,
          defaultCollapsed: false,
          items: [
            sideLinkItem('sicakep_app', 'Meja Persetujuan', 'inbox'),
            sideLinkItem('sicakep_app', 'Usulan Belanja', 'expense'),
            sideLinkItem('sicakep_app', 'Pagu & Serapan', 'budget'),
            sideLinkItem('sicakep_app', 'Koordinasi & Disposisi', 'coord')
          ]
        },
        {
          title: 'LAPORAN & PANTAU',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('dashboard', 'Ringkasan P2B'),
            sideLinkItem('sicakep_app', 'Laporan SiCAKeP', 'reports'),
            sideLinkItem('service_control', 'SiCanTik (Auditor)')
          ]
        }
      ]
    };
  }
  if (u.role === 'bendahara') {
    return {
      primary: sideLinkItem('sicakep_app', 'Dashboard Bendahara', 'dashboard'),
      groups: [
        {
          title: 'PEMBAYARAN & ANGGARAN',
          collapsible: true,
          defaultCollapsed: false,
          items: [
            sideLinkItem('sicakep_app', 'Meja Persetujuan', 'inbox'),
            sideLinkItem('sicakep_app', 'Usulan Belanja', 'expense'),
            sideLinkItem('sicakep_app', 'Pagu & Serapan', 'budget'),
            sideLinkItem('sicakep_app', 'Pendapatan', 'revenue')
          ]
        },
        {
          title: 'LAPORAN & PANTAU',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('dashboard', 'Ringkasan P2B'),
            sideLinkItem('sicakep_app', 'Laporan SiCAKeP', 'reports'),
            sideLinkItem('service_control', 'SiCanTik (Auditor)')
          ]
        }
      ]
    };
  }
  if (u.role === 'perencana') {
    return {
      primary: sideLinkItem('sicakep_app', 'Dashboard Perencana', 'dashboard'),
      groups: [
        {
          title: 'PAGU & VERIFIKASI',
          collapsible: true,
          defaultCollapsed: false,
          items: [
            sideLinkItem('sicakep_app', 'Meja Persetujuan', 'inbox'),
            sideLinkItem('sicakep_app', 'Pagu & Serapan', 'budget'),
            sideLinkItem('sicakep_app', 'Usulan Belanja', 'expense'),
            sideLinkItem('sicakep_app', 'Kegiatan & IKU', 'activity'),
            sideLinkItem('sicakep_app', 'Koordinasi & Disposisi', 'coord')
          ]
        },
        {
          title: 'LAPORAN & PANTAU',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('dashboard', 'Ringkasan P2B'),
            sideLinkItem('sicakep_app', 'Laporan Rektor A4', 'rectorReport'),
            sideLinkItem('sicakep_app', 'Laporan SiCAKeP', 'reports'),
            sideLinkItem('service_control', 'SiCanTik (Auditor)')
          ]
        }
      ]
    };
  }
  if (u.role === 'viewer') {
    return {
      primary: sideLinkItem('dashboard', 'Dashboard Auditor'),
      groups: [
        {
          title: 'AUDIT & LAPORAN',
          collapsible: true,
          defaultCollapsed: false,
          items: [
            sideLinkItem('sicakep_app', 'SiCAKeP (Mode Baca)', 'dashboard'),
            sideLinkItem('sicakep_app', 'Laporan SiCAKeP', 'reports'),
            sideLinkItem('service_control', 'SiCanTik (Auditor)')
          ]
        },
        {
          title: 'DATA BACA DIVISI',
          collapsible: true,
          defaultCollapsed: true,
          items: [sideItem('pks'), sideItem('tagihan'), sideItem('kinerja_divisi')]
        }
      ]
    };
  }
  if (u.role === 'manajer_it') {
    return {
      primary: sideLinkItem('dashboard', 'Dashboard Marketing & IT'),
      groups: [
        {
          title: 'KINERJA & KOORDINASI',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('sicakep_app', 'SiCAKeP • Ringkasan', 'dashboard'),
            sideLinkItem('sicakep_app', 'Kegiatan & IKU', 'activity'),
            sideLinkItem('sicakep_app', 'Koordinasi & Disposisi', 'coord')
          ]
        },
        {
          title: 'PUBLIKASI & WEB',
          collapsible: true,
          defaultCollapsed: false,
          items: [
            sideLinkItem('berita', 'Info & Publikasi Berita'),
            sideLinkItem('kontak', 'Pesan Kontak Masuk')
          ]
        },
        {
          title: 'PEMANTAUAN',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('service_control', 'SiCanTik (Auditor)'),
            sideLinkItem('sicakep_app', 'Laporan SiCAKeP', 'reports')
          ]
        }
      ]
    };
  }
  if (u.role === 'sekretaris') {
    return {
      primary: sideLinkItem('dashboard', 'Dashboard Sekretaris'),
      groups: [
        {
          title: 'KINERJA & KOORDINASI',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('sicakep_app', 'SiCAKeP • Ringkasan', 'dashboard'),
            sideLinkItem('sicakep_app', 'Kegiatan & IKU', 'activity'),
            sideLinkItem('sicakep_app', 'Koordinasi & Disposisi', 'coord'),
            sideLinkItem('sicakep_app', 'Kendali PKS (SiCAKeP)', 'pks')
          ]
        },
        {
          title: 'PKS & PUBLIKASI',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideItem('pks'),
            sideItem('tugas'),
            sideLinkItem('berita', 'Info & Publikasi Berita'),
            sideLinkItem('kontak', 'Pesan Kontak Masuk')
          ]
        },
        {
          title: 'LAPORAN',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('sicakep_app', 'Laporan Rektor A4', 'rectorReport'),
            sideLinkItem('sicakep_app', 'Laporan SiCAKeP', 'reports')
          ]
        }
      ]
    };
  }
  if (u.role === 'manajer_keuangan') {
    return {
      primary: sideLinkItem('dashboard', 'Dashboard Keuangan'),
      groups: [
        {
          title: 'ANGGARAN & REVIU',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('sicakep_app', 'SiCAKeP • Ringkasan', 'dashboard'),
            sideLinkItem('sicakep_app', 'Pendapatan', 'revenue'),
            sideLinkItem('sicakep_app', 'Pagu & Serapan', 'budget'),
            sideLinkItem('sicakep_app', 'Usulan Belanja', 'expense'),
            sideLinkItem('sicakep_app', 'Meja Persetujuan', 'inbox')
          ]
        },
        {
          title: 'KEUANGAN UNIT',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideItem('pks'),
            sideItem('tagihan'),
            sideItem('laundry'),
            sideItem('rumah_transaksi'),
            sideItem('kantin'),
            sideItem('persewaan'),
            sideItem('pesanan_merch')
          ]
        },
        {
          title: 'LAPORAN',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('sicakep_app', 'Laporan Rektor A4', 'rectorReport'),
            sideLinkItem('sicakep_app', 'Laporan SiCAKeP', 'reports')
          ]
        }
      ]
    };
  }
  if (u.role === 'manajer_operasional') {
    return {
      primary: sideLinkItem('dashboard', 'Dashboard Operasional'),
      groups: [
        {
          title: 'KINERJA & KOORDINASI',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('sicakep_app', 'SiCAKeP • Ringkasan', 'dashboard'),
            sideLinkItem('sicakep_app', 'Kegiatan & IKU', 'activity'),
            sideLinkItem('sicakep_app', 'Koordinasi & Disposisi', 'coord'),
            sideLinkItem('sicakep_app', 'Persediaan', 'inventory'),
            sideLinkItem('sicakep_app', 'BMN', 'assets')
          ]
        },
        {
          title: 'UNIT USAHA',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideItem('pks'),
            sideItem('tugas'),
            sideItem('laundry'),
            sideItem('rumah_reservasi'),
            sideItem('rumah_stok'),
            sideItem('kantin'),
            sideItem('persewaan'),
            sideItem('pesanan_merch'),
            sideItem('kinerja_divisi')
          ]
        },
        {
          title: 'PUBLIKASI',
          collapsible: true,
          defaultCollapsed: true,
          items: [
            sideLinkItem('berita', 'Info & Publikasi Berita'),
            sideLinkItem('kontak', 'Pesan Kontak Masuk')
          ]
        }
      ]
    };
  }
  if (u.role === 'kepala_divisi' || u.role === 'operator') {
    const primaryLabel = u.role === 'operator' ? 'Dashboard Admin P2B' : 'Dashboard ' + divShort;
    const isKom = u.division === 'komersial';
    const groups = [
      {
        title: 'KINERJA & ANGGARAN',
        collapsible: true,
        defaultCollapsed: true,
        items: [
          sideLinkItem('sicakep_app', 'SiCAKeP • Divisi', 'dashboard'),
          sideLinkItem('sicakep_app', 'Kegiatan & IKU', 'activity'),
          sideLinkItem('sicakep_app', 'Pendapatan', 'revenue'),
          sideLinkItem('sicakep_app', 'Usulan Belanja', 'expense')
        ]
      }
    ];
    groups.push({
      title: isKom ? 'OPERASIONAL KOMERSIAL' : 'OPERASIONAL DIVISI',
      collapsible: true,
      defaultCollapsed: isKom,
      items: isKom
        ? [
            sideItem('pks'),
            sideItem('tagihan'),
            sideItem('tugas'),
            sideItem('laundry'),
            sideItem('rumah_reservasi'),
            sideItem('rumah_transaksi'),
            sideItem('rumah_stok'),
            sideItem('kantin'),
            sideItem('persewaan'),
            sideItem('pesanan_merch'),
            sideItem('kinerja_divisi')
          ]
        : [sideItem('pks'), sideItem('tagihan'), sideItem('tugas'), sideItem('kinerja_divisi')]
    });
    return { primary: sideLinkItem('dashboard', primaryLabel), groups };
  }

  // Kepala P2B (superadmin): desain akordeon ringkas sesuai kewenangan penuh
  return {
    primary: sideLinkItem('dashboard', 'Dashboard Kepala P2B'),
    groups: [
      {
        title: 'KINERJA & ANGGARAN',
        collapsible: true,
        defaultCollapsed: true,
        items: [
          sideLinkItem('sicakep_app', 'SiCAKeP • Ringkasan', 'dashboard'),
          sideLinkItem('sicakep_app', 'Kegiatan & IKU', 'activity'),
          sideLinkItem('sicakep_app', 'Pendapatan', 'revenue'),
          sideLinkItem('sicakep_app', 'Pagu & Serapan', 'budget'),
          sideLinkItem('sicakep_app', 'Usulan Belanja', 'expense')
        ]
      },
      {
        title: 'PERSETUJUAN & KOORDINASI',
        collapsible: true,
        defaultCollapsed: true,
        items: [
          sideLinkItem('sicakep_app', 'Meja Persetujuan', 'inbox'),
          sideLinkItem('sicakep_app', 'Koordinasi & Disposisi', 'coord'),
          sideLinkItem('sicakep_app', 'Persediaan', 'inventory'),
          sideLinkItem('sicakep_app', 'BMN', 'assets'),
          sideLinkItem('sicakep_app', 'Kendali PKS (SiCAKeP)', 'pks')
        ]
      },
      {
        title: 'UNIT USAHA & PKS',
        collapsible: true,
        defaultCollapsed: true,
        items: [
          sideItem('pks'),
          sideItem('tagihan'),
          sideItem('tugas'),
          sideItem('laundry'),
          sideItem('rumah_reservasi'),
          sideItem('rumah_transaksi'),
          sideItem('rumah_stok'),
          sideItem('kantin'),
          sideItem('persewaan'),
          sideItem('pesanan_merch'),
          sideItem('kinerja_divisi')
        ]
      },
      {
        title: 'LAPORAN & PUBLIKASI',
        collapsible: true,
        defaultCollapsed: true,
        items: [
          sideLinkItem('sicakep_app', 'Laporan Rektor A4', 'rectorReport'),
          sideLinkItem('audit', 'Laporan & Audit'),
          sideLinkItem('berita', 'Info & Publikasi Berita'),
          sideLinkItem('kontak', 'Pesan Kontak Masuk')
        ]
      },
      {
        title: 'SISTEM',
        collapsible: true,
        defaultCollapsed: true,
        items: [
          sideLinkItem('users', 'Hak Akses Pengguna'),
          sideLinkItem('migrasi', 'Impor & Migrasi Data'),
          sideLinkItem('sicakep_app', 'Pengaturan & Panduan', 'settings')
        ]
      }
    ]
  };
}

function internal(startPage = null, action = null) {
  $('publicSite').hidden = true;
  $('internalApp').hidden = false;
  document.querySelector('footer').hidden = true;
  updateAccessBtn();

  const roleName = ROLES.find(x => x[0] === user.role)?.[1] || user.role;
  const divName = DIVS.find(x => x[0] === user.division)?.[1] || user.division;
  const unitTag = user.identity || divName;

  $('identity').innerHTML = `
    <div style="display:flex; align-items:center; gap:10px;">
      ${user.role === 'kepala' ? `
        <img src="/static/kepala-p2b.jpg" alt="Foto Kepala P2B" style="width:36px; height:36px; border-radius:50%; object-fit:cover; border:2px solid var(--gold); flex-shrink:0;">
      ` : `
        <div style="width:36px; height:36px; border-radius:50%; background:var(--green); color:#fff; display:grid; place-items:center; font-weight:800; font-size:14px; border:2px solid var(--gold); flex-shrink:0;">
          ${esc(user.name.charAt(0).toUpperCase())}
        </div>
      `}
      <div style="min-width:0;">
        <b style="color:#ffffff; font-size:13px; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(user.name)}</b>
        <span style="font-size:11px; color:#d5efe7; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(roleName)}${unitTag ? ' • ' + esc(unitTag) : ''}</span>
      </div>
    </div>
  `;

  const menuCfg = buildSidebarGroups(user);
  const allItems = [menuCfg.primary, ...menuCfg.groups.flatMap(g => g.items)];
  const allowedIds = new Set(allItems.map(i => i.id));

  const renderBtn = (it, extraCls = '') => `
    <button class="sidelink ${extraCls}" data-internal-page="${it.id}" ${it.action ? `data-internal-action="${esc(it.action)}"` : ''} title="${esc(it.label)}">
      <span class="sidelink-label">${esc(it.label)}</span>
      ${it.tag ? `<span class="sidelink-tag">${esc(it.tag)}</span>` : ''}
    </button>
  `;

  const primaryHtml = renderBtn(menuCfg.primary, 'sidelink-primary');
  const groupsHtml = menuCfg.groups.map(g => {
    const bodyHtml = g.items.map(it => renderBtn(it)).join('');
    return `
      <div class="side-group ${g.defaultCollapsed ? 'collapsed' : ''}">
        <button type="button" class="side-group-toggle" aria-expanded="${!g.defaultCollapsed}">
          <span>${esc(g.title)}</span>
          <span class="side-caret">›</span>
        </button>
        <div class="side-group-items">${bodyHtml}</div>
      </div>
    `;
  }).join('');

  $('sideLinks').innerHTML = primaryHtml + groupsHtml;

  document.querySelectorAll('.side-group-toggle').forEach(btn => {
    btn.onclick = () => {
      const grp = btn.closest('.side-group');
      if (!grp) return;
      const isCol = grp.classList.toggle('collapsed');
      btn.setAttribute('aria-expanded', String(!isCol));
    };
  });

  document.querySelectorAll('[data-internal-page]').forEach(b => {
    b.onclick = () => navigate(b.dataset.internalPage, false, b.dataset.internalAction || null);
  });

  const target = startPage && (allowedIds.has(startPage) || ((startPage === 'catering_app' || startPage === 'ticketing_app') && allowedIds.has('service_control')))
    ? startPage
    : defaultInternalPageFor(user);
  const initAct = action || (target === menuCfg.primary.id ? (menuCfg.primary.action || null) : null);
  navigate(target, false, initAct);

  if (poll) clearInterval(poll);
  poll = setInterval(() => {
    if (user && user.is_staff && internalPage === 'dashboard') {
      navigate('dashboard', true);
    }
  }, 15000);
}

if ($('toggleSidebarBtn')) {
  $('toggleSidebarBtn').onclick = () => {
    document.querySelector('.appLayout')?.classList.toggle('sidebar-collapsed');
  };
}

if ($('reloadBtn')) {
  $('reloadBtn').onclick = () => {
    if (['sicakep_app', 'service_control', 'catering_app', 'ticketing_app'].includes(internalPage)) {
      const fr = document.getElementById('serviceFrame');
      fr?.contentWindow?.postMessage({ type: 'p2b-refresh' }, '*');
      toast('Menyegarkan data modul...');
      return;
    }
    navigate(internalPage, true);
  };
}

// Listen for messages from embedded Catering / Ticketing frames
window.addEventListener('message', ev => {
  if (!ev.data || typeof ev.data !== 'object') return;
  if (ev.data.type === 'p2b-service-updated') {
    fetchPublicData();
    if ($('syncState')) {
      $('syncState').innerHTML = `<span class="sync-pulse"></span><span class="sync-text">● Tersinkron ` + new Date().toLocaleTimeString('id-ID') + `</span>`;
    }
  } else if (ev.data.type === 'p2b-require-auth') {
    signout();
    openAuthModal('login');
  }
});

async function navigate(p, quiet = false, action = null) {
  internalPage = p;
  search = '';
  const hasDirectSideBtn = document.querySelector(`[data-internal-page="${p}"]`);
  const activeSideId = !hasDirectSideBtn && (p === 'catering_app' || p === 'ticketing_app')
    ? 'service_control'
    : p;
  document.querySelectorAll('[data-internal-page]').forEach(b => {
    let isAct = b.dataset.internalPage === activeSideId;
    if (isAct && b.dataset.internalAction) {
      const targetAct = action || (p === 'sicakep_app' ? 'dashboard' : '');
      isAct = b.dataset.internalAction === targetAct;
    }
    b.classList.toggle('active', isAct);
    if (isAct) {
      const grp = b.closest('.side-group');
      if (grp && grp.classList.contains('collapsed')) {
        grp.classList.remove('collapsed');
        grp.querySelector('.side-group-toggle')?.setAttribute('aria-expanded', 'true');
      }
    }
  });

  const body = $('workBody');
  const workspaceEl = document.querySelector('.workspace');
  const fullBtn = $('fullModuleBtn');
  const isEmbeddedService = p === 'sicakep_app' || p === 'service_control' || p === 'catering_app' || p === 'ticketing_app';
  if (body) body.classList.toggle('embedded-mode', isEmbeddedService);
  if (workspaceEl) workspaceEl.classList.toggle('embedded-active', isEmbeddedService);
  if (fullBtn) {
    if (isEmbeddedService) {
      let fullHref = '/sicantik';
      if (p === 'sicakep_app') fullHref = '/sicakep' + (action ? '?page=' + encodeURIComponent(action) : '');
      else if (p === 'catering_app') fullHref = user?.role === 'mitra_catering' ? '/catering' : '/sicantik?module=catering';
      else if (p === 'ticketing_app') fullHref = user?.role === 'mitra_travel' ? '/ticketing' : '/sicantik?module=ticketing';
      fullBtn.href = fullHref;
      fullBtn.hidden = false;
    } else {
      fullBtn.hidden = true;
    }
  }

  if ($('workTitle')) $('workTitle').textContent = internalNames[p] || p;
  if ($('workHint')) {
    $('workHint').textContent = p === 'sicakep_app'
      ? 'SiCAKeP v1.5 • Aplikasi Control Anggaran, Kegiatan & Pendapatan • Maliki Islamic University'
      : isEmbeddedService
      ? 'SiCanTik V2.1 • Integrated Service Control • UIN Maulana Malik Ibrahim Malang'
      : 'Pusat Pengembangan Bisnis • UIN Maulana Malik Ibrahim Malang';
  }

  if (isEmbeddedService) {
    let srcBase = '/integrated-service?embedded=1&v=20261217o';
    if (p === 'sicakep_app') {
      srcBase = '/sicakep?embedded=1&v=20261217o';
    } else if (p === 'catering_app') {
      srcBase = user?.role === 'mitra_catering'
        ? '/catering?embedded=1&v=20261217o'
        : '/integrated-service?embedded=1&module=catering&v=20261217o';
    } else if (p === 'ticketing_app') {
      srcBase = user?.role === 'mitra_travel'
        ? '/ticketing?embedded=1&v=20261217o'
        : '/integrated-service?embedded=1&module=ticketing&v=20261217o';
    }
    const src = action
      ? srcBase + (p === 'sicakep_app' ? '&page=' : '&action=') + encodeURIComponent(action)
      : srcBase;
    const existingFr = $('serviceFrame');
    if (p === 'sicakep_app' && existingFr && existingFr.getAttribute('src')?.startsWith('/sicakep')) {
      existingFr.contentWindow?.postMessage({ type: 'p2b-sicakep-nav', page: action || 'dashboard' }, '*');
      return;
    }
    body.innerHTML = `
      <div class="service-frame-wrap">
        <iframe id="serviceFrame" class="service-frame" src="${src}" title="${esc(internalNames[p])}"></iframe>
      </div>
    `;
    const fr = $('serviceFrame');
    fr.onload = () => {
      if (token) fr.contentWindow?.postMessage({ type: 'p2b-token-sync', token }, '*');
    };
    if ($('syncState')) {
      $('syncState').innerHTML = `<span class="sync-pulse"></span><span class="sync-text">● Modul Aktif</span>`;
    }
    return;
  }

  if ($('syncState')) {
    $('syncState').innerHTML = `<span class="sync-pulse"></span><span class="sync-text">● Memuat...</span>`;
  }

  try {
    if (p === 'dashboard') {
      dash = await api('/dashboard');
      renderDashboard();
    } else if (p === 'users') {
      rows = await api('/users');
      renderUsers();
    } else if (p === 'audit') {
      rows = await api('/audit');
      renderAudit();
    } else if (p === 'migrasi') {
      renderMigration();
    } else {
      rows = await api('/records/' + p);
      renderRecords();
    }
    if ($('syncState')) {
      $('syncState').innerHTML = `<span class="sync-pulse"></span><span class="sync-text">● Tersinkron ` + new Date().toLocaleTimeString('id-ID') + `</span>`;
    }
  } catch (e) {
    if ($('syncState')) {
      $('syncState').innerHTML = `<span style="color:var(--red);font-weight:700;">● Kesalahan</span>`;
    }
    if (body) {
      body.innerHTML = `<div class="alert late">${esc(e.message)}</div>`;
    }
    if (!quiet) toast(e.message);
  }
}

function stat(label, value, note = '') {
  return `<div class="stat"><small>${label}</small><div class="value">${value}</div><small>${note}</small></div>`;
}

function renderDashboard() {
  let d = dash || {};
  const c = d.counts || {};
  const cat = d.catering || {};
  const trv = d.ticketing || {};
  const comb = d.combined || {};
  const sic = d.sicakep || {};

  const isEmptyAll =
    Object.values(c).reduce((a, b) => a + b, 0) === 0 &&
    (cat.orders_total || 0) === 0 &&
    (trv.orders_total || 0) === 0 &&
    !sic.has_data;

  let alerts = [
    ...(d.contracts_due || []).map(x => ({ t: 'PKS: ' + (x.title || '') + ' — ' + (x.partner || ''), when: x.end, jump: 'pks' })),
    ...(d.bills_due || []).map(x => ({ t: 'Tagihan PKS ' + (x.number || '') + ' • ' + rup(x.amount), when: x.due, jump: 'tagihan' })),
    ...(cat.alerts || []).map(x => ({ t: '🍽️ ' + x.title + ' • ' + rup(x.amount), when: x.when, jump: 'catering_app' })),
    ...(trv.alerts || []).map(x => ({ t: '✈️ ' + x.title + ' • ' + rup(x.amount), when: x.when, jump: 'ticketing_app' })),
    ...(sic.alerts || []).map(x => ({ t: '📊 SiCAKeP: ' + x.title + (x.amount ? ' • ' + rup(x.amount) : ''), when: x.when || dt(), jump: 'sicakep_app', action: x.page || 'dashboard' }))
  ].sort((a, b) => String(a.when || '').localeCompare(String(b.when || '')));

  const sicRevPct = Math.max(0, Math.min(100, Number(sic.revenue_pct || 0)));
  const sicAbsPct = Math.max(0, Math.min(100, Number(sic.absorption_pct || 0)));

  $('workBody').innerHTML = `
    ${isEmptyAll && user.role === 'kepala' ? `
      <div class="demo-seed-strip">
        <div>
          <strong style="color:#78350f; display:block; font-size:14.5px;">Data Awal Belum Tersedia</strong>
          <small style="color:#92400e;">Anda dapat memuat data awal PKS, unit usaha, SiCAKeP, daftar mitra katering, dan mitra travel sebagai referensi pengisian awal.</small>
        </div>
        <button class="btn" id="seedAllBtn">Muat Data Awal</button>
      </div>
    ` : ''}

    <div class="superapp-banner">
      <div>
        <h3>Ringkasan Operasional P2B</h3>
      </div>
      <div class="superapp-quick-actions">
        <button class="btn-gold" data-jump="sicakep_app">SiCAKeP v1.5</button>
        <button class="btn-gold" data-jump="service_control">SiCanTik V2.1</button>
        <button class="btn-glass" data-jump="pks">Data PKS</button>
      </div>
    </div>

    <div class="statgrid">
      ${stat('Total Penerimaan + Bagi Hasil', rup(comb.total_income_including_shares), 'Kas unit + setoran Catering & Ticketing')}
      ${stat('Omzet Catering + Ticketing', rup(comb.total_service_gross), (cat.orders_active || 0) + ' PO Catering • ' + (trv.orders_active || 0) + ' PO Travel')}
      ${stat('Hak Bagi Hasil & Komisi P2B', rup(comb.total_share_earned), 'Belum disetor: ' + rup(comb.total_share_remaining))}
      ${stat('Verifikasi Tertunda', (comb.total_pending_verifications || 0) + ' Bukti', 'Pembayaran / setoran menunggu Keuangan')}
      ${stat('PKS Terdaftar', c.pks || 0, 'Semua divisi berwenang')}
      ${stat('Piutang PKS & Layanan', rup((d.receivables || 0) + (comb.total_service_receivables || 0)), 'Overdue PKS: ' + rup(d.overdue))}
      ${stat('Rumah Singgah Hari Ini', (d.rooms_occupied || 0) + ' Terisi / ' + (d.rooms_booked || 0) + ' Dipesan', 'Kamar & Hall aktif')}
      ${stat('Surplus Kas Unit Internal', rup((d.income || 0) - (d.expense || 0)), 'Laundry, Rumah Singgah & Kantin')}
    </div>

    <!-- Ringkasan Live SiCAKeP v1.5 -->
    <div class="sicakep-summary-card">
      <div class="service-summary-head">
        <div>
          <span class="pill">SiCAKeP v1.5 • TA ${esc(sic.year || new Date().getFullYear())}</span>
          ${sic.demo ? '<span class="badge-soft">Mode Contoh</span>' : ''}
          <h3 style="margin-top:6px;">Kendali Anggaran, Kegiatan &amp; Pendapatan (SiCAKeP)</h3>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="ghost" data-jump="sicakep_app" data-jump-action="inbox">Meja Persetujuan (${sic.inbox_pending || 0})</button>
          <button class="ghost" data-jump="sicakep_app" data-jump-action="rectorReport">Laporan Rektor</button>
          <button class="btn sm" data-jump="sicakep_app">Buka SiCAKeP &rarr;</button>
        </div>
      </div>
      <div class="sicakep-kpi-grid">
        <div>
          <small>Pendapatan Terverifikasi</small>
          <strong>${rup(sic.revenue)}</strong>
          <small>${sicRevPct.toFixed(1)}% dari target ${rup(sic.target)}</small>
          <div class="mini-track"><i style="width:${sicRevPct}%;"></i></div>
        </div>
        <div>
          <small>Realisasi &amp; Serapan Pagu</small>
          <strong>${rup(sic.expense_paid)}</strong>
          <small>${sicAbsPct.toFixed(1)}% dari pagu ${rup(sic.budget_revision)}</small>
          <div class="mini-track"><i style="width:${sicAbsPct}%;"></i></div>
        </div>
        <div>
          <small>Kegiatan &amp; IKU</small>
          <strong>${sic.activities_done || 0} / ${sic.activities_total || 0} Selesai</strong>
          <small>Progres rata-rata ${Number(sic.activities_avg_progress || 0).toFixed(1)}%</small>
        </div>
        <div>
          <small>Meja Persetujuan &amp; Disposisi</small>
          <strong>${sic.inbox_pending || 0} Antrian / ${sic.tasks_open || 0} Tugas</strong>
          <small>Usulan dalam proses: ${rup(sic.expense_pending)}</small>
        </div>
        <div>
          <small>Persediaan &amp; BMN</small>
          <strong>${sic.inventory_count || 0} Item / ${sic.bmn_active || 0} BMN</strong>
          <small>Stok menipis: ${sic.inventory_low || 0} • Rusak: ${sic.bmn_damaged || 0}</small>
        </div>
        <div>
          <small>Kendali PKS SiCAKeP</small>
          <strong>${sic.pks_active || 0} PKS Aktif</strong>
          <small>&le;90 hr: ${sic.pks_near_90 || 0} • Lewat tempo: ${rup(sic.pks_overdue)}</small>
        </div>
      </div>
    </div>

    <!-- Ringkasan Live Catering & Ticketing -->
    <div class="service-summary-grid">
      <div class="service-summary-card catering">
        <div class="service-summary-head">
          <div>
            <span class="pill">Bagi Hasil 10%</span>
            ${(cat.pending_corrections || 0) > 0 ? `<span class="badge-soft">${cat.pending_corrections} koreksi menunggu</span>` : ''}
            <h3 style="margin-top:6px;">Layanan Catering P2B</h3>
          </div>
          <button class="btn sm" data-jump="catering_app">Kelola &rarr;</button>
        </div>
        <div class="service-kpi-mini">
          <div><small>Nilai Pesanan Aktif</small><strong>${rup(cat.gross)}</strong></div>
          <div><small>Hak Bagi Hasil 10%</small><strong>${rup(cat.share_earned)}</strong></div>
          <div><small>Belum Disetor Mitra</small><strong style="color:var(--red);">${rup(cat.share_remaining)}</strong></div>
          <div><small>Mitra PKS Aktif</small><strong>${cat.partners_active || 0} Mitra (${cat.orders_active || 0} PO)</strong></div>
        </div>
      </div>

      <div class="service-summary-card ticketing">
        <div class="service-summary-head">
          <div>
            <span class="pill">Komisi 5%</span>
            ${(trv.pending_corrections || 0) > 0 ? `<span class="badge-soft">${trv.pending_corrections} koreksi menunggu</span>` : ''}
            <h3 style="margin-top:6px;">Ticketing &amp; Travel P2B</h3>
          </div>
          <button class="btn sm" data-jump="ticketing_app">Kelola &rarr;</button>
        </div>
        <div class="service-kpi-mini">
          <div><small>Nilai Pesanan Aktif</small><strong>${rup(trv.gross)}</strong></div>
          <div><small>Hak Komisi P2B 5%</small><strong>${rup(trv.share_earned)}</strong></div>
          <div><small>Belum Disetor Mitra</small><strong style="color:var(--red);">${rup(trv.share_remaining)}</strong></div>
          <div><small>Mitra Travel Aktif</small><strong>${trv.partners_active || 0} Mitra (${trv.orders_active || 0} PO)</strong></div>
        </div>
      </div>
    </div>

    <div class="workgrid">
      <div class="workpanel">
        <h3>Pengingat Jatuh Tempo Gabungan (30 Hari / Terlambat)</h3>
        ${alerts.length ? alerts.slice(0, 12).map(a => `
          <div class="alert ${a.when < dt() ? 'late' : ''}" style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
            <div>
              <strong>${esc(a.t)}</strong><br>
              <span style="font-size:12px;color:var(--muted);">Jatuh Tempo: <b>${esc(a.when)}</b></span>
            </div>
            <button class="ghost" data-jump="${a.jump}" ${a.action ? `data-jump-action="${esc(a.action)}"` : ''} style="flex-shrink:0;">Buka</button>
          </div>
        `).join('') : '<p class="subtle">Tidak ada pengingat tagihan, kontrak, atau setoran mendesak saat ini.</p>'}
      </div>

      <div class="workpanel">
        <h3>Kinerja Maliki Laundry per Cabang</h3>
        ${Object.entries(d.laundry_by_site || {}).map(([k, x]) => `
          <div class="minirow">
            <span><strong>${esc(LOCS.find(z => z[0] === k)?.[1] || k)}</strong></span>
            <span>Surplus: <b style="color:var(--green);">${rup(x.income - x.expense)}</b></span>
          </div>
        `).join('') || '<p class="subtle">Belum ada transaksi laundry tercatat.</p>'}
        <p class="help">Nilai = pendapatan dikurangi pengeluaran operasional.</p>
        <hr style="border:0; border-top:1px solid var(--line); margin:16px 0;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span><strong>Pesan Kontak Publik Masuk</strong></span>
          <button class="ghost" data-jump="kontak">${d.contacts_count || 0} Pesan &rarr;</button>
        </div>
      </div>
    </div>

    <div class="workpanel">
      <h3>Rekap Data &amp; Keuangan per Divisi (Termasuk Catering &amp; Ticketing)</h3>
      <div class="tablewrap">
        <table class="table">
          <thead>
            <tr>
              <th>Divisi Layanan</th>
              <th>Entri / PO</th>
              <th>Pendapatan / Setoran</th>
              <th>Pengeluaran</th>
              <th>Piutang / Sisa Setoran</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(d.division_summary || {}).map(([k, v]) => `
              <tr>
                <td><strong>${esc(DIVS.find(z => z[0] === k)?.[1] || k)}</strong></td>
                <td>${v.records}</td>
                <td>${rup(v.income)}</td>
                <td>${rup(v.expense)}</td>
                <td>${rup(v.receivables)}</td>
              </tr>
            `).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:20px;">Belum ada data operasional.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.querySelectorAll('[data-jump]').forEach(b => {
    b.onclick = () => navigate(b.dataset.jump, false, b.dataset.jumpAction || null);
  });

  const seedBtn = $('seedAllBtn');
  if (seedBtn) {
    seedBtn.onclick = async () => {
      seedBtn.disabled = true;
      seedBtn.textContent = 'Memuat data contoh...';
      try {
        await api('/demo/seed-all', 'POST');
        toast('Data awal berhasil dimuat.');
        await fetchPublicData();
        navigate('dashboard');
      } catch (err) {
        toast('Gagal memuat data awal: ' + err.message);
        seedBtn.disabled = false;
        seedBtn.textContent = 'Muat Data Awal';
      }
    };
  }
}

/* ==========================================================================
   CRUD MODUL CONTROL CENTER (PKS, TAGIHAN, LAUNDRY, RUMAH SINGGAH, DLL)
   ========================================================================== */
function formatValue(k, v) {
  if (v == null || v === '') return '—';
  if (moneyFields.has(k)) return rup(v);
  if (k === 'payments') return Array.isArray(v) ? rup(v.reduce((a, x) => a + Number(x.amount || 0), 0)) : '—';
  if (typeof v === 'object') return esc(JSON.stringify(v).slice(0, 150));
  return esc(String(v).slice(0, 140));
}

function renderRecords() {
  if (!S[internalPage]) return;
  $('workBody').innerHTML = `
    <div class="workpanel">
      <div class="sectionButtons">
        <button class="btn" id="addRow">+ Tambah Data</button>
        <button class="ghost" id="csvBtn">Ekspor CSV</button>
        <button class="ghost" id="reloadRows">Muat Ulang</button>
      </div>
      <div class="tabletools">
        <input id="rowSearch" class="input" placeholder="Cari data pada modul ini..." value="${esc(search)}">
      </div>
      <div class="tablewrap" id="tableRows"></div>
    </div>

    ${internalPage === 'rumah_reservasi' ? `
      <div class="workpanel">
        <h3>Kalender Okupansi Bulanan Rumah Singgah</h3>
        <label style="max-width:240px; margin-bottom:12px;">Pilih Bulan:
          <input type="month" id="calMonth">
        </label>
        <div style="display:flex; gap:16px; margin-bottom:12px; font-size:12px;">
          <span><span style="display:inline-block;width:12px;height:12px;background:#bbf7d0;border-radius:2px;vertical-align:middle;margin-right:4px;"></span> Tersedia</span>
          <span><span style="display:inline-block;width:12px;height:12px;background:#fef08a;border-radius:2px;vertical-align:middle;margin-right:4px;"></span> Dipesan</span>
          <span><span style="display:inline-block;width:12px;height:12px;background:#fecaca;border-radius:2px;vertical-align:middle;margin-right:4px;"></span> Terisi</span>
        </div>
        <div class="calendar" id="calBody"></div>
      </div>
    ` : ''}
  `;

  $('addRow').onclick = () => openEditor();
  $('csvBtn').onclick = exportCsv;
  $('reloadRows').onclick = () => navigate(internalPage);
  $('rowSearch').oninput = e => { search = e.target.value; drawTable(); };
  drawTable();

  if (internalPage === 'rumah_reservasi') {
    $('calMonth').value = dt().slice(0, 7);
    $('calMonth').onchange = drawCalendar;
    drawCalendar();
  }
}

function drawTable() {
  let list = rows.filter(r => JSON.stringify(r.data).toLocaleLowerCase('id').includes(search.toLocaleLowerCase('id')));
  let schema = S[internalPage], cols = schema.slice(0, 7);

  $('tableRows').innerHTML = `
    <table class="table">
      <thead>
        <tr>
          ${cols.map(x => `<th>${esc(x[1])}</th>`).join('')}
          <th style="text-align:right;">Aksi</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(r => `
          <tr>
            ${cols.map(([key]) => `<td>${formatValue(key, r.data[key])}</td>`).join('')}
            <td style="text-align:right; white-space:nowrap;">
              <button class="ghost" data-edit="${r.id}">Edit</button>
              <button class="ghost" style="color:var(--red);" data-delete="${r.id}">Hapus</button>
            </td>
          </tr>
        `).join('') || `<tr><td colspan="${cols.length + 1}" style="text-align:center; padding:28px; color:var(--muted);">Belum ada data pada modul ini.</td></tr>`}
      </tbody>
    </table>
  `;

  document.querySelectorAll('[data-edit]').forEach(b => {
    b.onclick = () => openEditor(rows.find(r => r.id === b.dataset.edit));
  });
  document.querySelectorAll('[data-delete]').forEach(b => {
    b.onclick = () => removeRow(b.dataset.delete);
  });
}

function fieldHtml(f, v) {
  let [key, label, type = 'text', options] = f;
  if (type === 'json') return `<label class="full"><span class="input-label-text">${esc(label)}</span><textarea data-key="${key}" data-kind="json" placeholder="[]">${esc(JSON.stringify(v || []))}</textarea></label>`;
  if (type === 'textarea') return `<label class="full"><span class="input-label-text">${esc(label)}</span><textarea data-key="${key}">${esc(v || '')}</textarea></label>`;
  if (type === 'checkbox') return `<label style="display:flex; align-items:center; gap:8px;"><input type="checkbox" data-key="${key}" ${v ? 'checked' : ''} style="width:auto; margin:0;"> <span>${esc(label)}</span></label>`;
  if (type === 'select') return `<label><span class="input-label-text">${esc(label)}</span><select data-key="${key}">${(options || []).map(([a, b]) => `<option value="${esc(a)}" ${String(v) === String(a) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  return `<label><span class="input-label-text">${esc(label)}</span><input data-key="${key}" type="${type}" value="${esc(v ?? (type === 'date' ? dt() : ''))}" ${type === 'number' ? 'min="0" step="1"' : ''}></label>`;
}

function openEditor(r) {
  editing = r || null;
  formModule = internalPage;
  formData = r ? structuredClone(r.data) : {};

  if (['kinerja_divisi', 'pks', 'tagihan', 'tugas'].includes(internalPage) && !formData.division) {
    formData.division = user.division === 'p2b' ? 'komersial' : user.division;
  }
  if (internalPage === 'tagihan' && !formData.payments) formData.payments = [];

  $('editTitle').textContent = (r ? 'Ubah Data — ' : 'Tambah Data — ') + (internalNames[internalPage] || internalPage);
  $('editFields').innerHTML = S[internalPage].map(f => fieldHtml(f, formData[f[0]])).join('');
  $('editError').textContent = '';
  $('editOverlay').hidden = false;
}

if ($('closeEdit')) $('closeEdit').onclick = () => ($('editOverlay').hidden = true);
if ($('cancelEdit')) $('cancelEdit').onclick = () => ($('editOverlay').hidden = true);

if ($('editForm')) {
  $('editForm').onsubmit = async e => {
    e.preventDefault();
    let data = { ...formData };
    try {
      for (let field of $('editFields').querySelectorAll('[data-key]')) {
        let k = field.dataset.key;
        let t = S[formModule].find(x => x[0] === k)?.[2] || 'text';
        if (t === 'checkbox') data[k] = field.checked;
        else if (t === 'json') data[k] = JSON.parse(field.value || '[]');
        else if (t === 'number') data[k] = Number(field.value || 0);
        else data[k] = field.value.trim();
      }
      if (editing) {
        await api('/records/' + formModule + '/' + editing.id, 'PUT', { data });
      } else {
        await api('/records/' + formModule, 'POST', { data });
      }
      $('editOverlay').hidden = true;
      toast('Data tersimpan di server P2B.');
      if (formModule === 'berita') fetchPublicData();
      navigate(formModule);
    } catch (err) {
      $('editError').textContent = err.message;
    }
  };
}

async function removeRow(id) {
  if (!confirm('Hapus permanen data ini? Tindakan dicatat pada jejak audit.')) return;
  try {
    await api('/records/' + internalPage + '/' + id, 'DELETE');
    toast('Data dihapus.');
    navigate(internalPage);
  } catch (err) {
    toast(err.message);
  }
}

function exportCsv() {
  let cols = S[internalPage].map(x => x[0]);
  let text = [
    cols.join(','),
    ...rows.map(r => cols.map(k => '"' + String(typeof r.data[k] === 'object' ? JSON.stringify(r.data[k]) : r.data[k] ?? '').replaceAll('"', '""') + '"').join(','))
  ].join('\r\n');
  download(`${internalPage}_${dt()}.csv`, '\ufeff' + text, 'text/csv;charset=utf-8');
}

function download(name, s, type) {
  let a = document.createElement('a'), blob = new Blob([s], { type });
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 400);
}

function drawCalendar() {
  let m = $('calMonth').value, year = +m.slice(0, 4), month = +m.slice(5, 7), days = new Date(year, month, 0).getDate();
  let table = '<table><thead><tr><th>Kamar / Hall</th>' + Array.from({ length: days }, (_, i) => '<th>' + (i + 1) + '</th>').join('') + '</tr></thead><tbody>';
  for (let [id, label] of ASSETS) {
    table += '<tr><th>' + esc(label) + '</th>';
    for (let i = 1; i <= days; i++) {
      let day = m + '-' + String(i).padStart(2, '0');
      let rs = rows.filter(r => r.data.assetId === id && r.data.start <= day && day < r.data.end && r.data.status !== 'Dibatalkan');
      let cls = rs.some(r => r.data.status === 'Check-in') ? 'occupied' : rs.some(r => r.data.status === 'Dipesan') ? 'booked' : 'free';
      table += `<td class="${cls}" title="${esc(label)} • ${day} • ${cls}">${cls === 'free' ? '·' : cls === 'booked' ? '●' : '■'}</td>`;
    }
    table += '</tr>';
  }
  table += '</tbody></table>';
  $('calBody').innerHTML = table;
}

/* ==========================================================================
   MANAJEMEN PENGGUNA TERPADU (STAF + PEMESAN + MITRA CATERING & TRAVEL)
   ========================================================================== */
function renderUsers() {
  $('workBody').innerHTML = `
    <div class="workpanel">
      <h3>Manajemen Pengguna &amp; Hak Akses Terpadu</h3>
      <p class="help">Kepala P2B dapat membuat akun staf P2B, Pemesan, Mitra Catering, dan Mitra Travel dalam 1 sistem. Untuk <b>Pemesan</b> isi Identitas dengan unit (<code>Rektorat</code>, <code>Fakultas</code>, <code>Pascasarjana</code>, <code>Unit</code>, <code>Umum</code>); untuk <b>Mitra</b> isi dengan ID Mitra (misal <code>M1</code>, <code>M2</code>).</p>
      <form id="userForm" class="formgrid">
        <label class="field"><span class="input-label-text">Username</span><input name="username" required minlength="3" placeholder="contoh: mitra.berkah"></label>
        <label class="field"><span class="input-label-text">Nama Lengkap</span><input name="name" required placeholder="Nama staf / PIC mitra"></label>
        <label class="field"><span class="input-label-text">Email (Opsional)</span><input name="email" type="email" placeholder="nama@uin-malang.ac.id"></label>
        <label class="field"><span class="input-label-text">Password (Min. 8 karakter)</span><input name="password" type="password" required minlength="8"></label>
        <label class="field"><span class="input-label-text">Peran Sistem</span><select name="role">${ROLES.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="field"><span class="input-label-text">Divisi</span><select name="division">${DIVS.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="field"><span class="input-label-text">Identitas (Unit Pemesan / ID Mitra)</span><input name="identity" placeholder="Kosongkan untuk staf • misal: Fakultas atau M1"></label>
        <div style="display:flex; align-items:flex-end;">
          <button class="btn" style="width:100%;">+ Tambah Akun</button>
        </div>
      </form>
    </div>

    <div class="workpanel">
      <h3>Daftar Pengguna Sistem Terdaftar</h3>
      <div class="tablewrap">
        <table class="table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Nama</th>
              <th>Peran</th>
              <th>Divisi / Identitas</th>
              <th>Status</th>
              <th style="text-align:right;">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(u => `
              <tr>
                <td><strong>${esc(u.username)}</strong>${u.email ? `<br><small style="color:var(--muted);">${esc(u.email)}</small>` : ''}</td>
                <td>${esc(u.name)}</td>
                <td>${esc(ROLES.find(x => x[0] === u.role)?.[1] || u.role)}</td>
                <td>${esc(DIVS.find(x => x[0] === u.division)?.[1] || u.division)}${u.identity ? `<br><span class="pill" style="font-size:11px;margin-top:3px;">ID: ${esc(u.identity)}</span>` : ''}</td>
                <td><span class="pill ${u.active ? '' : 'bad'}">${u.active ? 'Aktif' : 'Nonaktif'}</span></td>
                <td style="text-align:right; white-space:nowrap;">
                  <button class="ghost" data-edit-role="${u.id}">Ubah Peran</button>
                  <button class="ghost" data-pw="${u.id}">Reset Sandi</button>
                  <button class="ghost" data-active="${u.id}">${u.active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  $('userForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/users', 'POST', Object.fromEntries(new FormData(e.target)));
      toast('Akun berhasil dibuat.');
      navigate('users');
    } catch (err) {
      toast(err.message);
    }
  };

  document.querySelectorAll('[data-edit-role]').forEach(b => {
    b.onclick = async () => {
      let u = rows.find(x => x.id === b.dataset.editRole);
      if (!u) return;
      let newRole = prompt('Masukkan kode peran baru (' + ROLES.map(r => r[0]).join(', ') + '):', u.role);
      if (!newRole) return;
      let newIdent = prompt('Identitas (Unit Pemesan seperti Fakultas/Rektorat, ID Mitra seperti M1, atau kosong untuk Staf):', u.identity || '');
      try {
        await api('/users/' + u.id, 'PATCH', { role: newRole.trim(), identity: (newIdent ?? '').trim() });
        toast('Peran & identitas berhasil diperbarui.');
        navigate('users');
      } catch (err) {
        toast(err.message);
      }
    };
  });

  document.querySelectorAll('[data-pw]').forEach(b => {
    b.onclick = async () => {
      let pwd = prompt('Password baru (minimal 8 karakter):');
      if (!pwd) return;
      try {
        await api('/users/' + b.dataset.pw, 'PATCH', { password: pwd });
        toast('Password berhasil diperbarui.');
      } catch (err) {
        toast(err.message);
      }
    };
  });

  document.querySelectorAll('[data-active]').forEach(b => {
    b.onclick = async () => {
      let u = rows.find(x => x.id === b.dataset.active);
      if (!confirm((u.active ? 'Nonaktifkan akun ' : 'Aktifkan kembali akun ') + u.username + '?')) return;
      try {
        await api('/users/' + u.id, 'PATCH', { active: !u.active });
        navigate('users');
      } catch (err) {
        toast(err.message);
      }
    };
  });
}

function renderAudit() {
  $('workBody').innerHTML = `
    <div class="workpanel">
      <h3>Jejak Audit Aktivitas Gabungan (Control Center + SiCAKeP + SiCanTik)</h3>
      <p class="help">Pencatatan riwayat perubahan append-only untuk transparansi dan kepatuhan akuntabilitas BLU.</p>
      <div class="tablewrap">
        <table class="table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Modul</th>
              <th>Aksi</th>
              <th>Referensi</th>
              <th>Pelaku</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(x => `
              <tr>
                <td style="white-space:nowrap;">${esc(x.at ? x.at.slice(0, 19).replace('T', ' ') : '')}</td>
                <td><strong>${esc(internalNames[x.module] || (x.module === 'sicakep' ? '📊 SiCAKeP' : x.module === 'catering' ? '🍽️ Catering' : x.module === 'ticketing' ? '✈️ Ticketing' : x.module))}</strong></td>
                <td><span class="pill">${esc(x.action)}</span></td>
                <td><code>${esc(x.record_id)}</code></td>
                <td>${esc(x.actor)}</td>
                <td>${esc(x.detail || '—')}</td>
              </tr>
            `).join('') || '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--muted);">Belum ada catatan audit.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* ==========================================================================
   MIGRASI & IMPOR DATA (PKS, LAUNDRY, RUMAH SINGGAH, CATERING, TICKETING)
   ========================================================================== */
const legacyKeys = [
  ['pks', 'p2b-kendali-pks-v1'],
  ['laundry', 'maliki-laundry-transactions-v1'],
  ['rumah', 'p2b_rumah_singgah_v2'],
  ['sicakep', 'p2b_control_center_v1']
];

function legacyMapping(source, blob) {
  let entries = [];
  const add = (m, rs) => {
    for (let d of rs || []) {
      if (!d || typeof d !== 'object') continue;
      const v = { ...d, _legacy_id: source + ':' + (d.id || JSON.stringify(d).slice(0, 120)) };
      delete v.id;
      if (['pks', 'tagihan', 'tugas'].includes(m) && !['komersial', 'klinik', 'uin_press', 'pendidikan', 'lph', 'halal_center', 'p2b'].includes(v.division)) {
        const x = String(v.division || '').toLowerCase();
        v.division = x.includes('klinik') ? 'klinik' : x.includes('halal') ? 'halal_center' : x.includes('lph') ? 'lph' : x.includes('press') ? 'uin_press' : x.includes('pendidik') || x.includes('tsa') ? 'pendidikan' : 'komersial';
      }
      entries.push({ module: m, data: v });
    }
  };

  if (source === 'pks') {
    add('pks', blob.contracts);
    add('tagihan', blob.bills);
    add('tugas', blob.tasks);
  } else if (source === 'laundry') {
    add('laundry', blob);
  } else if (source === 'rumah') {
    add('rumah_reservasi', blob.bookings);
    add('rumah_transaksi', (blob.transactions || []).map(x => ({ ...x, amount: Number(x.amount || 0) })));
    add('rumah_stok', (blob.items || []).map(x => ({ ...x, quantity: Number(x.quantity || x.stock || 0) })));
  }
  return entries;
}

function renderMigration() {
  $('workBody').innerHTML = `
    <div class="workpanel">
      <h3>Impor &amp; Migrasi Data</h3>
      <p class="help">Unggah berkas cadangan JSON dari pencatatan <strong>PKS</strong>, <strong>Maliki Laundry</strong>, <strong>Rumah Singgah</strong>, <strong>SiCAKeP</strong>, <strong>Catering</strong>, atau <strong>Ticketing</strong> untuk dimasukkan ke basis data P2B.</p>

      <div class="sectionButtons" style="margin-top:16px;">
        <button class="btn" id="localImport">Baca Data Browser Lama (localStorage)</button>
        <label class="ghost" style="display:inline-flex; align-items:center; cursor:pointer;">
          <span>Unggah File Backup JSON (Semua Modul)</span>
          <input type="file" id="legacyFile" accept=".json,application/json" style="display:none;">
        </label>
      </div>

      <div id="legacyResult" class="alert" style="margin-top:16px;">Belum ada migrasi yang dijalankan pada sesi ini.</div>
    </div>
  `;

  $('localImport').onclick = async () => {
    let foundAny = false;
    for (let [source, key] of legacyKeys) {
      let raw = localStorage.getItem(key);
      if (!raw) continue;
      foundAny = true;
      try {
        const parsed = JSON.parse(raw);
        if (source === 'sicakep') {
          if (confirm('Impor data SiCAKeP dari localStorage browser ini ke server P2B?')) {
            await api('/sicakep/state', 'PUT', { state: parsed });
            $('legacyResult').textContent = 'Berhasil mengimpor state SiCAKeP dari localStorage ke database terpusat P2B.';
            toast('Data SiCAKeP berhasil diimpor!');
            fetchPublicData();
          }
          continue;
        }
        await pushLegacy(source, parsed);
      } catch (e) {
        toast(e.message);
      }
    }
    if (!foundAny) toast('Tidak ada data aplikasi lama di localStorage browser ini.');
  };

  $('legacyFile').onchange = async e => {
    let f = e.target.files[0];
    if (!f) return;
    try {
      let blob = JSON.parse(await f.text());
      // Detect SiCAKeP JSON backup
      if (blob && Array.isArray(blob.budgets) && Array.isArray(blob.activities) && Array.isArray(blob.expenses)) {
        if (!confirm(`Impor cadangan SiCAKeP (${blob.activities.length} kegiatan, ${blob.budgets.length} pagu, ${blob.expenses.length} belanja) ke basis data P2B?`)) return;
        await api('/sicakep/state', 'PUT', { state: blob });
        $('legacyResult').textContent = `Berhasil mengimpor backup SiCAKeP: ${blob.activities.length} kegiatan, ${blob.budgets.length} pagu & ${blob.expenses.length} belanja masuk ke database terpusat.`;
        toast('Backup SiCAKeP berhasil diimpor!');
        fetchPublicData();
        return;
      }

      // Detect Catering / Ticketing JSON backup
      if (blob && Array.isArray(blob.orders) && Array.isArray(blob.partners) && blob.settings) {
        const isTicketing = Number(blob.settings.shareRate) === 5 || blob.orders.some(o => o.service || o.bookingRef);
        const targetMod = isTicketing ? 'ticketing' : 'catering';
        if (!confirm(`Impor cadangan ${targetMod.toUpperCase()} (${blob.partners.length} mitra, ${blob.orders.length} pesanan) ke basis data P2B?`)) return;
        await api(`/service/${targetMod}/seed`, 'POST', {
          settings: blob.settings,
          partners: blob.partners,
          orders: blob.orders,
          corrections: blob.corrections || [],
          audit: blob.audit || []
        });
        $('legacyResult').textContent = `Berhasil mengimpor backup ${targetMod.toUpperCase()}: ${blob.partners.length} mitra & ${blob.orders.length} pesanan masuk ke database terpusat.`;
        toast('Backup ' + targetMod + ' berhasil diimpor!');
        fetchPublicData();
        return;
      }

      let source = Array.isArray(blob) ? 'laundry' : blob.contracts ? 'pks' : blob.bookings ? 'rumah' : null;
      if (!source) throw Error('Format berkas JSON tidak dikenali');
      await pushLegacy(source, blob);
    } catch (err) {
      toast(err.message);
    } finally {
      e.target.value = '';
    }
  };
}

async function pushLegacy(source, blob) {
  let entries = legacyMapping(source, blob);
  if (!entries.length) {
    toast('Tidak ada data ditemukan');
    return;
  }
  if (!confirm('Impor ' + entries.length + ' entri data dari ' + source + ' ke server P2B?')) return;

  let groups = {};
  for (let e of entries) (groups[e.module] ??= []).push(e.data);
  let summary = [];
  for (let [module, rs] of Object.entries(groups)) {
    try {
      let out = await api('/import', 'POST', { module, rows: rs });
      summary.push(`${internalNames[module] || module}: ${out.imported} masuk, ${out.skipped} dilewati`);
    } catch (err) {
      summary.push(`${internalNames[module] || module}: GAGAL (${err.message})`);
    }
  }
  $('legacyResult').textContent = summary.join(' | ');
}

/* ==========================================================================
   INITIALIZATION & HASH ROUTING
   ========================================================================== */
async function fetchPublicData() {
  try {
    let res = await api('/public');
    publicNewsList = res.news || [];
    publicCateringPartners = res.catering_partners || [];
    publicTicketingPartners = res.ticketing_partners || [];
    if (current === 'berita' || current === 'marketplace' || current === 'beranda') {
      draw();
    }
  } catch (e) {
    console.warn(e);
  }
}

window.addEventListener('hashchange', () => {
  const [to, tab] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (['beranda', 'divisi', 'marketplace', 'berita', 'kerjasama', 'kontak', 'sicakep', 'dashboard'].includes(to)) {
    current = to;
    if (to === 'beranda' && tab) sub = tab;
    if (to === 'divisi' && tab) mod = tab;
    if (to === 'marketplace' && tab) marketTab = normalizeMarketTab(tab);
    draw();
  }
});

const [initial, initialTab] = decodeURIComponent(location.hash.slice(1)).split('/');
if (['beranda', 'divisi', 'marketplace', 'berita', 'kerjasama', 'kontak', 'sicakep', 'dashboard'].includes(initial)) {
  current = initial;
  if (initial === 'beranda' && initialTab) sub = initialTab;
  if (initial === 'divisi' && initialTab) mod = initialTab;
  if (initial === 'marketplace' && initialTab) marketTab = normalizeMarketTab(initialTab);
}

draw();
fetchPublicData();

if (token) {
  api('/me').then(u => {
    user = u;
    updateAccessBtn();
    if (initial === 'dashboard') internal();
    else if (current === 'sicakep') {
      if (u.is_staff) nav('sicakep');
      else {
        toast('Menu SiCAKeP hanya dapat diakses oleh akun internal P2B.');
        nav('beranda');
      }
    }
  }).catch(() => {
    token = '';
    sessionStorage.removeItem('p2b_token');
    localStorage.removeItem('p2b_token');
    if (current === 'sicakep') {
      openAuthModal('login', 'public_sicakep');
      nav('beranda');
    }
  });
}
