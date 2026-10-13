import * as React from "react";
import { useEffect, useState } from "react";
import { pullBasicInfo, pushWorkersInfo, pullWorkersInfo } from "../../database/api/api";
import { auth } from "../../database/authentication/firebaseAuthentifcation";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Separator } from "../ui/separator";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Pencil, Trash2, PlusCircle } from "lucide-react";

export const WorkerInfoPanelV2: React.FC = () => {
  const [workers, setWorkers] = useState<WorkerInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [isChanged, setIsChanged] = useState(false);
  const [uid, setUid] = useState("");
  const [minimumWage, setMinimumWage] = useState("0");

  // Add dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addWage, setAddWage] = useState("");

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editWage, setEditWage] = useState("");
  const [editIndex, setEditIndex] = useState<number | null>(null);

  // Delete dialog
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);

  useEffect(() => {
    auth.onAuthStateChanged(() => {
      if (auth.currentUser !== null) {
        setUid(auth.currentUser.uid);
        pullWorkersInfo(auth.currentUser.uid).then(
          (info) => { setWorkers(info); setLoading(false); },
          (errorStr) => { if (errorStr.indexOf("do not exist") !== -1) setLoading(false); }
        );
        pullBasicInfo(auth.currentUser.uid).then((info) => {
          setMinimumWage(info.minimumWage.toString());
        });
      }
    });
  }, []);

  useEffect(() => {
    if (isChanged) {
      pushWorkersInfo(workers, uid).then(() => setIsChanged(false));
    }
  }, [isChanged]);

  const handleAddWorker = () => {
    if (!addName) return;
    let array = workers;
    array.push({
      name: addName,
      wage: +addWage,
      weeklyHours: ["", "", "", "", "", ""],
      dayNightHours: ["", ""],
      holidayHour: [""],
    });
    setWorkers(array);
    setIsChanged(true);
    setAddOpen(false);
  };

  const handleEditWorker = () => {
    if (editIndex === null) return;
    let array = workers;
    array[editIndex] = {
      name: editName,
      wage: +editWage,
      weeklyHours: workers[editIndex].weeklyHours,
      dayNightHours: workers[editIndex].dayNightHours,
      holidayHour: workers[editIndex].holidayHour,
    };
    setWorkers(array);
    setIsChanged(true);
    setEditOpen(false);
  };

  const handleDeleteWorker = () => {
    if (deleteIndex === null) return;
    let array = workers;
    array.splice(deleteIndex, 1);
    setWorkers(array);
    setIsChanged(true);
    setDeleteOpen(false);
  };

  if (loading) return null;

  return (
    <div className="p-6 max-w-lg">
      <h2 className="text-xl font-semibold mb-1">아르바이트생 정보 입력</h2>
      <Separator className="mb-6" />

      {/* Header row */}
      <div className="w-80 ml-12">
        <div className="bg-white border rounded-t px-3 py-1.5 text-center font-semibold text-sm">
          아르바이트생 정보
        </div>
      </div>

      {/* Worker list */}
      <div className="flex flex-col">
        {workers.map((info, i) => (
          <div key={i} className="flex items-center h-12">
            <div className="w-12 flex items-center justify-center font-semibold text-sm">
              {i + 1}
            </div>
            <div className="flex items-center justify-between w-80 border border-t-0 px-3">
              <span className="text-sm font-medium">
                {info.name}, {info.wage}원
              </span>
              <div className="flex">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-green-700"
                  onClick={() => {
                    setEditName(info.name);
                    setEditWage(info.wage.toString());
                    setEditIndex(i);
                    setEditOpen(true);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-green-700"
                  onClick={() => { setDeleteIndex(i); setDeleteOpen(true); }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}

        {/* Add button row */}
        <div className="flex items-center h-12">
          <div className="w-12" />
          <Button
            variant="ghost"
            className="w-80 h-12 border border-t-0 rounded-none rounded-b justify-center text-green-700 hover:text-green-800 hover:bg-green-50"
            onClick={() => { setAddName(""); setAddWage(""); setAddOpen(true); }}
          >
            <PlusCircle className="h-6 w-6" />
          </Button>
        </div>
      </div>

      {/* Add Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="bg-white">
          <DialogHeader>
            <DialogTitle>아르바이트생 추가</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="add-name">이름</Label>
              <Input
                id="add-name"
                autoFocus
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="add-wage">시급</Label>
              <Input
                id="add-wage"
                type="number"
                step={100}
                value={addWage}
                onChange={(e) => setAddWage(e.target.value)}
                autoComplete="off"
              />
            </div>
            <Button
              variant="ghost"
              className="self-start p-0 h-auto text-sm text-muted-foreground"
              onClick={() => setAddWage(minimumWage)}
            >
              최저 시급으로 설정
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>취소</Button>
            <Button onClick={handleAddWorker}>추가</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="bg-white">
          <DialogHeader>
            <DialogTitle>아르바이트생 정보 변경</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-name">이름</Label>
              <Input
                id="edit-name"
                autoFocus
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-wage">시급</Label>
              <Input
                id="edit-wage"
                type="number"
                step={100}
                value={editWage}
                onChange={(e) => setEditWage(e.target.value)}
                autoComplete="off"
              />
            </div>
            <Button
              variant="ghost"
              className="self-start p-0 h-auto text-sm text-muted-foreground"
              onClick={() => setEditWage(minimumWage)}
            >
              최저 시급으로 설정
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>취소</Button>
            <Button onClick={handleEditWorker}>변경</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete AlertDialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>알르바이트생의 정보를 삭제하시겠습니까?</AlertDialogTitle>
            <AlertDialogDescription>
              삭제된 정보는 회복이 불가합니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteOpen(false)}>취소</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteWorker}>삭제</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
