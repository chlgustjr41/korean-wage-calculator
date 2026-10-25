import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUid } from "@/data/hooks";
import { clearSeedData, loadExamplesOnly, loadLegacyAndExamples } from "@/seed/apply";
import { bundledLegacyExport } from "@/seed/bundled";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Local-mode helper: fills the browser's storage with sample data so the screens have something to show. */
export default function SeedDataDialog({ open, onOpenChange }: Props) {
  const uid = useUid();
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const run = async (job: () => Promise<string | void>) => {
    setBusy(true);
    setError(null);
    try {
      const message = await job();
      await qc.invalidateQueries();
      if (message) toast.success(message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const importFrom = (legacyJson: unknown) =>
    run(async () => {
      setWarnings(await loadLegacyAndExamples(uid, legacyJson));
      return "불러왔습니다: 2026년 8월(기존 데이터), 2026년 10월(예시)";
    });

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      setError("JSON 파일이 아닙니다.");
      return;
    }
    await importFrom(json);
  };

  const onLoadLegacy = () => {
    if (bundledLegacyExport) void importFrom(bundledLegacyExport);
    else fileInput.current?.click();
  };

  const onLoadExamples = () =>
    run(async () => {
      await loadExamplesOnly(uid);
      setWarnings([]);
      return "불러왔습니다: 2026년 10월(예시)";
    });

  const onClear = () => {
    if (!window.confirm("테스트 직원·근무·설정(id가 seed-로 시작)을 모두 지울까요?")) return;
    void run(async () => {
      const n = await clearSeedData(uid);
      setWarnings([]);
      return `테스트 데이터 ${n}건을 지웠습니다.`;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>테스트 데이터</DialogTitle>
          <DialogDescription>
            이 브라우저에만 저장됩니다. 기존 앱 데이터는 2026년 8월에, 예시는 2026년 10월에 들어가며 사용 중인 설정은 바뀌지 않습니다.
          </DialogDescription>
        </DialogHeader>

        <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={onPickFile} />

        <div className="flex flex-col gap-2">
          <Button onClick={onLoadLegacy} disabled={busy}>기존 앱 데이터 + 예시 불러오기</Button>
          {!bundledLegacyExport && (
            <p className="text-xs text-muted-foreground">seed/original-export.json이 없어 파일을 직접 고르게 됩니다.</p>
          )}
          <Button variant="outline" onClick={onLoadExamples} disabled={busy}>예시만 불러오기</Button>
          <Button variant="outline" className="text-destructive" onClick={onClear} disabled={busy}>테스트 데이터 지우기</Button>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {warnings.length > 0 && (
          <div className="text-sm border rounded-md p-2 max-h-40 overflow-auto">
            <p className="font-semibold mb-1">가져오기 경고 {warnings.length}건</p>
            <ul className="list-disc pl-5">{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>닫기</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
