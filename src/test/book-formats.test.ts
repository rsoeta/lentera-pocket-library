import { strToU8, zipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { beforeAll, describe, expect, it } from 'vitest';
import { BookFormatError, detectFormat, markdownToHtml, parseDocx, parseEpub, sanitizeHtml } from '../../public/formats.js';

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

  it('membuka pg5000.epub asli dari Gutenberg', async () => {
    const result = await parseEpub(readFileSync('src/test/fixtures/pg5000.epub'));
    expect(result.title).toMatch(/Leonardo/);
    expect(result.chapters.length).toBeGreaterThan(5);
  });
});
