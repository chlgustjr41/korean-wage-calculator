import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useConfigById, useSaveConfig } from "@/data/hooks";
import { cloneConfig, type Config, type Rule } from "@/engine";
import { newId } from "@/lib/ids";
import RuleList from "./RuleList";
import RulePicker from "./RulePicker";
import WeekDefinitionForm from "./WeekDefinitionForm";

export function validateConfig(c: Config): string | null {
  if (!c.name.trim()) return "이름을 입력하세요.";
  if (!(c.minimumWage > 0)) return "최저시급은 0보다 커야 합니다.";
  if (c.rules.length === 0) return "규칙이 최소 하나 필요합니다.";
  if (c.week.startDayOfMonth < 1 || c.week.startDayOfMonth > 28) return "시작 날짜는 1~28 사이여야 합니다.";
  if (c.week.startWeekday < 0 || c.week.startWeekday > 6) return "주 시작 요일이 올바르지 않습니다.";
  return null;
}

export default function ConfigEditorPage() {
  const { configId } = useParams();
  const navigate = useNavigate();
  const { config: stored, isLoading } = useConfigById(configId);
  const save = useSaveConfig();
  const [draft, setDraft] = useState<Config | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => { if (stored) setDraft(cloneConfig(stored)); }, [stored]);

  if (isLoading || !draft) return null;
  if (!stored) return <p className="text-muted-foreground">설정을 찾을 수 없습니다.</p>;
  const readOnly = draft.builtin;

  const patch = (p: Partial<Config>) => setDraft({ ...draft, ...p });

  const persist = (next: Config, after?: () => void) => {
    const problem = validateConfig(next);
    if (problem) { toast.error(problem); return; }
    save.mutate(next, {
      onSuccess: () => { toast.success("저장했습니다."); after?.(); },
      onError: (e) => toast.error(`저장 실패: ${(e as Error).message}`),
    });
  };

  const duplicateForEdit = () => {
    const copy = cloneConfig(draft);
    copy.id = newId();
    copy.builtin = false;
    copy.name = `${draft.name} (복사)`;
    copy.rules = copy.rules.map((r) => ({ ...r, id: newId(), builtin: false }));
    save.mutate(copy, { onSuccess: () => navigate(`/app/settings/${copy.id}`) });
  };

  const addRule = (rule: Rule) => {
    patch({ rules: [...draft.rules, { ...rule, id: newId(), builtin: false }] });
    setPickerOpen(false);
  };

  const moveRule = (i: number, delta: -1 | 1) => {
    const rules = [...draft.rules];
    const [r] = rules.splice(i, 1);
    rules.splice(i + delta, 0, r);
    patch({ rules });
  };

  return (
    <div className="max-w-4xl flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{readOnly ? "설정 보기" : "설정 편집"}</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate("/app/settings")}>목록</Button>
          {readOnly ? (
            <Button onClick={duplicateForEdit}>복제하여 편집</Button>
          ) : (
            <Button onClick={() => persist(draft)} disabled={save.isPending}>저장</Button>
          )}
        </div>
      </div>

      <Card className="p-4 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <Label>이름</Label>
            <Input value={draft.name} disabled={readOnly} onChange={(e) => patch({ name: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>설정된 최저시급 (원)</Label>
            <Input type="number" step={10} value={draft.minimumWage} disabled={readOnly} onChange={(e) => patch({ minimumWage: Number(e.target.value) })} />
            <span className="text-xs text-muted-foreground">규칙에서 "R을 설정된 최저시급으로 사용"을 켜면 이 값으로 계산합니다.</span>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label>설명</Label>
          <Textarea value={draft.description ?? ""} disabled={readOnly} onChange={(e) => patch({ description: e.target.value })} />
        </div>
      </Card>

      <Card className="p-4 flex flex-col gap-3">
        <h3 className="font-semibold">주 계산 기준</h3>
        <WeekDefinitionForm value={draft.week} readOnly={readOnly} onChange={(week) => patch({ week })} />
      </Card>

      <Card className="p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">규칙 ({draft.rules.length})</h3>
          {!readOnly && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPickerOpen(true)}>규칙 추가</Button>
              <Button size="sm" onClick={() => persist(draft, () => navigate(`/app/rules/new?config=${draft.id}`))}>새 규칙 만들기</Button>
            </div>
          )}
        </div>
        <Separator />
        <RuleList
          rules={draft.rules}
          customTypes={draft.calendar.customTypes}
          readOnly={readOnly}
          onEdit={(i) => persist(draft, () => navigate(`/app/settings/${draft.id}/rules/${i}`))}
          onRemove={(i) => patch({ rules: draft.rules.filter((_, j) => j !== i) })}
          onMove={moveRule}
        />
        <p className="text-xs text-muted-foreground">
          배율 규칙이 여러 개 겹치면 시간당 금액이 가장 큰 하나만 적용되고, 가산 규칙은 모두 더해집니다. 순서는 금액이 같을 때의 우선순위입니다.
        </p>
      </Card>

      <Card className="p-4 flex flex-col gap-2">
        <h3 className="font-semibold">달력</h3>
        <p className="text-sm text-muted-foreground">
          주말: {draft.calendar.weekendWeekdays.map((d) => ["일", "월", "화", "수", "목", "금", "토"][d]).join(", ") || "없음"} ·
          지정된 날 {Object.keys(draft.calendar.overrides).length}일 · 사용자 유형 {draft.calendar.customTypes.length}개
        </p>
        <p className="text-xs text-muted-foreground">날짜 지정과 공휴일 불러오기는 규칙 만들기 화면의 달력에서 합니다.</p>
      </Card>

      <RulePicker open={pickerOpen} customTypes={draft.calendar.customTypes} onClose={() => setPickerOpen(false)} onPick={addRule} />
    </div>
  );
}
