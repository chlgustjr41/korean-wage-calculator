import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Effect } from "@/engine";
import RateBaseToggle from "./RateBaseToggle";

interface Props {
  value: Effect;
  minimumWage: number;
  onChange: (next: Effect) => void;
}

export default function EffectEditor({ value, minimumWage, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <RadioGroup value={value.mode} onValueChange={(mode) => onChange({ ...value, mode: mode as Effect["mode"] })} className="flex flex-col gap-2">
        <label className="flex items-start gap-2 text-sm">
          <RadioGroupItem value="multiplier" className="mt-1" />
          <span><b>배율</b>: 그 시간의 시급을 R × 값으로 바꿉니다. 배율 규칙이 여러 개 겹치면 시간당 금액이 가장 큰 하나만 적용됩니다.</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <RadioGroupItem value="addon" className="mt-1" />
          <span><b>가산</b>: R × 값을 그 시간에 더합니다. 다른 규칙과 항상 중복해서 적용됩니다.</span>
        </label>
      </RadioGroup>
      <div className="flex items-center gap-2">
        <Label>값</Label>
        <Input type="number" min={0} step={0.1} className="w-24" value={value.value} onChange={(e) => onChange({ ...value, value: Number(e.target.value) })} />
        <span className="text-sm text-muted-foreground">{value.mode === "multiplier" ? "예: 1.5 = 150%" : "예: 0.5 = +50%"}</span>
      </div>
      <RateBaseToggle value={value.rateBase} minimumWage={minimumWage} onChange={(rateBase) => onChange({ ...value, rateBase })} />
    </div>
  );
}
