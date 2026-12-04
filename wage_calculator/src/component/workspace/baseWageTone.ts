import { ExtraPayBase } from "../../database/component/ExtraPayItem";

/**
 * One colour per base wage of 추가 수당, used wherever the choice is offered or shown:
 * teal for 최저 시급, plum for 본인 시급. Kept apart from the colours that already mean
 * something on these screens (green actions, yellow 낮, indigo 야간, amber and red warnings).
 * The words always stand next to the colour, so it is never the only cue.
 */
export const BASE_WAGE_TONE: Record<ExtraPayBase, { on: string; off: string; chip: string }> = {
  minimum: {
    /** the chosen option of a switch */
    on: "bg-[#0F5E6E] text-white",
    /** the other option of a switch */
    off: "text-[#0B4A57] hover:bg-[#E0F1F4]",
    /** a label that only shows which one applies */
    chip: "border-[#0F5E6E] bg-[#E0F1F4] text-[#0B4A57]",
  },
  worker: {
    on: "bg-[#7B2D8E] text-white",
    off: "text-[#5E1F6E] hover:bg-[#F3E6F7]",
    chip: "border-[#7B2D8E] bg-[#F3E6F7] text-[#5E1F6E]",
  },
};

export const BASE_WAGE_LABEL: Record<ExtraPayBase, string> = { minimum: "최저 시급", worker: "본인 시급" };
