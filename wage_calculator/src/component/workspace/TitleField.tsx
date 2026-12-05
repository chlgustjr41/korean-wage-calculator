import * as React from "react";
import { X } from "lucide-react";
import { MAX_SHEET_TITLE } from "../../lib/sheetHistory";
import { NO_AUTOFILL } from "./noAutofill";

interface TitleFieldProps {
  id?: string;
  value: string;
  onChange(value: string): void;
  onBlur?(): void;
  placeholder?: string;
}

/**
 * The title of a timesheet: one line of text with a small × inside its right end,
 * so a title that was filled in for the user can be emptied in one click.
 */
export const TitleField: React.FC<TitleFieldProps> = ({ id, value, onChange, onBlur, placeholder }) => {
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <span className="relative block">
      <input
        {...NO_AUTOFILL}
        ref={input}
        id={id}
        type="text"
        maxLength={MAX_SHEET_TITLE}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className="h-12 w-full rounded-md border border-[#8A968E] bg-white pl-3 pr-11 text-lg font-normal transition-shadow focus:border-[#0B6B25] focus:outline-none focus:ring-2 focus:ring-[#0B6B25]"
      />
      {value !== "" && (
        <button
          type="button"
          aria-label="제목 지우기"
          title="제목 지우기"
          // Keep the cursor in the field: a click would otherwise blur it first and save the old title.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
          className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[#4A5650] transition-colors hover:bg-[#EEF1EE] hover:text-[#1C2321] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321]"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </span>
  );
};
