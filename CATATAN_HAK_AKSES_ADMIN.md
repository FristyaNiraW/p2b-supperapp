# Catatan Ringkas Hak Akses & Perbedaan Menu Tiap Admin (P2B SuperApp)

Dokumen ini merangkum perbedaan menu, tugas, dan batasan akses setiap akun/bagian pada **P2B SuperApp Terintegrasi** agar mudah dipahami dan dijadikan panduan cepat.

---

## Ringkasan Cepat: 3 Area Utama Website

1. **Beranda Publik** *(tanpa login)*
   - Untuk tamu/masyarakat umum: melihat profil P2B, informasi divisi, berita, kerja sama, kontak, cek status pesanan, serta formulir pemesanan publik.
2. **Marketplace → SiCanTik V2.1** *(Catering 10% & Ticketing 5%)*
   - Untuk pemesanan layanan Catering & Ticketing/Travel.
   - Pengunjung luar bisa memesan lewat formulir cepat tanpa login, sedangkan pemesan terdaftar, mitra, dan admin internal masuk sesuai bagiannya masing-masing.
3. **Portal Internal & SiCAKeP v1.5** *(khusus staf/pimpinan/anggaran P2B)*
   - Menu **SiCAKeP** di bar atas (di samping *Kontak*) serta menu **Dashboard Internal** di sidebar hanya bisa dibuka oleh **akun staf internal P2B** (`is_staff`).
   - Akun eksternal (*Pemesan*, *Mitra Catering*, *Mitra Travel*) **tidak bisa** membuka SiCAKeP maupun modul internal divisi P2B.

---

## 1. Pimpinan & Manajemen P2B

Semua akun di kelompok ini dapat mengakses **Dashboard Internal P2B**, **SiCAKeP v1.5**, dan **SiCanTik V2.1** (di *Marketplace → SiCanTik*), dengan menu sidebar yang disesuaikan per bagian:

### a. Kepala P2B (`@kepala.p2b`) — *Superadmin*
- **Fokus:** Kendali penuh seluruh sistem, persetujuan akhir anggaran & koreksi data.
- **Menu Sidebar:**
  - *Dashboard Kepala P2B*
  - **Kinerja & Anggaran:** Ringkasan SiCAKeP, Kegiatan & IKU, Pendapatan, Pagu & Serapan, Usulan Belanja.
  - **Persetujuan & Koordinasi:** Meja Persetujuan, Koordinasi & Disposisi, Persediaan, BMN, Kendali PKS (SiCAKeP).
  - **Unit Usaha & PKS:** Data PKS, Tagihan & Piutang, Tugas PKS, Laundry, RS (Reservasi, Keuangan, Persediaan), Kantin, Persewaan Aset, Merchandise, Kinerja Divisi.
  - **Laporan & Publikasi:** Laporan Rektor A4, Laporan & Audit, Info & Publikasi Berita, Pesan Kontak Masuk.
  - **Sistem (khusus Kepala P2B):** Hak Akses Pengguna, Impor & Migrasi Data, Pengaturan & Panduan.
- **Peran Aplikasi Terpadu:** Kepala P2B di SiCAKeP (bisa menyetujui & simulasi peran) dan Kepala P2B di SiCanTik (akses penuh & pemutus usulan koreksi).

### b. Sekretaris P2B (`@sekretaris.p2b`)
- **Fokus:** Administrasi pimpinan, pengendalian kerja sama (PKS), disposisi, pelaporan ke Rektor, serta publikasi informasi.
- **Menu Sidebar:**
  - *Dashboard Sekretaris*
  - **Kinerja & Koordinasi:** Ringkasan SiCAKeP, Kegiatan & IKU, Koordinasi & Disposisi, Kendali PKS (SiCAKeP).
  - **PKS & Publikasi:** Data PKS, Tugas PKS, Info & Publikasi Berita, Pesan Kontak Masuk.
  - **Laporan:** Laporan Rektor A4, Laporan SiCAKeP.
