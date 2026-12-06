# Lentera Pocket Library

Buatkan aplikasi web PWA bernama Lentera, tagline "Bacaan yang menyala saat lampu padam."



Konsep: perpustakaan digital yang 100% jalan offline untuk kondisi mati lampu dan tanpa sinyal.



Fitur wajib:



Installable PWA, bisa Add to Home Screen, ikon lentera

Service Worker, semua halaman dan buku bisa dibuka di mode pesawat

Tambah buku dengan upload PDF dan TXT

Simpan buku di IndexedDB, bukan localStorage, biar bisa simpan ratusan buku

Daftar buku dengan cover, cari judul, hapus buku

Reader: lanjut baca terakhir otomatis, mode gelap / mode malam hemat baterai, ukuran font bisa diubah

Desain mobile-first, warna hangat seperti cahaya lentera: hitam pekat + amber / kuning nyala, simpel, loading cepat

Tech: HTML, CSS, JS vanilla, tanpa framework berat. File: http://index.html, http://app.js, http://manifest.json, http://sw.js, http://style.css



Jangan pakai API eksternal. Semua harus jalan offline setelah pertama kali dibuka.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://lentera-pocket-library.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a7ae156b-0858-4c2f-a05f-fb460dd87c0a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
