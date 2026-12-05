import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ExtraPayBase, ExtraPayItem } from "../../database/component/ExtraPayItem";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import {
  extraHours,
  extraMultiplier,
  HOLIDAY_ITEM_ID,
  newExtraPayItemId,
  timeToHours,
  withoutExtraItem,
} from "../../lib/wage";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { BASE_WAGE_LABEL, BASE_WAGE_TONE } from "./baseWageTone";
import { SegmentedSwitch } from "./SegmentedSwitch";
import { NO_AUTOFILL } from "./noAutofill";

/** As many kinds as stay readable in the entry panel. */
export const MAX_EXTRA_PAY_ITEMS = 6;
const MAX_RATE = 10;
/** The arrows of a rate field move in quarters: 1.25, 1.5, 1.75 ... Other values can still be typed. */
export const RATE_STEP = 0.25;
const MAX_NAME_LENGTH = 10;

const EXTRA_BASE_OPTIONS = (["minimum", "worker"] as ExtraPayBase[]).map((value) => ({
  value,
  label: BASE_WAGE_LABEL[value],
  onClass: BASE_WAGE_TONE[value].on,
  offClass: BASE_WAGE_TONE[value].off,
}));

const isRateValid = (text: string) => +text > 1 && +text <= MAX_RATE;

const fieldClass =
  "h-12 w-full rounded-md border border-[#8A968E] bg-white px-3 text-lg transition-shadow focus:border-[#0B6B25] focus:outline-none focus:ring-2 focus:ring-[#0B6B25]";
const invalidClass = "border-[#B42318] ring-2 ring-[#B42318]";
const actionButton =
  "flex h-10 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]";

/** What one hour of this kind adds, in words. */
const describe = (rate: number, base: ExtraPayBase, minimumWage: number): string => {
  const extra = +extraMultiplier({ id: "", name: "", rate, base }).toFixed(2);
  return base === "minimum"
    ? `한 시간마다 최저 시급의 ${extra}배(${Math.round(minimumWage * extra).toLocaleString("ko-KR")}원)를 더 줍니다.`
    : `한 시간마다 그 사람 시급의 ${extra}배를 더 줍니다.`;
};

/** The pop-up is open for a new kind, or for one that exists. */
type Editing = { mode: "add" } | { mode: "edit"; item: ExtraPayItem } | null;

interface ExtraPaySettingsProps {
  items: ExtraPayItem[];
  workers: WorkerInfo[];
  minimumWage: number;
  onChange(items: ExtraPayItem[]): void;
  onWorkersChange(workers: WorkerInfo[]): void;
}

/**
 * The last row of 기본 설정: the kinds of 추가 수당, 공휴일 to start with and the user's own under it.
 * A kind is made and changed in a pop-up, and saved when the pop-up is confirmed.
 */
