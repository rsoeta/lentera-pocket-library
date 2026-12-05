// Buku contoh yang dimasukkan otomatis saat Lentera pertama kali dibuka.
export default [
{ title: 'Cerpen: Lentera Nenek', text: `LENTERA NENEK
Sebuah cerpen

Malam itu listrik padam tepat ketika hujan turun paling deras. Rumah kami seketika tenggelam dalam gelap, dan suara air di genteng terdengar seperti ribuan jari yang mengetuk.

"Dimas, ambilkan lentera di lemari dapur," kata Nenek tenang, seolah gelap hanyalah tamu lama yang sudah ia kenal.

Aku meraba dinding, menabrak kursi, dan akhirnya menemukan lentera kuningan itu. Kacanya berdebu. Nenek menyalakan sumbunya dengan korek kayu, dan cahaya amber pelan-pelan memenuhi ruang tamu.

"Dulu, sebelum ada listrik di desa ini, semua cerita lahir di bawah cahaya seperti ini," ujar Nenek. Wajahnya keemasan, keriputnya seperti peta.

Aku biasanya menghabiskan malam dengan ponsel. Tapi baterainya tinggal tujuh persen dan sinyal hilang sejak sore. Jadi aku duduk saja, mendengarkan.

Nenek bercerita tentang kakek yang dulu mengajar mengaji dengan satu lentera untuk dua puluh anak. Tentang ibu yang belajar membaca dari koran bekas pembungkus ikan. Tentang malam-malam ketika gelap bukan sesuatu yang ditakuti, melainkan waktu untuk saling mendekat.

"Cahaya itu bukan soal terang, Dimas," katanya. "Cahaya itu soal siapa yang mau tetap duduk bersamamu ketika semuanya padam."

Menjelang tengah malam, listrik kembali menyala. Lampu neon berkedip, kulkas berdengung, televisi menyala sendiri. Ruangan kembali putih dan biasa.

Nenek meniup lenteranya. Tapi aku menahan tangannya.

"Satu cerita lagi, Nek," kataku.

Ia tersenyum, menyalakan lagi sumbunya, dan mematikan lampu neon.

— Tamat —` },
{ title: 'Panduan Mati Lampu', text: `PANDUAN SAAT MATI LAMPU
Hal praktis yang bisa dilakukan sebelum, saat, dan sesudah listrik padam.

1. SEBELUM MATI LAMPU
- Siapkan senter dan baterai cadangan di tempat yang mudah dijangkau.
- Isi penuh power bank, terutama saat musim hujan.
- Simpan nomor penting (PLN 123, darurat 112) di kertas, bukan hanya di ponsel.
- Simpan air minum bersih minimal 3 liter per orang per hari.
- Unduh bacaan, peta, dan dokumen penting agar bisa dibuka tanpa sinyal.

2. SAAT MATI LAMPU
- Tetap tenang. Gunakan senter, hindari lilin di dekat kain atau kertas.
- Cabut peralatan elektronik untuk mencegah kerusakan saat listrik kembali.
- Biarkan satu lampu tetap tersambung agar tahu kapan listrik menyala lagi.
- Jangan sering membuka kulkas: makanan tetap dingin sekitar 4 jam bila pintu tertutup.
- Hemat baterai ponsel: aktifkan mode hemat daya, turunkan kecerahan, pakai mode gelap.
- Mode pesawat sangat menghemat baterai bila tidak ada sinyal sama sekali.

3. HEMAT BATERAI PONSEL
- Matikan Wi-Fi, Bluetooth, dan GPS bila tidak dipakai.
- Tutup aplikasi yang tidak perlu.
- Di Lentera, pakai mode "malam": latar hitam pekat menghemat daya pada layar OLED.

4. SETELAH LISTRIK KEMBALI
- Colokkan peralatan satu per satu, jangan sekaligus.
- Periksa makanan di kulkas; buang yang berbau atau berubah warna.
- Isi ulang power bank dan senter untuk persiapan berikutnya.

5. KESELAMATAN
- Jangan menyalakan genset di dalam ruangan tertutup (bahaya gas karbon monoksida).
- Jauhi kabel listrik yang putus dan segera laporkan ke PLN.
- Perhatikan anak-anak dan lansia, pastikan mereka punya penerangan.

Tetap tenang, tetap terang.` },
{ title: 'Informatika: Mengenal Algoritma', text: `MATERI INFORMATIKA
Mengenal Algoritma dan Berpikir Komputasional

A. APA ITU ALGORITMA?
Algoritma adalah urutan langkah logis dan jelas untuk menyelesaikan suatu masalah. Resep masakan, petunjuk arah, dan cara menyalakan lentera adalah contoh algoritma dalam kehidupan sehari-hari.

Ciri algoritma yang baik:
1. Punya masukan (input) dan keluaran (output).
2. Setiap langkah jelas dan tidak ambigu.
3. Berhenti setelah sejumlah langkah tertentu.
4. Efektif: benar-benar menyelesaikan masalah.

B. BERPIKIR KOMPUTASIONAL
Ada empat pilar berpikir komputasional:
1. Dekomposisi — memecah masalah besar menjadi bagian kecil.
2. Pengenalan pola — mencari kesamaan antar masalah.
3. Abstraksi — fokus pada informasi penting, abaikan yang tidak perlu.
4. Algoritma — menyusun langkah penyelesaian.

C. CONTOH: MENCARI BUKU DI RAK
Masalah: mencari judul tertentu di antara 100 buku.

Cara 1 — Pencarian linear:
  Periksa buku satu per satu dari kiri sampai ketemu.
  Paling lama: 100 langkah.

Cara 2 — Pencarian biner (buku sudah urut abjad):
  Buka buku di tengah. Jika judul yang dicari lebih awal, ulangi di separuh kiri; jika lebih akhir, di separuh kanan.
  Paling lama: sekitar 7 langkah!

D. PSEUDOCODE
  MULAI
    baca daftar_buku, judul_dicari
    UNTUK setiap buku DALAM daftar_buku
      JIKA buku = judul_dicari MAKA
        tampilkan "Ketemu!"
        BERHENTI
    tampilkan "Tidak ditemukan"
  SELESAI

E. STRUKTUR DASAR ALGORITMA
1. Runtunan (sequence): langkah dijalankan berurutan.
2. Percabangan (selection): JIKA ... MAKA ... SELAIN ITU ...
3. Perulangan (loop): mengulang langkah selama syarat terpenuhi.

F. LATIHAN
1. Tulis algoritma menyalakan lentera minyak.
2. Mengapa pencarian biner butuh data yang sudah urut?
3. Buat pseudocode untuk menghitung rata-rata nilai 5 siswa.

Selamat belajar, bahkan saat lampu padam!` }
];
