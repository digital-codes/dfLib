import DataFrame from '../src/DataFrame.js';
import Series from '../src/Series.js';

describe('Series operations', () => {
  const s = new Series([1, 2, 3, 4], 'x');
  const t = new Series([10, 20, 30, 40], 'y');

  it('performs elementwise arithmetic with series and scalars', () => {
    expect(s.add(t).values).toEqual([11, 22, 33, 44]);
    expect(s.add(1).values).toEqual([2, 3, 4, 5]);
    expect(s.sub(t).values).toEqual([-9, -18, -27, -36]);
    expect(s.mul(2).values).toEqual([2, 4, 6, 8]);
    expect(s.div(2).values).toEqual([0.5, 1, 1.5, 2]);
    expect(new Series([2, 3]).pow(2).values).toEqual([4, 9]);
  });

  it('treats nulls as NaN in arithmetic', () => {
    const withNull = new Series([1, null, 3]);
    expect(withNull.add(1).values).toEqual([2, NaN, 4]);
  });

  it('compares values (raw equality, numeric ordering)', () => {
    expect(s.eq(2).values).toEqual([false, true, false, false]);
    expect(new Series(['a', 'b']).eq('b').values).toEqual([false, true]);
    expect(s.ne(2).values).toEqual([true, false, true, true]);
    expect(s.lt(3).values).toEqual([true, true, false, false]);
    expect(s.le(3).values).toEqual([true, true, true, false]);
    expect(s.gt(3).values).toEqual([false, false, false, true]);
    expect(s.ge(3).values).toEqual([false, false, true, true]);
  });

  it('aggregates numerics ignoring nulls', () => {
    expect(t.sum()).toBe(100);
    expect(new Series([1, null, 3]).sum()).toBe(4);
    expect(new Series([]).sum()).toBeNaN();
    expect(t.mean()).toBe(25);
    expect(t.min()).toBe(10);
    expect(t.max()).toBe(40);
  });

  it('maps and applies functions', () => {
    const fmt = s.apply((v) => Number(v).toFixed(1));
    expect(fmt.values).toEqual(['1.0', '2.0', '3.0', '4.0']);
  });

  it('throws on length mismatch', () => {
    expect(() => s.add(new Series([1, 2]))).toThrow();
  });
});

describe('DataFrame constructor variants', () => {
  it('creates an empty frame without arguments', () => {
    const df = new DataFrame();
    expect(df.count()).toBe(0);
    expect(df.columnNames()).toEqual([]);
  });

  it('accepts a column-object', () => {
    const df = new DataFrame({ a: [1, 2], b: ['x', 'y'] });
    expect(df.columnNames()).toEqual(['a', 'b']);
    expect(df.toArray(true)).toEqual([
      ['a', 'b'],
      [1, 'x'],
      [2, 'y'],
    ]);
  });

  it('fills missing keys in a column-object with null', () => {
    const df = new DataFrame({ a: [1, 2, 3], b: [1] });
    expect(df.toArray(false)).toEqual([
      [1, 1],
      [2, null],
      [3, null],
    ]);
  });
});

