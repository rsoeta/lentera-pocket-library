import { describe, expect, it } from 'vitest';
import { applyActivity, createReadingClock, dayKey, emptyActivity, isFinished, matchesFilter, summarizeActivity } from '../../public/activity.js';

describe('Statistik baca offline', () => {
  it('menghitung waktu aktif dan berhenti saat pembaca keluar atau HP terkunci', () => {
    let now = 0; const events: { start?: number; end?: number }[] = [];
    const clock = createReadingClock(event => events.push(event), () => now);
    clock.resume(); now = 10000; clock.flush(); now = 15000; clock.pause(); now = 75000; clock.flush();
    expect(events.reduce((sum, e) => sum + (e.end ?? 0) - (e.start ?? 0), 0)).toBe(15000);
    clock.resume(); now = 80000; clock.pause();
    expect(events.reduce((sum, e) => sum + (e.end ?? 0) - (e.start ?? 0), 0)).toBe(20000);
  });
  it('tidak menghitung jeda panjang ketika perangkat tertidur', () => {
    let now = 0, ms = 0; const clock = createReadingClock(e => { ms += (e.end ?? 0) - (e.start ?? 0); }, () => now);
    clock.resume(); now = 600000; clock.flush(); expect(ms).toBe(0);
  });
  it('menghitung halaman PDF dan bab EPUB unik, bukan buka ulang', () => {
    let state = emptyActivity();
    for (const unit of [1, 2, 2]) state = applyActivity(state, { bookId: 'pdf', unit });
    for (const unit of [0, 1, 0]) state = applyActivity(state, { bookId: 'epub', unit });
    expect(summarizeActivity(state).pages).toBe(4);
  });
  it('buku selesai ketika progres mencapai 100 persen', () => {
    expect(isFinished({ progress: .99 })).toBe(false); expect(isFinished({ progress: 1 })).toBe(true);
    let state = applyActivity(emptyActivity(), { bookId: 'b', finished: true });
    state = applyActivity(state, { bookId: 'b', finished: true }); expect(summarizeActivity(state).finished).toBe(1);
  });
  it('menghasilkan streak tiga hari, tujuh hari grafik, dan total jam', () => {
    const today = new Date(2026, 11, 6, 12).getTime(); let state = emptyActivity();
    for (let i = 0; i < 3; i++) { const date = new Date(today); date.setDate(date.getDate() - i); state = applyActivity(state, { opened: true, now: date.getTime(), start: date.getTime(), end: date.getTime() + 1200000 }); }
    const result = summarizeActivity(state, today); expect(result.streak).toBe(3); expect(result.hours).toBe(1); expect(result.days).toHaveLength(7);
    expect(result.days[6]?.key).toBe(dayKey(today)); expect(result.days[6]?.minutes).toBe(20);
    expect(result.days[6]?.label).toBe('Min');
  });
  it('membagi waktu yang melintasi tengah malam ke hari masing-masing', () => {
    const start = new Date(2026, 11, 5, 23, 59, 50).getTime(); const end = new Date(2026, 11, 6, 0, 0, 10).getTime();
    const state = applyActivity(emptyActivity(), { start, end });
    expect(state.days['2026-12-05']?.ms).toBe(10000); expect(state.days['2026-12-06']?.ms).toBe(10000);
  });
  it('filter favorit, selesai, dan belum selesai sesuai status buku', () => {
    expect(matchesFilter({ favorite: true, progress: .5 }, 'favorite')).toBe(true);
    expect(matchesFilter({ favorite: false }, 'favorite')).toBe(false);
    expect(matchesFilter({ progress: 1 }, 'finished')).toBe(true);
    expect(matchesFilter({ progress: 1 }, 'unfinished')).toBe(false);
    expect(matchesFilter({ progress: .9 }, 'unfinished')).toBe(true);
  });
});