- **Tidak Mempunyai Menu:** Keuangan harian unit usaha (Laundry, Kantin, RS Keuangan, Tagihan), Pagu/Belanja detail, dan Pengaturan Sistem.
- **Peran Aplikasi Terpadu:** Sekretaris P2B di SiCAKeP; Admin P2B di SiCanTik.

### c. Manajer Keuangan & Risiko (`@keuangan.p2b`)
- **Fokus:** Pemeriksaan pendapatan, pagu, reviu usulan belanja, penagihan, dan verifikasi pembayaran/setoran.
- **Menu Sidebar:**
  - *Dashboard Keuangan*
  - **Anggaran & Reviu:** Ringkasan SiCAKeP, Pendapatan, Pagu & Serapan, Usulan Belanja, Meja Persetujuan.
  - **Keuangan Unit:** Data PKS, Tagihan & Piutang, Laundry, RS Keuangan, Kantin, Persewaan Aset, Merchandise.
  - **Laporan:** Laporan Rektor A4, Laporan SiCAKeP.
- **Tidak Mempunyai Menu:** Berita, Kontak Masuk, Persediaan/BMN, dan Pengaturan Sistem.
- **Peran Aplikasi Terpadu:** Manajer Keuangan & Risiko di SiCAKeP; Keuangan P2B di SiCanTik (verifikasi bukti bayar pemesan & setoran mitra).

### d. Manajer Operasional (`@operasional.p2b`)
- **Fokus:** Pengawasan kegiatan operasional unit usaha, persediaan, BMN, dan tindak lanjut tugas PKS.
- **Menu Sidebar:**
  - *Dashboard Operasional*
  - **Kinerja & Koordinasi:** Ringkasan SiCAKeP, Kegiatan & IKU, Koordinasi & Disposisi, Persediaan, BMN.
  - **Unit Usaha:** Data PKS, Tugas PKS, Laundry, RS Reservasi, RS Persediaan, Kantin, Persewaan Aset, Merchandise, Kinerja Divisi.
  - **Publikasi:** Info & Publikasi Berita, Pesan Kontak Masuk.
- **Tidak Mempunyai Menu:** Tagihan & Piutang, Pagu/Persetujuan Belanja, RS Keuangan, Laporan Rektor, dan Pengaturan Sistem.
- **Peran Aplikasi Terpadu:** Manajer Operasional di SiCAKeP; Admin P2B di SiCanTik.

### e. Manajer Marketing & IT (`@it.p2b`)
- **Fokus:** Pengelolaan informasi website publik, berita, pesan kontak masuk, serta pemantauan IKU/disposisi.
- **Menu Sidebar:**
  - *Dashboard Marketing & IT*
  - **Publikasi & Web:** Info & Publikasi Berita, Pesan Kontak Masuk.
  - **Kinerja & Koordinasi:** Ringkasan SiCAKeP, Kegiatan & IKU, Koordinasi & Disposisi.
  - **Pemantauan:** SiCanTik (Auditor), Laporan SiCAKeP.
- **Tidak Mempunyai Menu:** Transaksi unit usaha, tagihan, anggaran/pagu, dan Pengaturan Sistem.
- **Peran Aplikasi Terpadu:** Manajer Marketing & IT di SiCAKeP; Mode Auditor (pantau saja) di SiCanTik.

---

## 2. Kepala Divisi & Admin Operasional

Menu pada kelompok ini difokuskan sesuai divisinya masing-masing.

### a. Kadiv Komersial & Aset (`@kadiv.komersial`) dan Admin P2B / Operator (`@admin.p2b`)
- **Menu Sidebar:**
  - *Dashboard Komersial & Aset* (untuk Kadiv) / *Dashboard Admin P2B* (untuk Operator)
  - **Kinerja & Anggaran:** SiCAKeP Divisi, Kegiatan & IKU, Pendapatan, Usulan Belanja *(otomatis terkunci pada divisi Komersial & Aset)*.
  - **Operasional Komersial (lengkap):** Data PKS, Tagihan & Piutang, Tugas PKS, Laundry, RS (Reservasi, Keuangan, Persediaan), Kantin, Persewaan Aset, Merchandise, Kinerja Divisi.
