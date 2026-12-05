import * as React from "react";
import { CircleAlert, ListChecks, Plus, Trash2, Type } from "lucide-react";
import { WorkerField, WorkerFieldKind } from "../../database/component/WorkerField";
import { MAX_FIELD_LABEL, MAX_WORKER_FIELDS, newWorkerFieldId } from "../../lib/workers";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { dialogButton } from "./workerUi";
import { NO_AUTOFILL } from "./noAutofill";

interface WorkerFieldsDialogProps {
  open: boolean;
  fields: WorkerField[];
  onSave(fields: WorkerField[]): void;
  onClose(): void;
}

const KIND_LABEL: Record<WorkerFieldKind, string> = { text: "글자", check: "체크" };
/** Always asked, so no custom field may take these names. */
const FIXED_LABELS = ["이름", "시급"];

/**
 * 정보 설정: which things to keep about each worker besides name and wage.
 * The list made here is the template for the add and edit forms.
 * Nothing is saved until 저장, so a wrong click costs nothing.
 */
export const WorkerFieldsDialog: React.FC<WorkerFieldsDialogProps> = ({ open, fields, onSave, onClose }) => {
  const [draft, setDraft] = React.useState<WorkerField[]>(fields);
  const [tried, setTried] = React.useState(false);
  const newest = React.useRef<string | null>(null);
  const inputs = React.useRef<Record<string, HTMLInputElement | null>>({});

  React.useEffect(() => {
    if (!open) return;
    setDraft(fields.map((field) => ({ ...field })));
    setTried(false);
  }, [open, fields]);

  // The cursor goes to the name of a field that was just added.
  React.useEffect(() => {
    if (!newest.current) return;
    inputs.current[newest.current]?.focus();
    newest.current = null;
  }, [draft]);

  const full = draft.length >= MAX_WORKER_FIELDS;
  const removed = fields.filter((field) => !draft.some((d) => d.id === field.id));

  const add = (kind: WorkerFieldKind) => {
    if (full) return;
    const id = newWorkerFieldId();
    newest.current = id;
    setDraft([...draft, { id, label: "", kind }]);
  };
  const change = (id: string, patch: Partial<WorkerField>) =>
    setDraft(draft.map((field) => (field.id === id ? { ...field, ...patch } : field)));

  const problem = (field: WorkerField): string => {
    const label = field.label.trim();
    if (!label) return "이름을 적어 주세요.";
    if (FIXED_LABELS.includes(label)) return "기본 항목과 같은 이름은 쓸 수 없습니다.";
    if (draft.some((other) => other.id !== field.id && other.label.trim() === label)) return "같은 이름의 항목이 있습니다.";
    return "";
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.some((field) => problem(field))) {
      setTried(true);
      return;
    }
    onSave(
      draft.map((field) => ({
        id: field.id,
        label: field.label.trim(),
        kind: field.kind,
        ...(field.kind === "text" && field.required ? { required: true } : {}),
      }))
    );
  };

  const addButton =
    "flex h-11 items-center gap-1.5 rounded-md border-2 border-dashed border-[#0B6B25] bg-white px-3 text-sm font-bold text-[#0B6B25] transition-colors hover:bg-[#F1F8F2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321] disabled:cursor-not-allowed disabled:border-[#8A968E] disabled:text-[#4A5650] disabled:hover:bg-white";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="ws-font max-h-[calc(100vh-2rem)] max-w-lg overflow-y-auto bg-white">
        <form onSubmit={save} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>정보 설정</DialogTitle>
            <DialogDescription>
              근로자를 추가하거나 고칠 때 적을 항목을 정합니다. 이름과 시급은 항상 있고, 그 밖의 항목은 여기에서 더하거나 뺄 수
              있습니다.
            </DialogDescription>
          </DialogHeader>

          <ul aria-label="입력 항목" className="flex flex-col divide-y divide-[#E1E6E2] rounded-lg border border-[#C9D1CB]">
            {FIXED_LABELS.map((label) => (
              <li key={label} className="flex min-h-[48px] items-center gap-3 bg-[#F4F6F4] px-3">
                <span className="font-bold">{label}</span>
                <span className="text-xs text-[#3D4943]">기본 항목, 꼭 적음</span>
              </li>
            ))}
            {draft.map((field) => {
              const error = tried ? problem(field) : "";
              return (
                <li key={field.id} className="flex flex-col gap-1.5 px-3 py-2.5 duration-200 animate-in fade-in">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      {...NO_AUTOFILL}
                      ref={(el) => (inputs.current[field.id] = el)}
                      aria-label="항목 이름"
                      aria-invalid={!!error}
                      maxLength={MAX_FIELD_LABEL}
                      placeholder={field.kind === "check" ? "예: 보건증 제출" : "예: 전화번호"}
                      value={field.label}
                      onChange={(e) => change(field.id, { label: e.target.value })}
                      className={`h-11 min-w-0 flex-1 basis-40 rounded-md border bg-white px-3 text-base transition-shadow placeholder:text-[#6B7770] focus:border-[#0B6B25] focus:outline-none focus:ring-2 focus:ring-[#0B6B25] ${
                        error ? "border-[#B42318] ring-1 ring-[#B42318]" : "border-[#8A968E]"
                      }`}
                    />
                    <span className="flex h-7 items-center gap-1 rounded-full border border-[#8A968E] bg-white px-2.5 text-xs font-semibold text-[#26332B]">
                      {field.kind === "check" ? (
                        <ListChecks aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <Type aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                      {KIND_LABEL[field.kind]}
                    </span>
                    {field.kind === "text" && (
                      <label className="flex h-11 cursor-pointer items-center gap-2 rounded-md px-1.5 text-sm font-medium">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-[#0B6B25]"
                          checked={!!field.required}
                          onChange={(e) => change(field.id, { required: e.target.checked })}
                        />
                        꼭 적기
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={() => setDraft(draft.filter((other) => other.id !== field.id))}
                      aria-label={`${field.label.trim() || "새 항목"} 삭제`}
                      className="ml-auto flex h-11 w-11 items-center justify-center rounded-md border border-[#9A3412] bg-white text-[#9A3412] transition-colors hover:bg-[#FFEDD5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2321]"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                  {error && <span className="text-sm font-semibold text-[#B42318]">{error}</span>}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => add("text")} disabled={full} className={addButton}>
              <Plus aria-hidden="true" className="h-4 w-4" />
              글자 항목 추가
            </button>
            <button type="button" onClick={() => add("check")} disabled={full} className={addButton}>
              <Plus aria-hidden="true" className="h-4 w-4" />
              체크 항목 추가
            </button>
            <span className="text-xs text-[#3D4943]">
              {full ? `항목은 ${MAX_WORKER_FIELDS}개까지 만들 수 있습니다.` : "글자 항목은 한 줄 입력, 체크 항목은 예/아니오입니다."}
            </span>
          </div>

          {removed.length > 0 && (
            <p role="status" className="rounded-md border border-[#9A3412] bg-[#FFEDD5] px-3 py-2 text-sm text-[#7C2D12]">
              {removed.map((field) => field.label).join(", ")} 항목을 뺐습니다. 저장하면 사람마다 적어 둔 그 내용도 함께 지워집니다.
            </p>
          )}

          <p className="flex gap-2.5 rounded-md border border-[#7A4A00] bg-[#FFF4DC] px-3 py-2 text-sm leading-relaxed text-[#5C3800]">
            <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              주민등록번호나 계좌번호 같은 민감한 정보는 항목으로 만들지 마세요. 이 계산기는 그런 정보를 따로 암호화해 보관하지
              않습니다.
            </span>
          </p>

          <DialogFooter className="gap-2 sm:space-x-0">
            <button type="button" onClick={onClose} className={`${dialogButton} border-[#1C2321] bg-white`}>
              취소
            </button>
            <button
              type="submit"
              className={`${dialogButton} border-[#0B6B25] bg-[#0B6B25] font-bold text-white hover:bg-[#095A1F]`}
            >
              저장
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

