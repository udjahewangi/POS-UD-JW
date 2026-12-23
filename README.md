# POS UD JAHEWANGI — PWA 4.2.2
## Koreksi pembayaran pembelian, cicilan, dan kas

Pembaruan ini khusus **PWA**, bukan APK/IPA/EXE/DMG baru. Nama instalasi tetap **POS UD JAHEWANGI**. Data usaha lama tidak direset. Identitas PWA, scope dan kunci penyimpanan dipertahankan.

### Update GitHub Pages
1. Backup JSON data usaha terlebih dahulu.
2. Ekstrak ZIP PWA 4.2.2. Unggah isi foldernya ke **repositori/branch dan domain yang sama**, termasuk semua file dalam `web/` dan `.github/workflows/pages.yml`. Jangan unggah ZIP saja.
3. Settings → Pages → Source: GitHub Actions. Tunggu deployment selesai.
4. Buka PWA saat online, tutup seluruh tab/jendela PWA, lalu buka kembali. Bila belum terlihat, muat ulang dan tutup/buka lagi agar service worker baru aktif.
5. Periksa footer **v4.2.2** dan menu **Pembayaran & utang pemasok** di Riwayat.
6. Jangan hapus data situs atau uninstall untuk sekadar update. Jangan pindah repositori/domain tanpa backup karena data tidak ikut pindah otomatis.

### Pembelian baru dibayar sebagian
- Buka **Beli**, pilih barang, kondisi, berat, dan harga seperti biasa.
- Isi **Dibayar sekarang** dengan nominal yang benar-benar dibayar; boleh sebagian, atau **0** bila belum dibayar.
- Klik **Bayar & Buat Nota JPG**. Tombol ini mencatat pembayaran yang sudah dilakukan, bukan memindahkan uang melalui bank.
- Stok masuk penuh sesuai barang, nilai pembelian tetap penuh, kas keluar hanya pembayaran neto. Sisa otomatis menjadi utang pemasok.
- Pembayaran melebihi total diperlakukan sebagai uang tunai diserahkan dan kembalian; kas neto maksimal sebesar total pembelian.

### Koreksi nominal pembayaran yang keliru
Masuk sebagai **Owner**:
1. Buka **Riwayat → Pembayaran & utang pemasok**, atau **Kas → Utang pemasok**.
2. Pilih **Pembayaran / Edit** pada pembelian yang dimaksud. Tombol ini juga ada pada baris pembelian di Riwayat dan nota pembelian baru.
3. Pada **Koreksi pembayaran awal**, isi nominal awal yang benar dan alasan koreksi.
4. Simpan. Sisa utang, saldo kas, kas harian dan laporan otomatis dihitung kembali.

**Koreksi pembayaran awal memperbaiki kas di tanggal pembelian asli**, bukan menambahkan transaksi pengembalian uang hari ini. Gunakan hanya untuk memperbaiki kesalahan pencatatan. Fitur ini tidak mengubah barang/berat/harga, bukan retur, dan bukan pencatatan pengembalian dana nyata.

Nota/transaksi pembelian versi lama dianggap lunas sampai Owner mengoreksinya. Uang `received` pada nota lama bisa termasuk uang tender sebelum kembalian; sistem memakai nilai barang sebagai pembayaran neto lama, bukan seluruh tender.

### Bayar sisa utang / cicilan
1. Buka detail pembayaran pemasok yang sama.
2. Isi **Bayar sisa / cicilan**: tanggal pembayaran nyata, nominal, dan keterangan.
3. Simpan. Kas keluar dicatat pada tanggal cicilan; stok dan nilai pembelian tidak ditambah lagi.
4. Jika cicilan keliru, pilih **Koreksi** pada riwayat cicilan, perbaiki nominal/tanggal dan tulis alasan. Nominal 0 membatalkan dampak kas cicilan yang keliru tanpa menghapus jejak koreksi.

Total pembayaran tidak boleh melebihi nilai pembelian. Tanggal cicilan tidak boleh sebelum tanggal pembelian. Hanya Owner dapat mengelola pembayaran/koreksi. Admin tetap dapat membuat pembelian baru dengan pembayaran sebagian.

### Contoh sinkronisasi kas
- Modal masuk: Rp500.000.
- Pembelian 2 Oktober: nilai barang Rp100.000, dibayar Rp30.000 → saldo Rp470.000, utang Rp70.000.
- Cicilan 4 Oktober: Rp10.000 → saldo Rp460.000, utang Rp60.000.
- Pelunasan 5 Oktober: Rp60.000 → saldo Rp400.000, utang Rp0.
- Total pembelian tetap Rp100.000, total kas keluar Rp100.000. Barang/stok tidak masuk berulang kali.

### Penting agar tidak ganda
**Jangan catat lagi pembayaran pembelian/cicilan yang sama melalui Kas keluar manual.** Bila dahulu sudah dicatat manual, cocokkan dulu dengan data pembelian sebelum memakai fitur cicilan. Pembaruan ini tidak otomatis mendeteksi/menghapus kas manual lama atau mengubah transaksi masa lalu tanpa tindakan Owner.

Nota JPG menampilkan bayar awal, total dibayar, sisa utang dan status BELUM LUNAS/LUNAS. Buka kembali nota setelah koreksi; JPG yang sudah diunduh/dikirim sebelumnya tidak bisa berubah otomatis. Nomor nota tetap sama.

Laporan membedakan **nilai barang pembelian** dan **arus kas keluar nyata**. Cicilan termasuk arus kas tetapi bukan pembelian barang baru. Pembayaran awal per nota dialokasikan ke baris barang secara berurutan untuk perhitungan kas; jumlah seluruh baris selalu sama dengan pembayaran awal.

### Penyimpanan dan kompatibilitas
- Semua data lokal; sinkron dengan kas berarti buku kas pada aplikasi/perangkat yang sama, **bukan sinkron antarperangkat/cloud**.
- Backup JSON memuat cicilan dan jejak koreksi. Pulihkan cadangan baru hanya ke **PWA 4.2.2 atau lebih baru yang mendukung skema ini**; versi APK/PWA lama belum menghitung cicilan dengan benar.
- Jejak koreksi lokal menyimpan waktu, Owner, alasan, nominal/tanggal sebelum dan sesudah; bukan audit server yang tahan perubahan.
- Hindari mengedit data dari beberapa tab/perangkat sekaligus. Jika aplikasi mendeteksi data tab lain sudah berubah, buka ulang sebelum menyimpan.
- PIN bukan enkripsi; backup rutin dan amankan perangkat. Penyimpanan browser memiliki batas kuota.

### Hasil uji sebenarnya
Lulus di Playwright/Chromium lokal: pembelian setengah dan nol, koreksi awal dan cicilan/tanggal, saldo harian/bulanan, stok tetap, pelunasan, penolakan bayar berlebih/tanggal tidak valid, pencegahan replay permintaan cicilan, rollback ketika penyimpanan penuh, validasi cadangan, koreksi transaksi lama tanpa nota, pembuatan JPG laporan, penjualan tetap wajib lunas/kembalian, hak akses Owner, dan buka ulang offline.

Uji upgrade service worker dari ZIP PWA 4.2.1 ke 4.2.2 juga lulus: Owner, item dan pembelian lama tetap tersimpan; koreksi pembelian lama dan script pembayaran tetap berjalan setelah offline. Pengujian ini bukan pengujian instalasi di HP nyata atau deployment GitHub publik. Keduanya belum dilakukan pada pembaruan ini.

Dikembangkan oleh **Bolangcorp**.
