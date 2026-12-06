import { strToU8, zipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BookFormatError, detectFormat, markdownToHtml, parseDocx, parseEpub, readableContent, sanitizeHtml } from '../../public/formats.js';

const xml = (name: string, text: string) => [name, strToU8(text)] as const;

describe('Format buku lokal', () => {
  beforeAll(() => { Object.assign(globalThis, { JSZip, LENTERA_SKIP_EPUBJS: true }); });
  it('mengenali keenam jenis berkas yang didukung', () => {
    for (const [name, expected] of [['a.pdf', 'pdf'], ['a.txt', 'txt'], ['a.epub', 'epub'], ['a.docx', 'docx'], ['a.md', 'md'], ['a.html', 'html']] as const) {
      expect(detectFormat({ name, type: '' })).toBe(expected);
    }
    expect(detectFormat({ name: 'a.exe', type: '' })).toBeNull();
  });

  it('mempertahankan heading, daftar, dan bold Markdown tanpa menjalankan HTML mentah', () => {
    const html = markdownToHtml('# Algoritma\n\n**Penting**\n\n- Nyalakan\n- Baca\n\n<script>alert(1)</script>');
    expect(html).toContain('<h1>Algoritma</h1>');
    expect(html).toContain('<strong>Penting</strong>');
    expect(html).toContain('<ul><li>Nyalakan</li><li>Baca</li></ul>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('menghapus skrip dan sumber daya jarak jauh dari HTML', () => {
    const html = sanitizeHtml('<h1>Catatan</h1><script>alert(1)</script><p onclick="alert(1)"><strong>Aman</strong></p><img src="https://example.com/x.png">');
    expect(html).toContain('<h1>Catatan</h1>');
    expect(html).toContain('<strong>Aman</strong>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('example.com');
  });

  it('mengubah heading, daftar bullet, dan bold DOCX menjadi HTML bacaan', () => {
    const bytes = zipSync(Object.fromEntries([
      xml('word/document.xml', '<w:document xmlns:w="w"><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Materi</w:t></w:r></w:p><w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Siapkan buku</w:t></w:r></w:p><w:p><w:r><w:t>Paragraf polos</w:t></w:r></w:p></w:body></w:document>'),
      xml('word/numbering.xml', '<w:numbering xmlns:w="w"><w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="2"/></w:num></w:numbering>'),
      xml('docProps/core.xml', '<cp:coreProperties xmlns:cp="cp" xmlns:dc="dc"><dc:title>Materi Informatika</dc:title><dc:creator>Bu Guru</dc:creator></cp:coreProperties>'),
    ]));
    const result = parseDocx(bytes);
    expect(result.title).toBe('Materi Informatika');
    expect(result.author).toBe('Bu Guru');
    expect(result.html).toContain('<h1>Materi</h1>');
    expect(result.html).toContain('<ul><li><strong>Siapkan buku</strong></li></ul>');
  });

  it('membaca judul, penulis, cover, bab, dan daftar isi EPUB', async () => {
    const bytes = zipSync(Object.fromEntries([
      xml('META-INF/container.xml', '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
      xml('OPS/package.opf', '<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="dc"><dc:title>Lentera Digital</dc:title><dc:creator>Rian Sutarsa</dc:creator></metadata><manifest><item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>'),
      ['OPS/cover.png', new Uint8Array([1, 2, 3])],
      xml('OPS/ch1.xhtml', '<html><body><h1>Malam Pertama</h1><p><strong>Nyala.</strong></p></body></html>'),
      xml('OPS/ch2.xhtml', '<html><body><h1>Pagi</h1><p>Terang.</p></body></html>'),
      xml('OPS/nav.xhtml', '<html><body><nav><ol><li><a href="ch1.xhtml">Malam Pertama</a></li><li><a href="ch2.xhtml">Pagi</a></li></ol></nav></body></html>'),
    ]));
    const result = await parseEpub(bytes);
    expect(result.title).toBe('Lentera Digital');
    expect(result.author).toBe('Rian Sutarsa');
    expect(result.cover).toMatch(/^data:image\/png;base64,/);
    expect(result.chapters).toHaveLength(2);
    expect(result.chapters[0]?.html).toContain('<strong>Nyala.</strong>');
    expect(result.toc.map(item => item.title)).toEqual(['Malam Pertama', 'Pagi']);
  });

  it('memberikan error yang jelas untuk arsip EPUB rusak', async () => {
    await expect(parseEpub(new Uint8Array([1, 2, 3]))).rejects.toThrow(BookFormatError);
    await expect(parseEpub(new Uint8Array([0x50, 0x4b, 9, 9, 1]))).rejects.toThrow('File ini bukan EPUB yang valid');
  });

  it('membaca EPUB tanpa container.xml standar lewat berkas .opf dan path beda huruf', async () => {
    const bytes = zipSync(Object.fromEntries([
      xml('Book/Content.OPF', '<package><metadata xmlns:dc="dc"><dc:title>Kick Andy</dc:title><dc:creator>Andy F. Noya</dc:creator></metadata><manifest><item id="c1" href="Text/Ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>'),
      xml('book/text/ch1.xhtml', '<html><body><h1>Satu</h1><p>Isi</p></body></html>'),
    ]));
    const result = await parseEpub(bytes);
    expect(result.title).toBe('Kick Andy');
    expect(result.author).toBe('Andy F. Noya');
    expect(result.chapters).toHaveLength(1);
  });

  it('memakai container.xml di folder lain dengan huruf besar', async () => {
    const bytes = zipSync(Object.fromEntries([
      xml('x/meta-inf/CONTAINER.XML', '<container><rootfiles><rootfile full-path="OEBPS/p.opf"/></rootfiles></container>'),
      xml('OEBPS/p.opf', '<package><metadata xmlns:dc="dc"><dc:title>Gutenberg</dc:title></metadata><manifest><item id="a" href="a.html" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>'),
      xml('OEBPS/a.html', '<html><body><p>Halo</p></body></html>'),
    ]));
    expect((await parseEpub(bytes)).title).toBe('Gutenberg');
  });

  it('membuka pg5000.epub asli dari Gutenberg beserta gambar sampul SVG', async () => {
    const result = await parseEpub(readFileSync('src/test/fixtures/pg5000.epub'));
    expect(result.title).toMatch(/Leonardo/);
    expect(result.chapters.length).toBeGreaterThan(5);
    expect(result.chapters[0]?.html).toContain('data:image/png;base64,');
    expect(result.toc).toHaveLength(6);
  });

  it('membuka pg5000.epub lewat jalur epub.js sesungguhnya tanpa unhandled rejection', async () => {
    (globalThis as Record<string, unknown>).JSZip = JSZip;
    new Function('exports', 'module', readFileSync('public/vendor/epub.min.js', 'utf8'))(undefined, undefined);
    const prevSkip = (globalThis as Record<string, unknown>).LENTERA_SKIP_EPUBJS;
    (globalThis as Record<string, unknown>).LENTERA_SKIP_EPUBJS = false;
    const debugSpy = vi.spyOn(console, 'debug');
    try {
      const result = await parseEpub(readFileSync('src/test/fixtures/pg5000.epub'));
      expect(result.title).toMatch(/Leonardo/);
      expect(result.chapters.length).toBeGreaterThan(5);
      expect(result.chapters[0]?.html).toContain('data:image/png;base64,');
      expect(result.toc).toHaveLength(6);
      expect(debugSpy).toHaveBeenCalledWith('[Lentera EPUB] Dibuka dengan epub.js:', expect.any(String), expect.any(Number), 'bab');
    } finally {
      debugSpy.mockRestore();
      (globalThis as Record<string, unknown>).LENTERA_SKIP_EPUBJS = prevSkip;
    }
  });

  it('tetap membuka EPUB bila toc.ncx mengandung BOM dan karakter & tak ter-escape', async () => {
    const bytes = zipSync(Object.fromEntries([
      xml('META-INF/container.xml', '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>'),
      xml('OEBPS/content.opf', '<package><metadata xmlns:dc="dc"><dc:title>Catatan & Riset</dc:title></metadata><manifest><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/></manifest><spine toc="ncx"><itemref idref="c1"/></spine></package>'),
      xml('OEBPS/ch1.xhtml', '<html><body><h1>Bab 1 & 2</h1><p>Isi aman.</p></body></html>'),
      xml('OEBPS/toc.ncx', '\uFEFF<ncx><navMap><navPoint id="n1"><navLabel><text>Bab 1 & 2</text></navLabel><content src="ch1.xhtml"/></navPoint></navMap></ncx>'),
    ]));
    const result = await parseEpub(bytes);
    expect(result.title).toBe('Catatan & Riset');
    expect(result.chapters).toHaveLength(1);
    expect(result.toc[0]?.title).toBe('Bab 1 & 2');
  });

  it('menolak EPUB ber-DRM tetapi tetap membuka EPUB dengan font obfuscation', async () => {
    const drmBytes = zipSync(Object.fromEntries([
      xml('META-INF/encryption.xml', '<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#"><EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/><CipherData><CipherReference URI="OEBPS/ch1.xhtml"/></CipherData></EncryptedData></encryption>'),
      xml('META-INF/container.xml', '<container><rootfiles><rootfile full-path="OEBPS/p.opf"/></rootfiles></container>'),
      xml('OEBPS/p.opf', '<package><metadata xmlns:dc="dc"><dc:title>DRM Book</dc:title></metadata><manifest><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>'),
      xml('OEBPS/ch1.xhtml', '<html><body><p>Encrypted</p></body></html>'),
    ]));
    await expect(parseEpub(drmBytes)).rejects.toThrow(/DRM/);

    const fontObfuscatedBytes = zipSync(Object.fromEntries([
      xml('META-INF/encryption.xml', '<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><EncryptedData xmlns="http://www.w3.org/2001/04/xmlenc#"><EncryptionMethod Algorithm="http://www.idpf.org/2008/embedding"/><CipherData><CipherReference URI="OEBPS/fonts/book.ttf"/></CipherData></EncryptedData></encryption>'),
      xml('META-INF/container.xml', '<container><rootfiles><rootfile full-path="OEBPS/p.opf"/></rootfiles></container>'),
      xml('OEBPS/p.opf', '<package><metadata xmlns:dc="dc"><dc:title>Font Obfuscated</dc:title></metadata><manifest><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>'),
      xml('OEBPS/ch1.xhtml', '<html><body><p>Dapat dibaca.</p></body></html>'),
    ]));
    const ok = await parseEpub(fontObfuscatedBytes);
    expect(ok.title).toBe('Font Obfuscated');
    expect(ok.chapters).toHaveLength(1);
  });

  it('menangani TOC beda huruf dan menulis ulang tautan internal antar bab tanpa href', async () => {
    const bytes = zipSync(Object.fromEntries([
      xml('META-INF/container.xml', '<container><rootfiles><rootfile full-path="OEBPS/p.opf"/></rootfiles></container>'),
      xml('OEBPS/p.opf', '<package><metadata xmlns:dc="dc"><dc:title>Tautan Internal</dc:title></metadata><manifest><item id="c1" href="Text/Ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="Text/Ch2.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>'),
      xml('OEBPS/text/ch1.xhtml', '<html><body><p><a href="Ch2.xhtml#catatan">Lihat catatan</a></p></body></html>'),
      xml('OEBPS/text/ch2.xhtml', '<html><body><p id="catatan">Catatan kaki</p></body></html>'),
      xml('OEBPS/nav.xhtml', '<html><body><nav epub:type="toc"><ol><li><a href="text/ch1.xhtml">Bab Satu</a></li><li><a href="TEXT/CH2.xhtml#catatan">Bab Dua</a></li></ol></nav></body></html>'),
    ]));
    const result = await parseEpub(bytes);
    expect(result.toc).toEqual([
      { index: 0, title: 'Bab Satu' },
      { index: 1, title: 'Bab Dua', hash: 'catatan' },
    ]);
    expect(result.chapters[0]?.html).toContain('data-epub-chapter="1"');
    expect(result.chapters[0]?.html).toContain('data-epub-hash="catatan"');
    expect(result.chapters[0]?.html).not.toContain('href=');
  });

  it('readableContent menerima Blob, ArrayBuffer, maupun Uint8Array dan detectFormat aman untuk MIME tak lengkap', async () => {
    expect(detectFormat({ name: 'readme', type: undefined as unknown as string })).toBeNull();
    expect(detectFormat({ name: 'buku', type: 'application/epub' })).toBe('epub');
    const bytes = zipSync(Object.fromEntries([
      xml('META-INF/container.xml', '<container><rootfiles><rootfile full-path="p.opf"/></rootfiles></container>'),
      xml('p.opf', '<package><metadata xmlns:dc="dc"><dc:title>Uji Input</dc:title></metadata><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>'),
      xml('c1.xhtml', '<html><body><p>Halo</p></body></html>'),
    ]));
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    expect((await readableContent({ type: 'epub' }, bytes)).title).toBe('Uji Input');
    expect((await readableContent({ type: 'epub' }, ab)).title).toBe('Uji Input');
    expect((await readableContent({ type: 'epub' }, new Blob([bytes]))).title).toBe('Uji Input');
  });
});
