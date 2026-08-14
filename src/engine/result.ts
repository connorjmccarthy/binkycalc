/**
 * Helpers for building CalcResult envelopes.
 *
 * Every calculator in the engine returns a CalcResult so that the UI can render
 * the working, the warnings and the citations uniformly, and so that no screen
 * can accidentally show a bare number (brief §9, §14).
 */

import type {
  CalcResult,
  CalcStep,
  DatasetStatus,
  Severity,
  StandardRef,
  Warning,
} from './types';
import { dedupeRefs } from './standards';

const STATUS_RANK: Record<DatasetStatus, number> = {
  verified: 0,
  derived: 1,
  illustrative: 2,
  unverified: 3,
};

/** Returns the least trustworthy of the given dataset statuses. */
export function worstStatus(...statuses: DatasetStatus[]): DatasetStatus {
  let worst: DatasetStatus = 'verified';
  for (const s of statuses) {
    if (STATUS_RANK[s] > STATUS_RANK[worst]) worst = s;
  }
  return worst;
}

export class ResultBuilder<T> {
  private steps: CalcStep[] = [];
  private warnings: Warning[] = [];
  private assumptions: string[] = [];
  private references: StandardRef[] = [];
  private errors: string[] = [];
  private status: DatasetStatus = 'verified';

  step(label: string, value?: string, expression?: string, note?: string): this {
    this.steps.push({ label, value, expression, note });
    return this;
  }

  /** Adds a step only when `condition` holds. Keeps call sites flat. */
  stepIf(condition: boolean, label: string, value?: string, expression?: string): this {
    if (condition) this.step(label, value, expression);
    return this;
  }

  warn(
    severity: Severity,
    code: string,
    title: string,
    detail: string,
    r?: StandardRef,
  ): this {
    this.warnings.push({ severity, code, title, detail, ref: r });
    if (r) this.references.push(r);
    return this;
  }

  assume(text: string): this {
    if (!this.assumptions.includes(text)) this.assumptions.push(text);
    return this;
  }

  cite(...refs: (StandardRef | undefined)[]): this {
    for (const r of refs) if (r) this.references.push(r);
    return this;
  }

  /** Records the provenance of a dataset that was consulted. */
  touched(status: DatasetStatus): this {
    this.status = worstStatus(this.status, status);
    return this;
  }

  error(message: string): this {
    this.errors.push(message);
    return this;
  }

  get hasErrors(): boolean {
    return this.errors.length > 0;
  }

  /** True when any warning is a hard compliance failure. */
  get hasFailure(): boolean {
    return this.warnings.some((w) => w.severity === 'fail');
  }

  ok(value: T): CalcResult<T> {
    return this.finish(true, value);
  }

  fail(message?: string): CalcResult<T> {
    if (message) this.error(message);
    return this.finish(false, undefined);
  }

  /** Returns ok(value) unless an error was recorded, in which case fail(). */
  build(value: T): CalcResult<T> {
    return this.hasErrors ? this.finish(false, undefined) : this.ok(value);
  }

  private finish(ok: boolean, value?: T): CalcResult<T> {
    return {
      ok,
      value,
      steps: this.steps,
      warnings: this.warnings,
      assumptions: this.assumptions,
      references: dedupeRefs(this.references),
      dataStatus: this.status,
      errors: this.errors,
    };
  }
}

export function builder<T>(): ResultBuilder<T> {
  return new ResultBuilder<T>();
}

/** Convenience for input validation failures. */
export function invalid<T>(...messages: string[]): CalcResult<T> {
  const b = builder<T>();
  for (const m of messages) b.error(m);
  return b.fail();
}
