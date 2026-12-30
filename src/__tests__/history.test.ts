import { describe, expect, it } from 'vitest';
import { pushHistory, redoHistory, undoHistory } from '@/store/useStudioStore';

describe('Studio undo/redo history', () => {
  it('supports push, undo, redo, and clears future on new branch', () => {
    const s0 = { past: [], present: 1, future: [] };
    const s1 = pushHistory(s0, 2);
    const s2 = pushHistory(s1, 3);

    expect(s2.present).toBe(3);
    expect(s2.past).toEqual([1, 2]);

    const u1 = undoHistory(s2);
    expect(u1.present).toBe(2);
    expect(u1.future).toEqual([3]);

    const r1 = redoHistory(u1);
    expect(r1.present).toBe(3);
    expect(r1.future).toEqual([]);

    const branched = pushHistory(u1, 99);
    expect(branched.present).toBe(99);
    expect(branched.future).toEqual([]);
  });

  it('handles undo/redo boundaries safely', () => {
    const base = { past: [], present: 42, future: [] };
    expect(undoHistory(base)).toEqual(base);
    expect(redoHistory(base)).toEqual(base);
  });
});
