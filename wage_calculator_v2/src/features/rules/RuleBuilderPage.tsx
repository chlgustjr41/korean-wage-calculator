import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useActiveConfig, useConfigById, useRules, useSaveConfig, useSaveRule } from "@/data/hooks";
import { OFFICIAL_5PLUS, cloneConfig, type Config, type DayCalendar, type Rule, type RuleCategory } from "@/engine";
import { CATEGORY_LABELS } from "@/lib/describeRule";
import { newId } from "@/lib/ids";
import DayTypeCalendar from "@/features/calendar/DayTypeCalendar";
import ConditionEditor from "./ConditionEditor";
import EffectEditor from "./EffectEditor";
import PaidHolidayForm from "./PaidHolidayForm";
import RulePreview from "./RulePreview";
import WeeklyRestForm from "./WeeklyRestForm";
import { defaultRule, ruleWithCategory } from "./defaults";

const CATEGORIES: RuleCategory[] = ["BASE", "OVERTIME", "NIGHT", "HOLIDAY", "WEEKLY_REST", "PAID_HOLIDAY"];

function needsCalendar(rule: Rule): boolean {
  if (rule.category === "PAID_HOLIDAY") return true;
  if (rule.category === "WEEKLY_REST") return false;
  return rule.conditions.some((c) => c.kind === "dayType");
}

