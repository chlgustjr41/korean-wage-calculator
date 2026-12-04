import * as React from "react";
import { cn } from "src/lib/utils";

interface SegmentedSwitchProps<T extends string> {
  /** what is being chosen, for screen readers */
  label: string;
  /** onClass / offClass: the option's own colours when chosen / not chosen, in place of the default green and grey */
  options: { value: T; label: string; title?: string; onClass?: string; offClass?: string }[];
  value: T;
  onChange(value: T): void;
  /** "sm" fits inside a line of text, "md" is a control of its own */
  size?: "sm" | "md";
  /** take the whole width of the parent, the options sharing it equally */
  fill?: boolean;
  className?: string;
}

/**
 * A choice between a few named options where both stay visible, so the screen
 * always says which one is in force. Used where a single on/off button would
 * leave the reader guessing whether its text is the state or the action.
 */
export function SegmentedSwitch<T extends string>({
  label,
  options,
  value,
  onChange,
  size = "md",
  fill = false,
  className,
}: SegmentedSwitchProps<T>) {
  return (
    <span
      role="group"
      aria-label={label}
      className={cn(
        "shrink-0 rounded-md border border-[#8A968E] bg-white align-middle",
        fill ? "flex w-full" : "inline-flex",
        size === "sm" ? "p-px" : "p-0.5",
        className
      )}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            title={option.title}
            onClick={() => !on && onChange(option.value)}
            className={cn(
              "whitespace-nowrap rounded font-semibold transition-colors duration-150",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1C2321]",
              // "sm" is finger-sized on a phone and line-sized where there is a mouse.
              size === "sm"
                ? "h-7 px-2.5 text-xs lg:h-[18px] lg:px-1.5 lg:text-[11px] lg:leading-[18px]"
                : "h-10 px-3 text-sm lg:h-8",
              fill && "min-w-0 flex-1 px-0 lg:px-0",
              on ? option.onClass ?? "bg-[#14301C] text-white" : option.offClass ?? "text-[#3D4943] hover:bg-[#EEF1EE]"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </span>
  );
}
