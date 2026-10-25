import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OFFICIAL_5PLUS, OFFICIAL_UNDER5 } from "@/engine";

interface Props {
  open: boolean;
  onChoose: (configId: string) => void;
}

export default function OnboardingDialog({ open, onChoose }: Props) {
  return (
    <Dialog open={open}>
      <DialogContent>
        <DialogHeader><DialogTitle>상시근로자 5인 이상입니까?</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">
          지난달 매일 일한 사람 수(사장님 제외, 아르바이트 포함)를 영업일수로 나눈 값이 5 이상이면 "5인 이상"입니다.
          5인 이상이면 연장·야간·휴일 가산과 공휴일 유급이 적용됩니다. 나중에 설정에서 바꿀 수 있습니다.
        </p>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onChoose(OFFICIAL_UNDER5.id)}>아니요, 4인 이하</Button>
          <Button onClick={() => onChoose(OFFICIAL_5PLUS.id)}>네, 5인 이상</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
