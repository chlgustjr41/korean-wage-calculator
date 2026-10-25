import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CustomDayType, Rule } from "@/engine";
import { CATEGORY_LABELS, describeRule } from "@/lib/describeRule";

interface Props {
  rules: Rule[];
  customTypes: CustomDayType[];
  readOnly: boolean;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, delta: -1 | 1) => void;
}

export default function RuleList({ rules, customTypes, readOnly, onEdit, onRemove, onMove }: Props) {
  if (rules.length === 0) return <p className="text-sm text-muted-foreground">규칙이 없습니다. 규칙을 추가하세요.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {rules.map((rule, i) => (
        <li key={rule.id} className="flex items-center gap-3 bg-white rounded-md border p-3">
          <Badge variant="secondary" className="shrink-0">{CATEGORY_LABELS[rule.category]}</Badge>
          <div className="min-w-0 flex-1">
            <div className="font-medium truncate">{rule.name}</div>
            <div className="text-xs text-muted-foreground truncate">{describeRule(rule, customTypes)}</div>
          </div>
          {!readOnly && (
            <div className="flex gap-1 shrink-0">
              <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => onMove(i, -1)} aria-label="위로"><ArrowUp className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" disabled={i === rules.length - 1} onClick={() => onMove(i, 1)} aria-label="아래로"><ArrowDown className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" onClick={() => onEdit(i)} aria-label="편집"><Pencil className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" className="text-destructive" onClick={() => onRemove(i)} aria-label="제거"><Trash2 className="h-4 w-4" /></Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
