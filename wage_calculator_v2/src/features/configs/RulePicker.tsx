import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRules } from "@/data/hooks";
import { builtinRules, type CustomDayType, type Rule } from "@/engine";
import { CATEGORY_LABELS, describeRule } from "@/lib/describeRule";

interface Props {
  open: boolean;
  customTypes: CustomDayType[];
  onClose: () => void;
  onPick: (rule: Rule) => void;
}

function RuleRows({ rules, customTypes, onPick }: { rules: Rule[]; customTypes: CustomDayType[]; onPick: (r: Rule) => void }) {
  if (rules.length === 0) return <p className="text-sm text-muted-foreground p-2">규칙이 없습니다.</p>;
  return (
    <ul className="flex flex-col gap-2 max-h-[50vh] overflow-auto">
      {rules.map((r) => (
        <li key={r.id} className="flex items-center gap-3 border rounded-md p-2">
          <Badge variant="secondary">{CATEGORY_LABELS[r.category]}</Badge>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{r.name}</div>
            <div className="text-xs text-muted-foreground truncate">{describeRule(r, customTypes)}</div>
          </div>
          <Button size="sm" onClick={() => onPick(r)}>추가</Button>
        </li>
      ))}
    </ul>
  );
}

export default function RulePicker({ open, customTypes, onClose, onPick }: Props) {
  const { data: mine = [] } = useRules();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>규칙 추가</DialogTitle></DialogHeader>
        <Tabs defaultValue="mine">
          <TabsList>
            <TabsTrigger value="mine">내 규칙</TabsTrigger>
            <TabsTrigger value="builtin">기본 규칙</TabsTrigger>
          </TabsList>
          <TabsContent value="mine"><RuleRows rules={mine} customTypes={customTypes} onPick={onPick} /></TabsContent>
          <TabsContent value="builtin"><RuleRows rules={builtinRules()} customTypes={customTypes} onPick={onPick} /></TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
