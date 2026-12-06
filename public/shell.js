import { applyThemeToDom, readThemeMode, resolveTheme } from './theme.js';

const initThemeMode = readThemeMode();
applyThemeToDom(resolveTheme(initThemeMode), initThemeMode);

const onEarlyInstallPrompt = e => {
  e.preventDefault();
  window.__lenteraEarlyInstallPrompt = e;
};
window.addEventListener('beforeinstallprompt', onEarlyInstallPrompt);
window.__lenteraClearEarlyInstallCapture = () => {
  window.removeEventListener('beforeinstallprompt', onEarlyInstallPrompt);
  delete window.__lenteraEarlyInstallPrompt;
};

const icon = (name) => {
  const paths = { home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>', shelf: '<path d="M4 4v16m5-16v16m5-16v16m3-15 4 14M2 21h20"/>', chart: '<path d="M4 20V10m8 10V4m8 16v-7M2 21h20"/>', gear: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>', lamp: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.5 2.4h4.6c.2-1 .8-1.8 1.5-2.4A6 6 0 0 0 12 3z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/>', moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>', share: '<path d="M12 3v12m0-12-4 4m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>' };
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
};
document.body.innerHTML = `
<div id="library" class="view">
  <header class="top"><img src="/icon.svg" alt="" class="logo"><div><h1>Lentera</h1><p class="tag">Bacaan yang menyala saat lampu padam. · Vercel Live</p></div><div class="top-actions"><button id="theme-toggle" class="icon theme-btn" aria-label="Ganti tema" title="Tema otomatis">${icon('sun')}</button><span id="net" class="net"></span></div></header>
  <div id="update-banner" class="update-banner" role="status" aria-live="polite" hidden><span>Versi baru tersedia</span><button id="update-now" class="btn primary update-btn" type="button">Update Sekarang</button></div>
  <div id="library-content">
    <h2 id="shelf-heading" class="section-title">Beranda</h2>
    <div class="tools"><input id="search" type="search" placeholder="Cari judul atau penulis…" aria-label="Cari judul atau penulis"><label class="btn primary">+ Tambah buku<input id="file" type="file" accept=".pdf,.txt,.epub,.docx,.md,.markdown,.html,.htm,application/pdf,application/epub+zip,application/epub,text/plain,text/markdown,text/html" multiple hidden></label></div>
    <p class="formats">PDF · TXT · EPUB · DOCX · MD · HTML</p>
    <section id="continue" hidden></section>
    <div id="shelf-filters" class="segments menu" role="group" aria-label="Filter rak" hidden><button data-filter="all" aria-pressed="true">Semua</button><button data-filter="favorite" aria-pressed="false">Favorit</button><button data-filter="finished" aria-pressed="false">Selesai</button><button data-filter="unfinished" aria-pressed="false">Belum Selesai</button></div>
    <p id="status" class="muted"></p><div id="grid" class="grid"></div><p id="no-matches" class="muted" hidden>Tidak ada buku yang cocok.</p>
    <div id="empty" class="empty" hidden><img src="/icon.svg" alt="" width="48" height="48"><p>Rak masih kosong.</p></div>
    <a id="all-books" class="text-link" href="/rak.html">Lihat semua buku →</a>
  </div>
  <section id="statistics" hidden aria-labelledby="statistics-title">
    <div class="section-heading"><div><p class="eyebrow">JEJAK BACAANMU</p><h2 id="statistics-title" class="section-title">Statistik Baca</h2></div><span class="section-symbol" aria-hidden="true">${icon('chart')}</span></div>
    <div class="stat-grid"><article class="stat-card"><span>Total Buku Selesai</span><strong id="stat-finished">0</strong><small>buku</small></article><article class="stat-card"><span>Total Jam Baca</span><strong id="stat-hours">0</strong><small>jam</small></article><article class="stat-card"><span>Total Halaman Dibaca</span><strong id="stat-pages">0</strong><small>halaman / bab</small></article></div>
    <section class="streak-band"><span class="streak-flame" aria-hidden="true">🔥</span><div><h3>Streak Baca</h3><p id="stat-streak">0 hari beruntun</p></div></section>
    <section class="chart-section"><div class="section-heading"><h3>7 Hari Terakhir</h3><span class="muted">menit baca</span></div><div id="read-chart" class="read-chart" role="img" aria-label="Grafik menit baca tujuh hari terakhir"></div></section>
    <section class="recent-section"><h3>Terakhir Dibaca</h3><div id="recent-list"></div><p id="recent-empty" class="muted">Belum ada buku yang dibaca.</p></section>
  </section>
  <section id="preferences" hidden><p class="eyebrow">LENTERA MILIKMU</p><h2 class="section-title">Pengaturan</h2><div class="setting-row"><h3>Mode baca</h3><div id="theme-options" class="segments menu" role="group" aria-label="Mode baca"><button data-theme="auto">Otomatis</button><button data-theme="light">Terang</button><button data-theme="dark">Gelap</button></div></div><div class="setting-row"><label for="font-setting">Ukuran huruf</label><div class="font-setting"><input id="font-setting" type="range" min="12" max="36" step="1"><output id="font-value"></output></div></div><div class="setting-row install-row"><button id="install" class="btn primary install-btn" type="button">${icon('download')}<span id="install-label">Pasang di layar utama</span></button><p id="install-status" class="install-status" hidden>Sudah terpasang di layar utama</p></div></section>
  <div id="notice" class="notice" role="status" aria-live="polite" hidden></div>
</div>
<nav id="bottom-nav" class="bottom-nav menu" aria-label="Navigasi utama"><a href="/" data-view="home">${icon('home')}<span>Beranda</span></a><a href="/rak.html" data-view="shelf">${icon('shelf')}<span>Rak</span></a><a href="/statistik.html" data-view="stats">${icon('chart')}<span>Statistik</span></a><a href="/pengaturan.html" data-view="settings">${icon('gear')}<span>Pengaturan</span></a></nav>
<div id="reader" class="view" hidden><header class="rbar"><button id="back" class="icon" aria-label="Kembali">←</button><div class="rheading"><h2 id="rtitle"></h2><span id="rauthor" hidden></span></div><button id="tocbtn" class="icon" aria-label="Daftar isi" title="Daftar isi" hidden>☰</button><button id="fminus" class="icon" aria-label="Perkecil huruf">A−</button><button id="fplus" class="icon" aria-label="Perbesar huruf">A+</button><button id="wakelock" class="icon wake-btn" aria-label="Layar tetap menyala" title="Layar tetap menyala" aria-pressed="true">${icon('lamp')}</button><button id="theme" class="icon theme-btn" aria-label="Ganti tema" title="Tema otomatis">${icon('sun')}</button></header><main id="page" class="page"></main><footer class="rfoot"><span id="prog"></span></footer></div>
<dialog id="toc-dialog" aria-labelledby="toc-title"><div class="toc-head"><div><small>DAFTAR ISI</small><h2 id="toc-title"></h2><p id="toc-author"></p></div><form method="dialog"><button class="icon" aria-label="Tutup daftar isi">✕</button></form></div><nav id="toc-list" aria-label="Daftar bab"></nav></dialog>
<dialog id="install-ios-dialog" class="install-dialog" aria-labelledby="install-ios-title"><div class="toc-head"><div><small>PASANG DI IPHONE / IPAD</small><h2 id="install-ios-title">Pasang di Layar Utama</h2></div><form method="dialog"><button class="icon" aria-label="Tutup panduan pasang">✕</button></form></div><div class="install-dialog-body"><p class="install-ios-step">Tap tombol <strong>Bagikan</strong> lalu pilih <strong>Tambahkan ke Layar Utama / Add to Home Screen</strong></p><div class="install-ios-visual" aria-hidden="true"><span class="install-ios-share-badge">${icon('share')}<span>Bagikan / Share</span></span><span class="install-ios-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v14"/><path d="m6 13 6 6 6-6"/></svg></span></div><form method="dialog"><button class="btn primary install-dialog-ok" type="submit">Mengerti</button></form></div></dialog>
<dialog id="rename-dialog" class="install-dialog" aria-labelledby="rename-title"><div class="toc-head"><div><small>JUDUL TAMPIL</small><h2 id="rename-title">Ubah Judul Tampil</h2><p id="rename-original"></p></div><form method="dialog"><button class="icon" aria-label="Tutup ubah judul">✕</button></form></div><form id="rename-form" class="rename-body"><label for="rename-input" class="rename-label">Judul yang ditampilkan di rak &amp; halaman baca</label><input id="rename-input" class="rename-input" type="text" maxlength="120" autocomplete="off" placeholder="Masukkan judul singkat…"><small id="rename-hint" class="muted">Maksimal 40 karakter agar kartu rak tetap rapi. Nama file asli tetap aman.</small><div class="rename-actions"><button id="rename-reset" class="btn" type="button">Reset Asli</button><button id="rename-save" class="btn primary" type="submit">Simpan</button></div></form></dialog>`;
await import('./app.js');