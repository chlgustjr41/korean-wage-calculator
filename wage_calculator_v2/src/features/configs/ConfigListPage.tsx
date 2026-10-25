import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAllConfigs, useDeleteConfig, useSaveConfig, useSettings, useUpdateSettings } from "@/data/hooks";
import { LOCAL_MODE } from "@/data/firebase";
import { cloneConfig, type Config } from "@/engine";
import { newId } from "@/lib/ids";
import { exportConfig, importConfigFile } from "./ImportExport";
import OnboardingDialog from "./OnboardingDialog";
import SeedDataDialog from "./SeedDataDialog";

export default function ConfigListPage() {
  const navigate = useNavigate();
  const { configs, isLoading } = useAllConfigs();
  const settings = useSettings();
  const updateSettings = useUpdateSettings();
  const saveConfig = useSaveConfig();
  const deleteConfig = useDeleteConfig();
  const fileInput = useRef<HTMLInputElement>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [seedOpen, setSeedOpen] = useState(false);

  const activeId = settings.data?.activeConfigId ?? null;
  const needsOnboarding = settings.isSuccess && activeId === null;

  const activate = (id: string) =>
    updateSettings.mutate({ activeConfigId: id }, { onError: (e) => toast.error(`변경 실패: ${(e as Error).message}`) });

  const duplicate = (c: Config) => {
    const copy = cloneConfig(c);
    copy.id = newId();
    copy.builtin = false;
    copy.name = `${c.name} (복사)`;
    copy.rules = copy.rules.map((r) => ({ ...r, id: newId(), builtin: false }));
    saveConfig.mutate(copy, {
      onSuccess: () => navigate(`/app/settings/${copy.id}`),
      onError: (e) => toast.error(`복제 실패: ${(e as Error).message}`),
    });
  };

  const remove = (c: Config) => {
    if (!window.confirm(`"${c.name}" 설정을 삭제할까요?`)) return;
    deleteConfig.mutate(c.id, {
      onSuccess: () => { if (activeId === c.id) updateSettings.mutate({ activeConfigId: null }); },
      onError: (e) => toast.error(`삭제 실패: ${(e as Error).message}`),
    });
  };

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const outcome = await importConfigFile(file, configs);
    if (!outcome.ok) { setImportErrors(outcome.errors); return; }
    setImportErrors([]);
    saveConfig.mutate(outcome.config, {
      onSuccess: () => toast.success(`"${outcome.config.name}" 설정을 가져왔습니다.`),
      onError: (err) => toast.error(`가져오기 실패: ${(err as Error).message}`),
    });
  };

  const createNew = () => {
    const base = cloneConfig(configs[0]);
    base.id = newId();
    base.builtin = false;
    base.name = "새 설정";
    base.description = "";
    base.rules = [];
    saveConfig.mutate(base, { onSuccess: () => navigate(`/app/settings/${base.id}`) });
  };

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">설정</h2>
        <div className="flex gap-2">
          <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={onImport} />
          {LOCAL_MODE && <Button variant="outline" onClick={() => setSeedOpen(true)}>테스트 데이터</Button>}
          <Button variant="outline" onClick={() => fileInput.current?.click()}>가져오기</Button>
          <Button onClick={createNew} disabled={isLoading}>새 설정</Button>
        </div>
      </div>

      {importErrors.length > 0 && (
        <Card className="p-3 mb-4 border-destructive bg-red-50 text-sm">
          <p className="font-semibold text-destructive mb-1">파일을 가져올 수 없습니다.</p>
          <ul className="list-disc pl-5">{importErrors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </Card>
      )}

      <div className="flex flex-col gap-2">
        {configs.map((c) => (
          <Card key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium truncate">{c.name}</span>
                {c.builtin && <Badge variant="secondary">기본 제공</Badge>}
                {c.id === activeId && <Badge>사용 중</Badge>}
              </div>
              <p className="text-xs text-muted-foreground truncate">{c.description || `규칙 ${c.rules.length}개`}</p>
            </div>
            <div className="flex gap-1 shrink-0">
              {c.id !== activeId && <Button size="sm" variant="outline" onClick={() => activate(c.id)}>사용</Button>}
              <Button size="sm" variant="ghost" onClick={() => navigate(`/app/settings/${c.id}`)}>열기</Button>
              <Button size="sm" variant="ghost" onClick={() => duplicate(c)}>복제</Button>
              <Button size="sm" variant="ghost" onClick={() => exportConfig(c)}>내보내기</Button>
              {!c.builtin && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(c)}>삭제</Button>}
            </div>
          </Card>
        ))}
      </div>

      <OnboardingDialog open={needsOnboarding} onChoose={activate} />
      {LOCAL_MODE && <SeedDataDialog open={seedOpen} onOpenChange={setSeedOpen} />}
    </div>
  );
}
