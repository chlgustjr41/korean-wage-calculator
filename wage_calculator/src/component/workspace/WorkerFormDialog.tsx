import * as React from "react";
import { WorkerField } from "../../database/component/WorkerField";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { FieldValues, missingRequiredFields, WorkerDraft } from "../../lib/workers";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { dialogButton, fieldClass } from "./workerUi";
import { NO_AUTOFILL } from "./noAutofill";

interface WorkerFormDialogProps {
  open: boolean;
  /** the worker being changed; none when adding */
  worker?: WorkerInfo;
  /** the template from 정보 설정: what to ask besides name and wage */
  fields: WorkerField[];
  minimumWage: number;
  onSubmit(draft: WorkerDraft): void;
  onClose(): void;
}

/** Adds a worker or changes one. The form follows the fields set up in 정보 설정. */
export const WorkerFormDialog: React.FC<WorkerFormDialogProps> = ({ open, worker, fields, minimumWage, onSubmit, onClose }) => {
  const [name, setName] = React.useState("");
  const [wage, setWage] = React.useState("");
  const [values, setValues] = React.useState<FieldValues>({});
  const [tried, setTried] = React.useState(false);

  // A fresh form every time the pop-up opens.
  React.useEffect(() => {
    if (!open) return;
    setName(worker?.name ?? "");
    setWage(worker ? worker.wage.toString() : "");
    setValues({ ...(worker?.fields ?? {}) });
    setTried(false);
  }, [open, worker]);

  const nameMissing = !name.trim();
  const wageMissing = wage.trim() === "" || !(+wage >= 0);
  const missing = missingRequiredFields(fields, values);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nameMissing || wageMissing || missing.length > 0) {
      setTried(true);
      return;
    }
    onSubmit({ name, wage: +wage, fields: values });
  };

  const errorText = "text-sm font-semibold text-[#B42318]";
  const invalid = "border-[#B42318] ring-1 ring-[#B42318]";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="ws-font max-h-[calc(100vh-2rem)] max-w-md overflow-y-auto bg-white">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{worker ? "근로자 정보 변경" : "근로자 추가"}</DialogTitle>
            <DialogDescription>
              {worker
                ? "입력해 둔 근무 시간은 그대로 남습니다. 바꾼 내용은 이 사람의 기록에 남습니다."
                : "이름과 시급을 적으세요. 시간은 근무표에서 입력합니다."}
            </DialogDescription>
          </DialogHeader>

          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            이름
            <input
              {...NO_AUTOFILL}
              autoFocus
              aria-invalid={tried && nameMissing}
              className={`${fieldClass} ${tried && nameMissing ? invalid : ""}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {tried && nameMissing && <span className={errorText}>이름을 적어 주세요.</span>}
          </label>

          <div className="flex flex-col gap-1.5">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              시급 (원)
              <input
                {...NO_AUTOFILL}
                type="number"
                inputMode="numeric"
                step={100}
                min={0}
                aria-invalid={tried && wageMissing}
                className={`${fieldClass} ${tried && wageMissing ? invalid : ""}`}
                value={wage}
                onChange={(e) => setWage(e.target.value)}
              />
              {tried && wageMissing && <span className={errorText}>시급을 숫자로 적어 주세요.</span>}
            </label>
            <button
              type="button"
              onClick={() => setWage(minimumWage.toString())}
              className="self-start rounded text-sm font-semibold text-[#0B6B25] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1C2321]"
            >
              최저 시급 {minimumWage.toLocaleString("ko-KR")}원으로 설정
            </button>
          </div>

          {fields.map((field) => {
            if (field.kind === "check") {
              return (
                <label
                  key={field.id}
                  className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-md border border-[#C9D1CB] px-3 font-semibold transition-colors hover:bg-[#F4F6F4]"
                >
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[#0B6B25]"
                    checked={values[field.id] === true}
                    onChange={(e) => setValues({ ...values, [field.id]: e.target.checked })}
                  />
                  {field.label}
                </label>
              );
            }
            const empty = missing.some((m) => m.id === field.id);
            return (
              <label key={field.id} className="flex flex-col gap-1.5 text-sm font-semibold">
                <span>
                  {field.label}
                  {!field.required && <span className="ml-1.5 font-normal text-[#3D4943]">(선택)</span>}
                </span>
                <input
                  {...NO_AUTOFILL}
                  aria-invalid={tried && empty}
                  className={`${fieldClass} ${tried && empty ? invalid : ""}`}
                  value={typeof values[field.id] === "string" ? (values[field.id] as string) : ""}
                  onChange={(e) => setValues({ ...values, [field.id]: e.target.value })}
                />
                {tried && empty && <span className={errorText}>꼭 적어야 하는 항목입니다.</span>}
              </label>
            );
          })}

          <DialogFooter className="gap-2 sm:space-x-0">
            <button type="button" onClick={onClose} className={`${dialogButton} border-[#1C2321] bg-white`}>
              취소
            </button>
            <button
              type="submit"
              className={`${dialogButton} border-[#0B6B25] bg-[#0B6B25] font-bold text-white hover:bg-[#095A1F]`}
            >
              {worker ? "변경" : "추가"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
