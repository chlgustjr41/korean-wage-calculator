import * as React from "react";
import { cn } from "src/lib/utils";
import { toTimeString } from "../../lib/wage";
import { isMinuteValid, isSegmentComplete } from "../../lib/timeEntryRules";
import { NO_AUTOFILL } from "./noAutofill";

export type TimeFieldTone = "week" | "day" | "night" | "holiday";

interface TimeFieldProps {
  id: string;
  label: string;
  /** shown after the label and never cut short, for example "×1.5" */
  labelSuffix?: string;
  /**
   * a small note beside the label that takes no room, for example "×1.5":
   * the label stays in the middle of the field and the note hangs to its right
   */
  labelAside?: string;
  /** stored value: "" or "HH:MM" */
  value: string;
  maxHourDigits?: number;
  tone?: TimeFieldTone;
  /** short note under the field, for example "주휴" */
  note?: string;
  /** keep a line under the field for the note; without it, only an error shows there, over what is below */
  reserveNote?: boolean;
  /** the value takes part in a total that is wrong */
  error?: boolean;
  onCommit(value: string): void;
  /** move the cursor to the field after / before this one */
  onNext(): void;
  onPrev(): void;
  /** Space: leave this person for the next one (1), or with Shift for the one before (-1) */
  onSkipWorker?(direction: 1 | -1): void;
  /** the hour input, so the panel can send the cursor here */
  hourRef?: (el: HTMLInputElement | null) => void;
}

const toneClass: Record<TimeFieldTone, string> = {
  week: "bg-white",
  day: "bg-[#FFF8E6]",
  night: "bg-[#E9EBFA]",
  holiday: "bg-white border-dashed",
};

const splitValue = (value: string): [string, string] => {
  if (!value) return ["", ""];
  const [hour, minute] = value.split(":");
  return [String(+hour), minute ?? "00"];
};

const digitsOnly = (text: string, max: number) => text.replace(/\D/g, "").slice(0, max);

/**
 * One time value typed as hours and minutes.
 * The cursor jumps from hours to minutes, and from minutes to the next field,
 * as soon as a segment is complete, so a row of fields is typed as one run of digits.
 */
