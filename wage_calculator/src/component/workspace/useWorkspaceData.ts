import * as React from "react";
import { useQueryClient } from "react-query";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { useBasicInfo, useModifyBasicInfo } from "../../database/dataHook/useBasicInfo";
import { useModifyWorkerInfo, useWorkerInfo } from "../../database/dataHook/useWorkerInfo";

/** A new account has no settings yet; the original screen starts those at zero. */
export const EMPTY_BASIC_INFO: BasicInfo = {
  minimumWage: 0,
  lateNightWorkMultiplier: 0,
  holidayAllowanceMinimumWorkTime: 0,
  weeklyWorkingDays: 0,
};

/** Reads and saves the same Firebase data as the original screens. */
export const useWorkspaceData = () => {
  const queryClient = useQueryClient();
  // "does not exist" is the normal answer for a new account, so do not retry it.
  const basicQuery = useBasicInfo({ retry: false, refetchOnWindowFocus: false });
  const workersQuery = useWorkerInfo({ retry: false, refetchOnWindowFocus: false });
  const { mutate: pushBasicInfo, isLoading: savingBasic } = useModifyBasicInfo();
  const { mutate: pushWorkers, isLoading: savingWorkers } = useModifyWorkerInfo();

  const basicInfo = basicQuery.data ?? EMPTY_BASIC_INFO;
  const workers = React.useMemo(() => workersQuery.data ?? [], [workersQuery.data]);

  const saveWorkers = React.useCallback(
    (next: WorkerInfo[]) => {
      queryClient.setQueryData(["workerInfo"], next);
      pushWorkers(next);
    },
    [queryClient, pushWorkers]
  );

  const saveBasicInfo = React.useCallback(
    (next: BasicInfo) => {
      queryClient.setQueryData(["basicInfo"], next);
      pushBasicInfo(next);
    },
    [queryClient, pushBasicInfo]
  );

  return {
    basicInfo,
    workers,
    loading: basicQuery.isLoading || workersQuery.isLoading,
    saving: savingBasic || savingWorkers,
    saveWorkers,
    saveBasicInfo,
  };
};