- **Peran Aplikasi Terpadu:** Kadiv Komersial & Aset di SiCAKeP; Admin P2B di SiCanTik (mengelola PO, penawaran, mitra, dan mengusulkan koreksi data ke Kepala P2B).

### b. 5 Kepala Divisi Unit Usaha Lainnya
Meliputi:
- Kadiv LPH (`@kadiv.lph`)
- Kadiv Halal Center (`@kadiv.halal`)
- Kadiv Klinik (`@kadiv.klinik`)
- Kadiv Pendidikan & Pelatihan (`@kadiv.pendidikan`)
- Kadiv UIN Press (`@kadiv.uinpress`)

- **Menu Sidebar:**
  - *Dashboard [Nama Divisi]*
  - **Kinerja & Anggaran:** SiCAKeP Divisi, Kegiatan & IKU, Pendapatan, Usulan Belanja *(hanya data divisinya sendiri)*.
  - **Operasional Divisi (ringkas):** Data PKS, Tagihan & Piutang, Tugas PKS, Kinerja Divisi.
- **Perbedaan dengan Komersial:** Tidak memiliki modul unit komersial (Laundry, Kantin, Rumah Singgah, Persewaan, Merchandise).

---

## 3. Tim Anggaran & Audit (Fokus SiCAKeP)

Akun **PPK**, **Bendahara**, dan **Perencana** saat login langsung masuk ke halaman **SiCAKeP** sesuai tugasnya masing-masing, dan di **SiCanTik** hanya memiliki akses **Mode Auditor** (pantau).

| Peran & Username | Menu Utama di Sidebar | Tugas Utama |
| :--- | :--- | :--- |
| **Perencana / Staf PPK**<br>(`@perencana.p2b`) | *Dashboard Perencana*, Meja Persetujuan, Pagu & Serapan, Usulan Belanja, Kegiatan & IKU, Koordinasi & Disposisi, Ringkasan P2B, Laporan Rektor A4, Laporan SiCAKeP, SiCanTik (Auditor). | Mengatur pagu anggaran, memverifikasi awal usulan belanja, melakukan rekonsiliasi akhir, dan menyiapkan Laporan Rektor A4. |
| **PPK (Pejabat Pembuat Komitmen)**<br>(`@ppk.p2b`) | *Dashboard PPK*, Meja Persetujuan, Usulan Belanja, Pagu & Serapan, Koordinasi & Disposisi, Ringkasan P2B, Laporan SiCAKeP, SiCanTik (Auditor). | Memberikan otorisasi PPK atas usulan belanja yang sudah disetujui Kepala P2B. |
| **Bendahara Pengeluaran**<br>(`@bendahara.p2b`) | *Dashboard Bendahara*, Meja Persetujuan, Usulan Belanja, Pagu & Serapan, Pendapatan, Ringkasan P2B, Laporan SiCAKeP, SiCanTik (Auditor). | Mencatat pembayaran atas usulan belanja yang sudah diotorisasi PPK serta memantau kas/pendapatan. |
| **Auditor / Pembaca P2B**<br>(`@auditor.p2b`) | *Dashboard Auditor*, SiCAKeP (Mode Baca), Laporan SiCAKeP, SiCanTik (Auditor), serta baca data PKS, Tagihan, dan Kinerja Divisi. | Memantau dan mengaudit seluruh modul lintas sistem secara **baca saja (read-only)** tanpa mengubah data. |

---

## 4. Pengguna Layanan Eksternal (Hanya SiCanTik)

Kelompok ini **bukan staf internal P2B**, sehingga **tidak memiliki akses** ke *SiCAKeP* maupun menu internal P2B.

