/** Which hourly wage an extra allowance is paid on. */
export type ExtraPayBase = "minimum" | "worker";

/**
 * One kind of 추가 수당: work that is paid at a multiple of an hourly wage,
 * for example 공휴일 at 1.5 times the minimum wage.
 */
export interface ExtraPayItem {
  /** stable key, also used as a Firebase key: letters and digits only */
  id: string;
  name: string;
  /** the full multiplier, for example 1.5. Only the part above 1 is added, see lib/wage.ts */
  rate: number;
  base: ExtraPayBase;
}
