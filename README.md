# P2B SuperApp Terintegrasi — UIN Maulana Malik Ibrahim Malang

Aplikasi web **baru** yang menyatukan seluruh ekosistem digital Pusat Pengembangan Bisnis (P2B) UIN Maliki Malang dalam **1 aplikasi, 1 login, dan 1 database (SQLite lokal / PostgreSQL produksi)**:

1. **Web Portal Publik P2B** — Beranda (Profil, Visi & Misi, Roadmap 2025–2029, Program Prioritas, Struktur Organisasi), 6 Divisi Layanan, Marketplace & Layanan (Catering Kampus, Ticketing & Travel, Belanja Merchandise, Pesan Rumah Singgah, Sewa Ruang, Sewa Gedung & Lahan), Info & Berita, Kerja Sama PKS, dan Kontak.
2. **P2B Control Center & Dashboard Gabungan** — Ringkasan Operasional P2B (agregasi langsung dari Control Center, SiCAKeP v1.5, Catering 10%, dan Ticketing 5%), Kendali PKS & Mitra, Tagihan & Piutang, Kewajiban & Tugas PKS, Maliki Laundry, Rumah Singgah (Reservasi + Kalender Okupansi, Keuangan, Persediaan), Kendali Kantin, Persewaan Aset, Kinerja Divisi, Info & Berita, Pesan Kontak Masuk, Manajemen Pengguna, Jejak Audit Gabungan, dan Migrasi Data Lama.
3. **SiCAKeP v1.5 (`/sicakep`)** — Aplikasi Control Anggaran, Kegiatan & Pendapatan P2B dengan 13 modul: Dashboard Eksekutif, Kegiatan & IKU, Pendapatan, Anggaran & Serapan, Usulan Belanja 8-tahap, Persediaan, Barang Milik Negara (BMN), Kendali PKS SiCAKeP, Meja Persetujuan, Koordinasi & Disposisi, Laporan & Audit, Laporan Rektor Terintegrasi A4, dan Pengaturan.
4. **SiCanTik V2.1 (`/sicantik`, `/integrated-service`, `/catering`, `/ticketing`)** — Catering (Bagi Hasil 10%) & Ticketing/Travel (Komisi 5%) terintegrasi dengan identitas visual MIU v1.0, Quick Actions, dan mekanisme **Persetujuan Koreksi** (maker-checker oleh Kepala P2B).

## Cara Menjalankan di Komputer Lokal

### Cara Cepat (Windows)
Klik 2x file **`Jalankan-P2B-SuperApp.bat`**, lalu browser akan otomatis membuka **http://127.0.0.1:8080**.

### Cara Manual (Terminal)
```powershell
cd "c:\Users\acer\Downloads\web pkl\P2B_SuperApp_Terintegrasi"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload
```

Jika library belum terinstal di Python Anda:
```powershell
pip install -r requirements.txt
```

## Daftar Akun Login per Bagian

Portal publik tetap terbuka untuk pengunjung luar pada alamat utama (`/`). Tombol **Masuk per Bagian** menampilkan pemilih bagian yang terhubung ke peran di **Dashboard P2B**, **SiCAKeP v1.5**, dan **SiCanTik V2.1**:

### 1. Pimpinan & Manajemen P2B
| Bagian | Username | Peran SiCAKeP | Peran SiCanTik |
|---|---|---|---|
| Kepala P2B | `kepala.p2b` | Kepala P2B (Simulasi) | Kepala P2B |
| Sekretaris P2B | `sekretaris.p2b` | Sekretaris P2B | Admin P2B |
| Manajer Keuangan & Risiko | `keuangan.p2b` | Manajer Keuangan & Risiko | Keuangan P2B |
| Manajer Operasional | `operasional.p2b` | Manajer Operasional | Admin P2B |
| Manajer Marketing & IT | `it.p2b` | Manajer Marketing & IT | Auditor |

### 2. Kepala Divisi (6 Unit Usaha)
| Bagian | Username | Peran SiCAKeP | Peran SiCanTik |
|---|---|---|---|
| Kadiv Komersial & Aset | `kadiv.komersial` | Kadiv Komersial & Aset | Admin P2B |
| Kadiv LPH | `kadiv.lph` | Kadiv LPH | Admin P2B |
| Kadiv Halal Center | `kadiv.halal` | Kadiv Halal Center | Admin P2B |
| Kadiv Klinik | `kadiv.klinik` | Kadiv Klinik | Admin P2B |
| Kadiv Pendidikan & Pelatihan | `kadiv.pendidikan` | Kadiv Pendidikan & Pelatihan | Admin P2B |
| Kadiv UIN Press | `kadiv.uinpress` | Kadiv UIN Press | Admin P2B |

### 3. Pengelola Anggaran & Audit (SiCAKeP)
| Bagian | Username | Peran SiCAKeP | Peran SiCanTik |
|---|---|---|---|
| PPK (Pejabat Pembuat Komitmen) | `ppk.p2b` | PPK | Auditor |
| Bendahara Pengeluaran | `bendahara.p2b` | Bendahara Pengeluaran | Auditor |
| Perencana / Staf PPK | `perencana.p2b` | Perencana / Staf PPK | Auditor |
| Auditor / Pembaca P2B | `auditor.p2b` | Auditor (Mode Baca) | Auditor |

### 4. Layanan SiCanTik (Admin, Pemesan & Mitra)
| Bagian | Username | Peran SiCAKeP | Peran SiCanTik |
|---|---|---|---|
| Admin P2B / Operator Layanan | `admin.p2b` | Kadiv Komersial & Aset | Admin P2B |
| Pemesan (Unit Fakultas) | `pemesan.fakultas` | — | Pemesan (`Fakultas`) |
| Pemesan (Unit Rektorat) | `pemesan.rektorat` | — | Pemesan (`Rektorat`) |
| Mitra Catering (`M1`) | `mitra.catering1` | — | Mitra Catering (`M1`) |
| Mitra Travel / Ticketing (`M1`) | `mitra.travel1` | — | Mitra Travel (`M1`) |

**Password Default:**
- **Kepala P2B (`kepala.p2b`):** `AdminP2B#2026!UIN`
- **Semua Akun Bagian Lainnya:** `P2B#2026!Maliki`
- Unit pemesan baru juga tetap dapat **Daftar Pemesan** mandiri melalui tab pendaftaran pada modal login (`Rektorat`, `Fakultas`, `Pascasarjana`, `Unit`, `Umum`).

> Setelah login sebagai Kepala P2B di Dashboard Gabungan, klik tombol **Muat Data Awal** jika ingin langsung mengisi data contoh PKS, unit usaha, SiCAKeP, Catering, dan Ticketing.

## File Database & Integrasi
- Database SQLite lokal otomatis dibuat di `p2b_unified.db` (atau arahkan `DATABASE_URL` ke PostgreSQL untuk produksi).
- Proyek lama (`P2B_Portal_Terintegrasi - fix`, `P2B_Catering_Ticketing_Firebase`, `P2B_Catering_Control`) **tidak diubah sama sekali**.
- Jika ingin memindahkan data dari aplikasi lama (JSON backup PKS, Laundry, Rumah Singgah, SiCAKeP, Catering, atau Ticketing), gunakan menu **Impor & Migrasi Data** di dalam Control Center.