| Bagian & Username | Halaman Utama Saat Login | Hak Akses & Batasan |
| :--- | :--- | :--- |
| **Pemesan Unit Fakultas / Rektorat**<br>(`@pemesan.fakultas`, `@pemesan.rektorat`) | **Layanan SiCanTik** (`service_control`) | Membuat pesanan Catering & Ticketing, mengunggah bukti pembayaran, dan hanya melihat pesanan milik unitnya sendiri. |
| **Mitra Catering**<br>(`@mitra.catering1`) | **Kendali Catering 10%** (`catering_app`) | Mengelola katalog menu, menyetujui/menolak PO, mengunggah bukti kirim, dan melapor setoran bagi hasil 10% khusus untuk mitranya sendiri. |
| **Mitra Travel / Ticketing**<br>(`@mitra.travel1`) | **Kendali Ticketing 5%** (`ticketing_app`) | Mengelola katalog layanan travel, memberi penawaran/persetujuan PO, mencatat kode booking/PNR, dan melapor setoran komisi 5% khusus untuk mitranya sendiri. |

---

## Tabel Perbandingan Cepat Menu per Admin

| Bagian / Admin | Portal Internal | SiCAKeP | SiCanTik | Unit Usaha (Kantin, RS, dll.) | Berita & Kontak | Sistem & User |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Kepala P2B** | Penuh | Penuh + Simulasi | Penuh + Putus Koreksi | Semua Unit | Ya | **Ya** |
| **Sekretaris P2B** | Ya | Sekretaris | Admin P2B | PKS & Tugas | Ya | Tidak |
| **Manajer Keuangan** | Ya | Reviu & Verifikasi | Keuangan P2B | Keuangan Unit | Tidak | Tidak |
| **Manajer Operasional** | Ya | Operasional, Stok, BMN | Admin P2B | Operasional Unit | Ya | Tidak |
| **Manajer Marketing & IT** | Ya | Marketing & IT | Auditor | Tidak | Ya | Tidak |
| **Kadiv Komersial / Admin P2B** | Ya | Khusus Divisi Komersial | Admin P2B | Lengkap (Komersial) | Tidak | Tidak |
| **5 Kadiv Lainnya** | Ya | Khusus Divisinya | Admin P2B | PKS, Tagihan, Tugas | Tidak | Tidak |
| **Perencana / PPK / Bendahara** | Ringkas | Sesuai Peran Anggaran | Auditor | Tidak | Tidak | Tidak |
| **Auditor** | Baca Saja | Mode Baca | Auditor | Baca (PKS/Tagihan) | Tidak | Tidak |
| **Pemesan / Mitra** | Tidak | **Tidak Ada Akses** | Sesuai Unit / Mitra | Tidak | Tidak | Tidak |

---

## Alur Kerja Sederhana (Biar Mudah Dibayangkan)

### 1. Alur Usulan Belanja di SiCAKeP
1. **Kadiv / Unit** membuat draf lalu mengajukan usulan belanja (`Diajukan`).
2. **Perencana** memeriksa kesesuaian pagu (`Terverifikasi Perencana`).
3. **Manajer Keuangan** mereviu kelayakan belanja (`Direviu Keuangan`).
4. **Kepala P2B** memberikan persetujuan pimpinan (`Disetujui Kepala`).
5. **PPK** melakukan otorisasi komitmen anggaran (`Disetujui PPK`).
6. **Bendahara Pengeluaran** membayarkan dan mencatat realisasi kas (`Dibayar`).
7. **Perencana** melakukan rekonsiliasi akhir (`Direkonsiliasi`).

### 2. Alur Pesanan & Koreksi di SiCanTik
1. **Pemesan** mengajukan pesanan Catering (10%) atau Ticketing/Travel (5%).
2. **Admin P2B** & **Mitra terkait** memproses penawaran, persetujuan PO, dan bukti pengiriman/penerbitan tiket.
3. **Manajer Keuangan** memverifikasi bukti pembayaran dari pemesan dan bukti setoran bagi hasil/komisi dari mitra.
4. **Koreksi Data (Maker-Checker):** Jika ada data terlanjur terkunci yang perlu diperbaiki, **Admin P2B** mengajukan usulan koreksi, lalu hanya **Kepala P2B** yang dapat menyetujui atau menolaknya (data asli aman sebelum disetujui).