describe('concat', () => {
  const a = new DataFrame([{ x: 1, y: 'a' }, { x: 2, y: 'b' }]);
  const b = new DataFrame([{ x: 3, z: true }]);

  it('concatenates rows on axis 0 with column union', () => {
    const c = DataFrame.concat({ dfList: [a, b], axis: 0 });
    expect(c.count()).toBe(3);
    expect(c.columnNames()).toEqual(['x', 'y', 'z']);
    expect(c.toArray(false)).toEqual([
      [1, 'a', null],
      [2, 'b', null],
      [3, null, true],
    ]);
  });

  it('stacks columns on axis 1 (frames and series)', () => {
    const df = new DataFrame([{ a: 1 }, { a: 2 }]);
    const s = new Series([9, 8], 's');
    const c = DataFrame.concat({ dfList: [df, s], axis: 1 });
    expect(c.columnNames()).toEqual(['a', 's']);
    expect(c.toArray(false)).toEqual([[1, 9], [2, 8]]);
  });

  it('stacks unnamed series with a generated name', () => {
    const c = DataFrame.concat({ dfList: [new DataFrame([{ a: 1 }]), new Series([5])], axis: 1 });
    expect(c.columnNames()[1]).toBe('s0');
  });

  it('throws on duplicate DataFrame column names on axis 1, renames conflicting series', () => {
    const df = new DataFrame([{ a: 1 }]);
    const dup = new DataFrame([{ b: 9, a: 7 }]);
    expect(() =>
      DataFrame.concat({ dfList: [df, dup], axis: 1 })
    ).toThrow(/duplicate column/);
    const renamed = DataFrame.concat({ dfList: [df, new Series([1], 'a')], axis: 1 });
    expect(renamed.columnNames()).toEqual(['a', 'a_1']);
  });
});

describe('dropNa', () => {
  it('drops columns containing NaN on axis 1 (RealTime parity)', () => {
    const df = new DataFrame([
      { a: 1, b: 2, c: 3 },
      { a: 4, b: null, c: 6 },
    ]);
    const res = df.dropNa({ axis: 1 });
    expect(res.columnNames()).toEqual(['a', 'c']);
    expect(df.columnNames()).toEqual(['a', 'b', 'c']); // not in-place
  });

  it('drops rows containing NaN on axis 0', () => {
    const df = new DataFrame([{ a: 1 }, { a: null }, { a: 3 }]);
    const res = df.dropNa({ axis: 0, inplace: true });
    expect(res.count()).toBe(2);
  });
});

describe('statistics', () => {
  const df = new DataFrame([
    { v: 1 }, { v: 2 }, { v: 3 }, { v: 4 },
  ]);

  it('computes sample std (ddof=1)', () => {
    expect(df.std('v')).toBeCloseTo(1.2909944487358056);
    expect(new DataFrame([{ v: 1 }]).std('v')).toBeNaN();
  });

  it('computes the median', () => {
    expect(df.median('v')).toBe(2.5);
    expect(new DataFrame([{ v: 1 }, { v: 2 }, { v: 9 }]).median('v')).toBe(2);
  });

  it('computes the mode incl. strings', () => {
    expect(df.mode('v')).toBe(1);
    expect(new DataFrame([{ s: 'b' }, { s: 'a' }, { s: 'b' }]).mode('s')).toBe('b');
  });
});

describe('column accessor', () => {
  it('returns a named Series', () => {
    const df = new DataFrame([{ v: 1 }, { v: 2 }]);
    const s = df.column('v');
    expect(s).toBeInstanceOf(Series);
    expect(s.name).toBe('v');
    expect(s.values).toEqual([1, 2]);
  });

  it('throws for unknown columns', () => {
    expect(() => new DataFrame([{ v: 1 }]).column('nope')).toThrow(/does not exist/);
  });
});

describe('join upgrade', () => {
  const left = new DataFrame([
      { k: 1, a: 'l1' }, { k: 2, a: 'l2' }, { k: 4, a: 'l4' },
  ]);
  const right = new DataFrame([
      { k: 2, b: 'r2' }, { k: 3, b: 'r3' },
  ]);

  it('performs an outer join with null-filled misses', () => {
    const j = left.join(right, ['k'], 'outer');
    expect(j.count()).toBe(4);
    const kVals = j.column('k').values;
    expect(kVals).toEqual([1, 2, 4, 3]);
    const r4 = (j.selectRows({ k: 4 }).toArray(false)[0]);
    expect(r4).toEqual([4, 'l4', null]);
  });

  it('keeps left-unmatched rows for outer (key present)', () => {
    const j = left.join(right, ['k'], 'outer');
    const r1 = j.selectRows({ k: 1 }).toArray(false)[0];
    expect(r1).toEqual([1, 'l1', null]);
  });
});
