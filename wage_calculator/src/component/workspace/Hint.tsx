import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { Info } from "lucide-react";

interface HintProps {
  /** what the button is, for a screen reader: "주별 합계 설명" */
  label: string;
  /** the explanation that appears */
  children: React.ReactNode;
  /** shown in place of the small ⓘ, for example an icon with a word */
  trigger?: React.ReactNode;
  /** leave it out of the Tab order, where Tab is part of the typing flow */
  skipTab?: boolean;
  side?: "top" | "bottom" | "left" | "right";
  /** for the button */
  className?: string;
  /** for the box that appears, for example a wider one */
  contentClassName?: string;
}

/**
 * Help that stays out of the way: a small ⓘ that shows its text when the pointer rests on it,
 * when it has the keyboard cursor, or when it is tapped. Use it for explanations a person needs
 * once, so the screen keeps only what is read every time.
 */
export const Hint: React.FC<HintProps> = ({ label, children, trigger, skipTab, side = "top", className, contentClassName }) => {
  const [open, setOpen] = React.useState(false);
  return (
    <TooltipPrimitive.Provider delayDuration={120}>
      <TooltipPrimitive.Root open={open} onOpenChange={setOpen}>
        <TooltipPrimitive.Trigger asChild>
          <button
            type="button"
            aria-label={label}
            tabIndex={skipTab ? -1 : undefined}
            // A window that opens puts the cursor on its first button. Only a keyboard move should
            // open the text, so a focus that shows no focus ring is kept from the tooltip.
            onFocus={(event) => {
              try {
                if (!event.currentTarget.matches(":focus-visible")) event.preventDefault();
              } catch {
                // A browser without :focus-visible keeps the old behaviour.
              }
            }}
            // A touch screen has no hover: a tap opens it, the next tap closes it.
            onClick={() => setOpen((shown) => !shown)}
            className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-full text-[#4A5650] transition-colors hover:text-[#0B6B25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321] ${
              trigger ? "" : "h-6 w-6"
            } ${className ?? ""}`}
          >
            {trigger ?? <Info aria-hidden="true" className="h-4 w-4" />}
          </button>
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            sideOffset={6}
            collisionPadding={10}
            className={`ws-font z-[70] max-w-[19rem] rounded-lg border border-[#1C2321] bg-white px-3 py-2 text-[13px] leading-5 text-[#1C2321] shadow-[0_8px_24px_rgba(14,26,18,0.25)] duration-150 animate-in fade-in-0 zoom-in-95 ${
              contentClassName ?? ""
            }`}
          >
            {children}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
};