export default function RuleBuilderPage() {
  const { configId, index, ruleId } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const targetId = configId ?? search.get("config") ?? undefined;
  const active = useActiveConfig();
  const byId = useConfigById(targetId);
  const target: Config | undefined = targetId ? byId.config : active.config;
  const { data: library = [] } = useRules();
  const saveRule = useSaveRule();
  const saveConfig = useSaveConfig();

  const [draft, setDraft] = useState<Rule | null>(null);
  const [calendar, setCalendar] = useState<DayCalendar | null>(null);
  const [calendarDirty, setCalendarDirty] = useState(false);

  const editingInConfig = configId !== undefined && index !== undefined;
  const loading = byId.isLoading || active.isLoading;

  useEffect(() => {
    if (loading || draft) return;
    if (editingInConfig && target) {
      const r = target.rules[Number(index)];
      setDraft(r ? cloneConfig({ ...target, rules: [r] }).rules[0] : null);
    } else if (ruleId) {
      const r = library.find((x) => x.id === ruleId);
      if (r) setDraft(JSON.parse(JSON.stringify(r)));
    } else {
      setDraft(defaultRule("NIGHT"));
    }
  }, [loading, draft, editingInConfig, target, index, ruleId, library]);

  useEffect(() => {
    if (loading || calendar) return;
    if (target) setCalendar(cloneConfig(target).calendar);
    // No target config (nothing active, no ?config): start from the official calendar as a preview-only calendar.
    else if (!targetId) setCalendar(cloneConfig(OFFICIAL_5PLUS).calendar);
  }, [loading, target, targetId, calendar]);

  const minimumWage = target?.minimumWage ?? OFFICIAL_5PLUS.minimumWage;
  const customTypes = calendar?.customTypes ?? [];
  const readOnly = draft?.builtin === true;

  const problem = useMemo(() => {
    if (!draft) return null;
    if (!draft.name.trim()) return "규칙 이름을 입력하세요.";
    if (draft.category === "PAID_HOLIDAY" && draft.dayTypes.length === 0) return "날짜 유형을 하나 이상 고르세요.";
    if (draft.category === "PAID_HOLIDAY" && draft.hoursBasis === "fixed" && !((draft.fixedHours ?? 0) > 0)) return "고정 시간을 입력하세요.";
    if (draft.category === "WEEKLY_REST" && !(draft.divisor > 0 && draft.unitHours > 0)) return "나누는 값과 곱하는 시간은 0보다 커야 합니다.";
    if (draft.category !== "WEEKLY_REST" && draft.category !== "PAID_HOLIDAY") {
      for (const c of draft.conditions) {
        if ((c.kind === "dayType" || c.kind === "weekday") && c.in.length === 0) return "조건의 선택 항목이 비어 있습니다.";
        if (c.kind === "timeOfDay" && c.from === c.to) return "시간대의 시작과 끝이 같습니다.";
      }
    }
    return null;
  }, [draft]);

  if (!loading && !target && (editingInConfig || search.get("config"))) return <p className="text-muted-foreground">설정을 찾을 수 없습니다.</p>;
  if (loading || !draft || !calendar) return null;

  const onCalendarChange = (next: DayCalendar) => { setCalendar(next); setCalendarDirty(true); };

  const persistCalendarIfDirty = async () => {
    if (!calendarDirty || !target) return;
    if (target.builtin) { toast.warning("기본 제공 설정의 달력은 바꿀 수 없어 달력 변경은 저장하지 않았습니다."); return; }
    const confirmed = editingInConfig || window.confirm(`달력 변경을 "${target.name}" 설정에 저장할까요?`);
    if (!confirmed) return;
    await saveConfig.mutateAsync({ ...target, calendar });
    setCalendarDirty(false);
  };

  const guard = () => { if (problem) toast.error(problem); return !problem; };

  const saveToLibrary = async () => {
    if (!guard()) return;
    const rule: Rule = { ...draft, builtin: false, id: ruleId ? draft.id : newId() };
    await saveRule.mutateAsync(rule);
    await persistCalendarIfDirty();
    toast.success("내 규칙에 저장했습니다.");
    navigate(`/app/rules/${rule.id}`, { replace: true });
  };

  const saveIntoConfig = async () => {
    if (!guard() || !target) return;
    if (target.builtin) { toast.error("기본 제공 설정에는 추가할 수 없습니다. 설정을 복제한 뒤 추가하세요."); return; }
    const rules = [...target.rules];
    const rule: Rule = { ...draft, builtin: false, id: editingInConfig ? draft.id : newId() };
    if (editingInConfig) rules[Number(index)] = rule; else rules.push(rule);
    await saveConfig.mutateAsync({ ...target, calendar, rules });
    setCalendarDirty(false);
    toast.success(`"${target.name}" 설정에 저장했습니다.`);
    navigate(`/app/settings/${target.id}`);
  };

  const saveBoth = async () => {
    if (!guard() || !target) return;
    await saveRule.mutateAsync({ ...draft, builtin: false, id: newId() });
    await saveIntoConfig();
  };

  return (
    <div className="flex flex-col gap-4 max-w-6xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{editingInConfig ? `규칙 편집 · ${target?.name}` : ruleId ? "내 규칙 편집" : "규칙 만들기"}</h2>
        {target && <span className="text-sm text-muted-foreground">대상 설정: {target.name}</span>}
      </div>

      <Tabs value={draft.category} onValueChange={(c) => !readOnly && setDraft(ruleWithCategory(draft, c as RuleCategory))}>
        <TabsList>{CATEGORIES.map((c) => <TabsTrigger key={c} value={c}>{CATEGORY_LABELS[c]}</TabsTrigger>)}</TabsList>
      </Tabs>

      <div className="grid grid-cols-[1fr_minmax(20rem,26rem)] gap-4 items-start">
        <div className="flex flex-col gap-4">
          <Card className="p-4 flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <Label>이름</Label>
              <Input value={draft.name} disabled={readOnly} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1">
              <Label>설명 (선택)</Label>
              <Textarea value={draft.description ?? ""} disabled={readOnly} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </div>
          </Card>

          <Card className="p-4 flex flex-col gap-3">
            {draft.category === "WEEKLY_REST" ? (
              <WeeklyRestForm value={draft} minimumWage={minimumWage} onChange={setDraft} />
            ) : draft.category === "PAID_HOLIDAY" ? (
              <PaidHolidayForm value={draft} customTypes={customTypes} minimumWage={minimumWage} onChange={setDraft} />
            ) : (
              <>
                <h3 className="font-semibold">조건</h3>
                <ConditionEditor conditions={draft.conditions} customTypes={customTypes} onChange={(conditions) => setDraft({ ...draft, conditions })} />
                <h3 className="font-semibold mt-2">계산</h3>
                <EffectEditor value={draft.effect} minimumWage={minimumWage} onChange={(effect) => setDraft({ ...draft, effect })} />
              </>
            )}
          </Card>

          {needsCalendar(draft) && (
            <Card className="p-4 flex flex-col gap-2">
              <h3 className="font-semibold">달력 · 날짜 유형 지정</h3>
              {target ? (
                <p className="text-xs text-muted-foreground">날짜를 눌러 유형을 지정합니다. 변경은 대상 설정의 달력에 저장됩니다.</p>
              ) : (
                <p className="text-xs text-amber-700" data-testid="calendar-preview-note">
                  대상 설정이 없어 달력 변경은 미리보기에만 쓰이고 어디에도 저장되지 않습니다. 설정을 먼저 선택하면 달력도 함께 저장할 수 있습니다.
                </p>
              )}
              <DayTypeCalendar calendar={calendar} onChange={onCalendarChange} />
            </Card>
          )}
        </div>

        <RulePreview rule={draft} customTypes={customTypes} minimumWage={minimumWage} />
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => navigate(-1)}>취소</Button>
        {!readOnly && <Button variant="outline" onClick={saveToLibrary}>내 규칙에 저장</Button>}
        {!readOnly && target && !target.builtin && <Button variant="outline" onClick={saveIntoConfig}>{editingInConfig ? "설정에 저장" : "설정에 추가"}</Button>}
        {!readOnly && target && !target.builtin && !editingInConfig && <Button onClick={saveBoth}>둘 다</Button>}
      </div>
    </div>
  );
}