export const TimeField: React.FC<TimeFieldProps> = ({
  id,
  label,
  labelSuffix,
  labelAside,
  value,
  maxHourDigits = 2,
  tone = "week",
  note,
  reserveNote = true,
  error = false,
  onCommit,
  onNext,
  onPrev,
  onSkipWorker,
  hourRef,
}) => {
  const [initialHour, initialMinute] = splitValue(value);
  const [hour, setHourState] = React.useState(initialHour);
  const [minute, setMinuteState] = React.useState(initialMinute);
  // The newest digits, readable inside handlers that run before the next render (blur during a cursor jump).
  const draft = React.useRef({ hour: initialHour, minute: initialMinute });
  const setHour = (next: string) => {
    draft.current.hour = next;
    setHourState(next);
  };
  const setMinute = (next: string) => {
    draft.current.minute = next;
    setMinuteState(next);
  };
  const [invalid, setInvalid] = React.useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const hourInput = React.useRef<HTMLInputElement | null>(null);
  const minuteInput = React.useRef<HTMLInputElement>(null);
  const committed = React.useRef(value);

  // Follow the saved value when it changes from outside (reset, another worker).
  React.useEffect(() => {
    committed.current = value;
    const [h, m] = splitValue(value);
    setHour(h);
    setMinute(m);
    setInvalid(false);
  }, [value]);

  const commit = (): boolean => {
    const { hour: h, minute: m } = draft.current;
    if (!isMinuteValid(m)) {
      setInvalid(true);
      return false;
    }
    setInvalid(false);
    const next = h === "" && m === "" ? "" : toTimeString(+h || 0, +m || 0);
    if (next !== committed.current) {
      committed.current = next;
      onCommit(next);
    } else {
      // Show the tidy form again, for example "8" + "" becomes 8:00.
      const [sh, sm] = splitValue(next);
      setHour(sh);
      setMinute(sm);
    }
    return true;
  };

  const onHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // One keystroke normally, but a paste or a fast scanner can deliver "1630" or "16:30" at once:
    // whatever does not fit in the hours carries over into the minutes.
    const [head, ...tail] = e.target.value.split(/[:.,]/);
    const all = head.replace(/\D/g, "");
    const digits = all.slice(0, maxHourDigits);
    const carried = digitsOnly(tail.length ? tail.join("") : all.slice(maxHourDigits), 2);
    setHour(digits);
    if (carried || tail.length) {
      setMinute(carried);
      setInvalid(!isMinuteValid(carried));
      minuteInput.current?.focus();
      if (isSegmentComplete({ segment: "minute", digits: carried, maxHourDigits }) && commit()) onNext();
      return;
    }
    if (isSegmentComplete({ segment: "hour", digits, maxHourDigits })) minuteInput.current?.focus();
  };

  const onMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = digitsOnly(e.target.value, 2);
    setMinute(digits);
    setInvalid(!isMinuteValid(digits));
    if (isSegmentComplete({ segment: "minute", digits, maxHourDigits }) && commit()) onNext();
  };

  const onKeyDown = (segment: "hour" | "minute") => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === " ") {
      // Space leaves the whole person: what is typed here is kept first, then on to the next one
      // (with Shift, back to the one before). A wrong minute stays to be fixed.
      e.preventDefault();
      if (commit()) onSkipWorker?.(e.shiftKey ? -1 : 1);
      return;
    }
    if (e.key === "Enter") {
      // Enter finishes a field that is not full, for example "8" becomes 8:00.
      e.preventDefault();
      if (commit()) onNext();
      return;
    }
    if (segment === "hour" && (e.key === ":" || e.key === "." || e.key === ",")) {
      e.preventDefault();
      minuteInput.current?.focus();
      return;
    }
    if (segment === "hour" && e.key === "ArrowRight" && e.currentTarget.selectionStart === hour.length) {
      e.preventDefault();
      minuteInput.current?.focus();
      return;
    }
    if (segment === "minute" && (e.key === "Backspace" || e.key === "ArrowLeft") && minute === "") {
      e.preventDefault();
      hourInput.current?.focus();
    }
  };

  const onBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (wrapperRef.current?.contains(e.relatedTarget as Node)) return;
    if (!commit()) {
      // Leave no half-typed, invalid value behind.
      const [h, m] = splitValue(committed.current);
      setHour(h);
      setMinute(m);
      setInvalid(false);
    }
  };

  const fullLabel = [label, labelSuffix, labelAside].filter(Boolean).join(" ");

  const inputClass =
    "h-full min-w-0 bg-transparent text-center text-[16px] outline-none placeholder:text-[#6B7770]";

  const field = (
      <div
        ref={wrapperRef}
        onBlur={onBlur}
        className={cn(
          "flex items-center justify-center rounded-md border border-[#8A968E] px-1 transition-shadow duration-150",
          "h-11 lg:h-9",
          "focus-within:border-[#0B6B25] focus-within:ring-2 focus-within:ring-[#0B6B25]",
          toneClass[tone],
          error && "border-solid border-[#B42318] bg-[#FDECEA] ring-1 ring-[#B42318]",
          invalid && "ws-shake border-[#B42318] ring-2 ring-[#B42318]"
        )}
      >
        <input
          {...NO_AUTOFILL}
          id={id}
          ref={(el) => {
            hourInput.current = el;
            hourRef?.(el);
          }}
          className={cn(inputClass, "w-[3ch] flex-1 text-right")}
          inputMode="decimal"
          enterKeyHint="next"
          // As many zeros as the hours take, so the field itself shows how many digits to type.
          placeholder={"0".repeat(maxHourDigits)}
          aria-label={`${fullLabel} 시간`}
          value={hour}
          onChange={onHourChange}
          onKeyDown={onKeyDown("hour")}
          onFocus={(e) => e.target.select()}
        />
        <span aria-hidden="true" className="px-0.5 text-[#3D4943]">
          :
        </span>
        <input
          {...NO_AUTOFILL}
          ref={minuteInput}
          className={cn(inputClass, "w-[2ch] flex-1 text-left")}
          inputMode="numeric"
          enterKeyHint="next"
          placeholder="00"
          aria-label={`${fullLabel} 분`}
          aria-invalid={invalid}
          // Tab skips a whole field; minutes are reached by typing.
          tabIndex={-1}
          value={minute}
          onChange={onMinuteChange}
          onKeyDown={onKeyDown("minute")}
          onFocus={(e) => e.target.select()}
        />
      </div>
  );

  return (
    <div className="relative flex min-w-0 flex-col gap-0.5">
      <label
        htmlFor={id}
        title={fullLabel}
        className="flex min-w-0 justify-center gap-1 text-xs font-medium leading-4 text-[#3D4943]"
      >
        <span className="relative flex min-w-0">
          <span className="truncate">{label}</span>
          {labelAside && (
            <span className="absolute left-full top-0 ml-1 whitespace-nowrap text-[11px] font-normal">{labelAside}</span>
          )}
        </span>
        {labelSuffix && <span className="shrink-0">{labelSuffix}</span>}
      </label>
      {field}
      {reserveNote ? (
        <span
          className={cn(
            "h-4 text-center text-xs font-semibold leading-4",
            invalid ? "text-[#B42318]" : "text-[#0B5A20]"
          )}
        >
          {invalid ? "분은 0~60" : note}
        </span>
      ) : (
        invalid && (
          <span className="absolute inset-x-0 top-full z-10 text-center text-xs font-semibold leading-4 text-[#B42318]">
            분은 0~60
          </span>
        )
      )}
    </div>
  );
};
