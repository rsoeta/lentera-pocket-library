import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  countFavoriteBooks,
  isFavoriteBook,
  matchesFilter,
  toggleBookFavorite,
} from '../../public/activity.js';

describe('Fitur Favorit Lentera', () => {
  it('membaca status favorit dari isFavorite maupun field legacy favorite', () => {
    expect(isFavoriteBook(null)).toBe(false);
    expect(isFavoriteBook({})).toBe(false);
    expect(isFavoriteBook({ favorite: true })).toBe(true);
    expect(isFavoriteBook({ isFavorite: true })).toBe(true);
    expect(isFavoriteBook({ favorite: true, isFavorite: false })).toBe(false);
    expect(isFavoriteBook({ favorite: false, isFavorite: true })).toBe(true);
  });

  it('toggle ON/OFF untuk Atomic Habits dan Sebuah Seni untuk Bersikap Bodo Amat menjaga isFavorite dan favorite sinkron', () => {
    const atomic = { id: 'b1', title: 'Atomic Habits', favorite: false, progress: 0.4 };
    const seni = { id: 'b2', title: 'Sebuah Seni untuk Bersikap Bodo Amat', favorite: false, progress: 0.2 };
    const rumi = { id: 'b3', title: 'Rumi', favorite: true, progress: 1 };

    let shelf = [atomic, seni, rumi];
    expect(countFavoriteBooks([atomic, seni])).toBe(0);

    // 1. Toggle ON Atomic Habits -> Favorit (1)
    const atomicFav = toggleBookFavorite(atomic);
    expect(atomicFav.isFavorite).toBe(true);
    expect(atomicFav.favorite).toBe(true);
    shelf = [atomicFav, seni];
    expect(countFavoriteBooks(shelf)).toBe(1);
    expect(shelf.filter(b => matchesFilter(b, 'favorite')).map(b => b.title)).toEqual(['Atomic Habits']);

    // 2. Toggle ON Sebuah Seni untuk Bersikap Bodo Amat -> Favorit (2)
    const seniFav = toggleBookFavorite(seni);
    expect(seniFav.isFavorite).toBe(true);
    expect(seniFav.favorite).toBe(true);
    shelf = [atomicFav, seniFav];
    expect(countFavoriteBooks(shelf)).toBe(2);
    expect(shelf.filter(b => matchesFilter(b, 'favorite')).map(b => b.title)).toEqual([
      'Atomic Habits',
      'Sebuah Seni untuk Bersikap Bodo Amat',
    ]);

    // 3. Toggle OFF Atomic Habits -> Favorit (1)
    const atomicUnfav = toggleBookFavorite(atomicFav);
    expect(atomicUnfav.isFavorite).toBe(false);
    expect(atomicUnfav.favorite).toBe(false);
    shelf = [atomicUnfav, seniFav];
    expect(countFavoriteBooks(shelf)).toBe(1);
    expect(shelf.filter(b => matchesFilter(b, 'favorite')).map(b => b.title)).toEqual([
      'Sebuah Seni untuk Bersikap Bodo Amat',
    ]);

    // 4. Toggle OFF record legacy { favorite: true } tanpa isFavorite
    const rumiUnfav = toggleBookFavorite(rumi);
    expect(rumiUnfav.isFavorite).toBe(false);
    expect(rumiUnfav.favorite).toBe(false);
    expect(isFavoriteBook(rumiUnfav)).toBe(false);
    expect(countFavoriteBooks([atomicUnfav, rumiUnfav])).toBe(0);
  });

  it('tidak merusak filter all, finished, dan unfinished', () => {
    const library = [
      { id: '1', title: 'Atomic Habits', isFavorite: true, favorite: true, progress: 0.4 },
      { id: '2', title: 'Sebuah Seni untuk Bersikap Bodo Amat', isFavorite: false, favorite: false, progress: 1 },
      { id: '3', title: 'Rumi', isFavorite: false, favorite: false, progress: 0.2 },
    ];

    expect(library.filter(b => matchesFilter(b, 'all'))).toHaveLength(3);
    expect(library.filter(b => matchesFilter(b, 'favorite')).map(b => b.id)).toEqual(['1']);
    expect(library.filter(b => matchesFilter(b, 'finished')).map(b => b.id)).toEqual(['2']);
    expect(library.filter(b => matchesFilter(b, 'unfinished')).map(b => b.id)).toEqual(['1', '3']);
  });

  it('shell.js menampilkan label awal Favorit (0) pada filter rak', () => {
    const shellJs = readFileSync(resolve(process.cwd(), 'public/shell.js'), 'utf8');
    expect(shellJs).toContain('<button data-filter="favorite" aria-pressed="false">Favorit (0)</button>');
  });

  it('app.js memakai live books state, cardCache sync, putBook, dan counter Favorit (N) tanpa mutasi objek basi', () => {
    const appJs = readFileSync(resolve(process.cwd(), 'public/app.js'), 'utf8');

    expect(appJs).toContain('function getLiveBook(bookId, fallback = null)');
    expect(appJs).toContain('isFavoriteBook(b) ? 1 : 0');
    expect(appJs).toContain('function updateShelfFilterCounts()');
    expect(appJs).toContain('const nextLabel = `Favorit (${favCount})`;');
    expect(appJs).toContain('const prevBook = getLiveBook(bookId, b);');
    expect(appJs).toContain('const updated = toggleBookFavorite(prevBook);');
    expect(appJs).toContain('books = books.map(item => (item.id === bookId ? updated : item));');
    expect(appJs).toContain('if (cached) cached.key = cardSignature(updated, Boolean(cached.last));');
    expect(appJs).toContain('await putBook(updated);');
    expect(appJs).toContain("if (filter === 'favorite' || view === 'favorite')");
    expect(appJs).toContain("if (filter === 'favorite' && selectedCategory !== 'Semua')");
    expect(appJs).toContain("if (view === 'favorite' && selectedCategory !== 'Semua')");
    expect(appJs).toContain('const live = getLiveBook(book.id, book);');
    expect(appJs).toContain('const live = getLiveBook(b.id, b);');
  });
});
