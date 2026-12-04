/**
 * Rules for the keyboard flow of a time field (hours : minutes).
 *
 * A time field is two small inputs. These rules decide when the cursor may
 * jump forward by itself, so a whole month can be typed as one run of digits.
 */

export type TimeSegment = "hour" | "minute";

export interface SegmentState {
  segment: TimeSegment;
  /** digits typed so far in this segment */
  digits: string;
  /** 2 for a weekly total, 3 for the monthly day or night total */
  maxHourDigits: number;
}

/** The original time dialog accepted minutes from 0 to 60. */
export const MAX_MINUTE = 60;

export const isMinuteValid = (digits: string): boolean =>
  digits === "" || +digits <= MAX_MINUTE;

/**
 * Should the cursor move on right after this keystroke?
 *
 * Default rule: a segment is finished when it is full. Hours are full at
 * `maxHourDigits` digits, minutes at 2 digits. A shorter hour (for example
 * "8") is finished by pressing Enter or Tab; the tips teach typing it in full ("08").
 */
export function isSegmentComplete({ segment, digits, maxHourDigits }: SegmentState): boolean {
  if (segment === "minute") return digits.length === 2;
  return digits.length === maxHourDigits;
}