export const ExtraPaySettings: React.FC<ExtraPaySettingsProps> = ({
  items,
  workers,
  minimumWage,
  onChange,
  onWorkersChange,
}) => {
  const [editing, setEditing] = React.useState<Editing>(null);
  const [name, setName] = React.useState("");
  const [rate, setRate] = React.useState("1.5");
  const [base, setBase] = React.useState<ExtraPayBase>("minimum");
  const [tried, setTried] = React.useState(false);
  const [deleting, setDeleting] = React.useState<ExtraPayItem | null>(null);

  const full = items.length >= MAX_EXTRA_PAY_ITEMS;
  const editedId = editing?.mode === "edit" ? editing.item.id : undefined;
  const builtIn = editedId === HOLIDAY_ITEM_ID;

  const openAdd = () => {
    setName("");
    setRate("1.5");
    setBase("minimum");
    setTried(false);
    setEditing({ mode: "add" });
  };
  const openEdit = (item: ExtraPayItem) => {
    setName(item.name);
    setRate(String(item.rate));
    setBase(item.base);
    setTried(false);
    setEditing({ mode: "edit", item });
  };

  const trimmed = name.trim();
  const nameError =
    trimmed === ""
      ? "이름을 입력하세요."
      : items.some((item) => item.id !== editedId && item.name === trimmed)
        ? "같은 이름의 종류가 이미 있습니다."
        : "";
  const rateError = isRateValid(rate) ? "" : `배율은 1보다 크고 ${MAX_RATE} 이하여야 합니다. 예: 1.5`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (nameError || rateError) {
      setTried(true);
      return;
    }
    if (editing.mode === "add") {
      onChange([...items, { id: newExtraPayItemId(), name: trimmed, rate: +rate, base }]);
    } else {
      onChange(items.map((item) => (item.id === editing.item.id ? { ...item, name: trimmed, rate: +rate, base } : item)));
    }
    setEditing(null);
  };

  const withHours = deleting ? workers.filter((worker) => timeToHours(extraHours(worker, deleting)) > 0).length : 0;

  const remove = () => {
    if (!deleting) return;
    onChange(items.filter((item) => item.id !== deleting.id));
    // The kind's hours and base wage choices would otherwise stay behind, unseen.
    if (workers.some((worker) => worker.extraHours?.[deleting.id] || worker.extraBaseOverride?.[deleting.id])) {
      onWorkersChange(workers.map((worker) => withoutExtraItem(worker, deleting.id)));
    }
    setDeleting(null);
  };

  return (
    <div data-tour="settings-extra" className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-64">
          <span id="extra-pay-title" className="font-bold">
            추가 수당
          </span>
          <span className="mt-0.5 block text-[13px] leading-relaxed text-[#3D4943]">
            공휴일처럼 시급의 몇 배를 주는 근무입니다. 그 시간은 낮·야간 합계에 이미 1배로 들어 있어서, 배율에서 1을 뺀
            만큼만 더합니다. 예: 1.5배이면 시간 × 기준 시급 × 0.5
          </span>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled={full}
          className="flex h-12 items-center justify-center gap-1.5 rounded-md border-2 border-dashed border-[#0B6B25] bg-white px-4 font-bold text-[#0B6B25] transition-colors hover:bg-[#F1F8F2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321] disabled:cursor-not-allowed disabled:border-[#8A968E] disabled:text-[#4A5650] disabled:hover:bg-white"
        >
          <Plus aria-hidden="true" className="h-5 w-5" />
          종류 추가
        </button>
      </div>

      <ul aria-labelledby="extra-pay-title" className="flex flex-col divide-y divide-[#E1E6E2] rounded-lg border border-[#C9D1CB] bg-[#FAFBFA]">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 duration-200 animate-in fade-in">
            <div className="min-w-0 flex-1 basis-56">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-lg font-bold leading-6">{item.name}</span>
                <span className="rounded bg-[#14301C] px-1.5 text-sm font-semibold leading-6 text-white">×{item.rate}</span>
                <span className={`rounded border px-1.5 text-sm font-semibold leading-[22px] ${BASE_WAGE_TONE[item.base].chip}`}>
                  {BASE_WAGE_LABEL[item.base]} 기준
                </span>
                {item.id === HOLIDAY_ITEM_ID && <span className="text-xs text-[#3D4943]">기본 항목</span>}
              </div>
              <p className="mt-0.5 text-[13px] text-[#3D4943]">{describe(item.rate, item.base, minimumWage)}</p>
            </div>
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={() => openEdit(item)}
                aria-label={`${item.name} 수정`}
                className={`${actionButton} border-[#8A968E] bg-white hover:bg-[#F4F6F4]`}
              >
                <Pencil aria-hidden="true" className="h-4 w-4" />
                수정
              </button>
              {item.id !== HOLIDAY_ITEM_ID && (
                <button
                  type="button"
                  onClick={() => setDeleting(item)}
                  aria-label={`${item.name} 삭제`}
                  className={`${actionButton} border-[#9A3412] bg-white text-[#9A3412] hover:bg-[#FFEDD5]`}
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                  삭제
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {full && (
        <p className="text-[13px] text-[#3D4943]">
          {MAX_EXTRA_PAY_ITEMS}종류까지 만들 수 있습니다. 새로 만들려면 쓰지 않는 종류를 삭제하세요.
        </p>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="ws-font max-w-md bg-white">
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>{editing?.mode === "edit" ? `추가 수당 ${editing.item.name} 수정` : "추가 수당 종류 추가"}</DialogTitle>
              <DialogDescription>
                {editing?.mode === "edit"
                  ? "바꾼 배율과 기준 시급은 저장하는 즉시 모든 사람의 급여에 반영됩니다."
                  : "만든 종류는 근무표의 추가 수당 합계에 입력 칸으로 나타납니다."}
              </DialogDescription>
            </DialogHeader>

            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              이름
              <input
                {...NO_AUTOFILL}
                autoFocus={!builtIn}
                maxLength={MAX_NAME_LENGTH}
                placeholder="예: 연장"
                disabled={builtIn}
                aria-invalid={tried && !!nameError}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${fieldClass} disabled:bg-[#F1F2F1] disabled:text-[#3D4943] ${tried && nameError ? invalidClass : ""}`}
              />
              {builtIn && <span className="text-[13px] font-normal text-[#3D4943]">기본 항목은 이름을 바꿀 수 없습니다.</span>}
              {tried && nameError && (
                <span role="alert" className="text-[13px] text-[#B42318]">
                  {nameError}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              배율 (배)
              <input
                {...NO_AUTOFILL}
                autoFocus={builtIn}
                type="number"
                inputMode="decimal"
                step={RATE_STEP}
                min={1 + RATE_STEP}
                max={MAX_RATE}
                aria-invalid={tried && !!rateError}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className={`${fieldClass} ${tried && rateError ? invalidClass : ""}`}
              />
              {tried && rateError && (
                <span role="alert" className="text-[13px] text-[#B42318]">
                  {rateError}
                </span>
              )}
            </label>

            <div className="flex flex-col gap-1.5 text-sm font-semibold">
              기준 시급
              <SegmentedSwitch<ExtraPayBase>
                label="기준 시급"
                options={EXTRA_BASE_OPTIONS}
                value={base}
                onChange={setBase}
                className="self-start"
              />
              <span className="text-[13px] font-normal text-[#3D4943]">
                근무표에서 사람마다 다르게 고를 수도 있습니다. 여기서 정한 것이 처음 값입니다.
              </span>
            </div>

            {!rateError && (
              <p className={`rounded-md border px-3 py-2 text-sm ${BASE_WAGE_TONE[base].chip}`}>
                {describe(+rate, base, minimumWage)}
              </p>
            )}

            <DialogFooter className="gap-2 sm:space-x-0">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className={`${actionButton} h-12 justify-center border-[#1C2321] bg-white px-5 text-base`}
              >
                취소
              </button>
              <button
                type="submit"
                className={`${actionButton} h-12 justify-center border-[#0B6B25] bg-[#0B6B25] px-5 text-base font-bold text-white hover:bg-[#095A1F]`}
              >
                {editing?.mode === "edit" ? "저장" : "추가"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="ws-font bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>{deleting ? `추가 수당 ${deleting.name} 종류를 삭제할까요?` : "삭제할까요?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {withHours > 0
                ? `${withHours}명에게 입력한 ${deleting?.name} 시간도 함께 지워지고, 그만큼 급여가 줄어듭니다. 되돌릴 수 없습니다.`
                : "이 종류로 입력한 시간은 아직 없습니다. 삭제하면 되돌릴 수 없습니다."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction className="bg-[#9A3412] hover:bg-[#7C2D12]" onClick={remove}>
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
