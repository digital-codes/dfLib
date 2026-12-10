// src/Series.ts

/**
 * A one-dimensional value holder, the result of DataFrame.column(col).
 * Provides the arithmetic, comparison and aggregation operations the
 * datencafe nodes need (ported from danfojs Series semantics).
 */
export class Series {
  values: any[];
  name?: string;

  constructor(values: any[], name?: string) {
    this.values = values;
    this.name = name;
  }

  private numeric(): number[] {
    return this.values.filter(
      (v): v is number => typeof v === "number" && !isNaN(v)
    );
  }

  private static toValues(other: any): any[] {
    if (other instanceof Series) return other.values;
    if (Array.isArray(other)) return other;
    return null as unknown as any[];
  }

  private binop(fn: (a: number | any, b: number | any) => any, other: any): Series {
    const vals = Series.toValues(other);
    if (vals) {
      if (vals.length !== this.values.length) {
        throw new Error("Series length mismatch in binary operation");
      }
      return new Series(
        this.values.map((a, i) => fn(a, vals[i])),
        this.name
      );
    }
    // scalar broadcast
    return new Series(this.values.map((a) => fn(a, other)), this.name);
  }

  private static primal(a: any): number {
    return typeof a === "number" ? a : NaN;
  }

  add(other: number | Series | any[]): Series {
    return this.binop((a, b) => Series.primal(a) + Series.primal(b), other);
  }

  sub(other: number | Series | any[]): Series {
    return this.binop((a, b) => Series.primal(a) - Series.primal(b), other);
  }

  mul(other: number | Series | any[]): Series {
    return this.binop((a, b) => Series.primal(a) * Series.primal(b), other);
  }

  div(other: number | Series | any[]): Series {
    return this.binop((a, b) => Series.primal(a) / Series.primal(b), other);
  }

  pow(other: number | Series | any[]): Series {
    return this.binop((a, b) => Math.pow(Series.primal(a), Series.primal(b)), other);
  }

  private compare(fn: (a: number, b: number) => boolean, other: any): Series {
    return this.binop(
      (a, b) => fn(Series.primal(a), Series.primal(b)),
      other
    );
  }

  eq(other: number | Series | any[]): Series {
    // raw comparison: works for strings and numbers alike
    return this.binop((a, b) => a === b, other);
  }

  ne(other: number | Series | any[]): Series {
    return this.binop((a, b) => a !== b, other);
  }

  lt(other: number | Series | any[]): Series {
    return this.compare((a, b) => a < b, other);
  }

  le(other: number | Series | any[]): Series {
    return this.compare((a, b) => a <= b, other);
  }

  gt(other: number | Series | any[]): Series {
    return this.compare((a, b) => a > b, other);
  }

  ge(other: number | Series | any[]): Series {
    return this.compare((a, b) => a >= b, other);
  }

  sum(): number {
    const vals = this.numeric();
    return vals.length === 0 ? NaN : vals.reduce((acc, v) => acc + v, 0);
  }

  mean(): number {
    const vals = this.numeric();
    return vals.length === 0 ? NaN : this.sum() / vals.length;
  }

  min(): number {
    const vals = this.numeric();
    return vals.length === 0 ? NaN : Math.min(...vals);
  }

  max(): number {
    const vals = this.numeric();
    return vals.length === 0 ? NaN : Math.max(...vals);
  }

  map(fn: (value: any, index: number) => any): Series {
    return new Series(this.values.map(fn), this.name);
  }

  apply(fn: (value: any, index: number) => any): Series {
    return this.map(fn);
  }

  /**
   * Boolean Series of rows where the comparison holds (used by query-style
   * row filtering in the data engine).
   */
  static isTruthy(s: Series): boolean[] {
    return s.values.map((v) => Boolean(v));
  }
}

export default Series;
