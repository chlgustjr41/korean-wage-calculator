import * as React from "react";
import { useEffect, useState } from "react";
import { pushBasicInfo, pullBasicInfo } from "../../database/api/api";
import { auth } from "../../database/authentication/firebaseAuthentifcation";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Separator } from "../ui/separator";

export const MainMenuPanelV2: React.FC = () => {
  const [minimumWage, setMinimumWage] = useState("0");
  const [lateNightWorkMultiplier, setLateNightWorkMultiplier] = useState("0");
  const [holidayAllowanceMinimumWorkTime, setHolidayAllowanceMinimumWorkTime] = useState("0");
  const [weeklyWorkingDays, setWeeklyWorkingDays] = useState("0");
  const [uid, setUid] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    auth.onAuthStateChanged(() => {
      if (auth.currentUser !== null) {
        setUid(auth.currentUser.uid);
        pullBasicInfo(auth.currentUser.uid).then(
          (info) => {
            setMinimumWage(info.minimumWage.toString());
            setLateNightWorkMultiplier(info.lateNightWorkMultiplier.toString());
            setHolidayAllowanceMinimumWorkTime(info.holidayAllowanceMinimumWorkTime.toString());
            setWeeklyWorkingDays(info.weeklyWorkingDays.toString());
          },
          (errorStr) => {
            if (errorStr.indexOf("do not exist") !== -1) {
              pushBasicInfo(
                { minimumWage: 0, lateNightWorkMultiplier: 0, holidayAllowanceMinimumWorkTime: 0, weeklyWorkingDays: 0 },
                auth.currentUser!.uid
              );
            }
          }
        ).then(() => setLoading(false));
      }
    });
  }, []);

  const onMinimumWageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMinimumWage(e.target.value);
    pushBasicInfo({
      minimumWage: +e.target.value,
      lateNightWorkMultiplier: +lateNightWorkMultiplier,
      holidayAllowanceMinimumWorkTime: +holidayAllowanceMinimumWorkTime,
      weeklyWorkingDays: +weeklyWorkingDays,
    }, uid);
  };

  const onLateNightWorkMultiplierChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLateNightWorkMultiplier(e.target.value);
    pushBasicInfo({
      minimumWage: +minimumWage,
      lateNightWorkMultiplier: +e.target.value,
      holidayAllowanceMinimumWorkTime: +holidayAllowanceMinimumWorkTime,
      weeklyWorkingDays: +weeklyWorkingDays,
    }, uid);
  };

  const onHolidayAllowanceMinimumWorkTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setHolidayAllowanceMinimumWorkTime(e.target.value);
    pushBasicInfo({
      minimumWage: +minimumWage,
      lateNightWorkMultiplier: +lateNightWorkMultiplier,
      holidayAllowanceMinimumWorkTime: +e.target.value,
      weeklyWorkingDays: +weeklyWorkingDays,
    }, uid);
  };

  const onWeeklyWorkingDaysChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setWeeklyWorkingDays(e.target.value);
    pushBasicInfo({
      minimumWage: +minimumWage,
      lateNightWorkMultiplier: +lateNightWorkMultiplier,
      holidayAllowanceMinimumWorkTime: +holidayAllowanceMinimumWorkTime,
      weeklyWorkingDays: +e.target.value,
    }, uid);
  };

  if (loading) return null;

  return (
    <div className="p-6 max-w-lg">
      <h2 className="text-xl font-semibold mb-1">계산기 기본 정보 입력</h2>
      <Separator className="mb-6" />

      <div className="flex flex-col gap-5">
        {/* minimumWage */}
        <div className="flex items-center justify-between gap-4">
          <Label className="text-base whitespace-nowrap">최저 시급</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              className="w-28"
              value={minimumWage}
              step={100}
              onChange={onMinimumWageChange}
              onFocus={(e) => { if (e.target.value === "0") setMinimumWage(""); }}
              onBlur={(e) => { if (e.target.value === "") setMinimumWage("0"); }}
            />
            <span className="text-base">원</span>
          </div>
        </div>

        {/* lateNightWorkMultiplier */}
        <div className="flex items-center justify-between gap-4">
          <Label className="text-base whitespace-nowrap">야간 수당 비율</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              className="w-28"
              value={lateNightWorkMultiplier}
              step={0.1}
              onChange={onLateNightWorkMultiplierChange}
              onFocus={(e) => { if (e.target.value === "0") setLateNightWorkMultiplier(""); }}
              onBlur={(e) => { if (e.target.value === "") setLateNightWorkMultiplier("0"); }}
            />
            <span className="text-base">배</span>
          </div>
        </div>

        {/* holidayAllowanceMinimumWorkTime */}
        <div className="flex items-center justify-between gap-4">
          <Label className="text-base whitespace-nowrap">주휴 수당 최소 근무 시간</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              className="w-28"
              value={holidayAllowanceMinimumWorkTime}
              step={1}
              onChange={onHolidayAllowanceMinimumWorkTimeChange}
              onFocus={(e) => { if (e.target.value === "0") setHolidayAllowanceMinimumWorkTime(""); }}
              onBlur={(e) => { if (e.target.value === "") setHolidayAllowanceMinimumWorkTime("0"); }}
            />
            <span className="text-base">시간</span>
          </div>
        </div>

        {/* weeklyWorkingDays */}
        <div className="flex items-center justify-between gap-4">
          <Label className="text-base whitespace-nowrap">주 근무 일수</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              className="w-28"
              value={weeklyWorkingDays}
              step={1}
              onChange={onWeeklyWorkingDaysChange}
              onFocus={(e) => { if (e.target.value === "0") setWeeklyWorkingDays(""); }}
              onBlur={(e) => { if (e.target.value === "") setWeeklyWorkingDays("0"); }}
            />
            <span className="text-base">일</span>
          </div>
        </div>
      </div>
    </div>
  );
};
