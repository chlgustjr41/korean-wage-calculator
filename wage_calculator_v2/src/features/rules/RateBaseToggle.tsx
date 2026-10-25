import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { RateBase } from "@/engine";

interface Props {
  value: RateBase;
  minimumWage: number;
  onChange: (next: RateBase) => void;
}

export default function RateBaseToggle({ value, minimumWage, onChange }: Props) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={value === "minimumWage"} onCheckedChange={(c) => onChange(c ? "minimumWage" : "workerWage")} />
      <Label htmlFor={id} className="text-sm">
        계산 시 R을 설정된 최저시급({minimumWage.toLocaleString()}원)으로 사용
      </Label>
    </div>
  );
}
