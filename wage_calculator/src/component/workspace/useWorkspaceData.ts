import * as React from "react";
import { useQueryClient } from "react-query";
import { BasicInfo } from "../../database/component/BasicInfo";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { useBasicInfo, useModifyBasicInfo } from "../../database/dataHook/useBasicInfo";
import {
  useArchivedWorkers,
  useModifyWorkerInfo,
  useModifyWorkersAndArchive,
  useWorkerInfo,
} from "../../database/dataHook/useWorkerInfo";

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
  const archivedQuery = useArchivedWorkers({ retry: false, refetchOnWindowFocus: false });
  const { mutate: pushRoster, isLoading: savingRoster } = useModifyWorkersAndArchive();

  const basicInfo = basicQuery.data ?? EMPTY_BASIC_INFO;
  const workers = React.useMemo(() => workersQuery.data ?? [], [workersQuery.data]);
  const archived = React.useMemo(() => archivedQuery.data ?? [], [archivedQuery.data]);
  // Writing the archive before it was read would replace it with an empty list.
  const archiveReady = archivedQuery.isSuccess;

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

  /** For a change that touches the archive: both lists in one write. */
  const saveRoster = React.useCallback(
    (nextWorkers: WorkerInfo[], nextArchived: WorkerInfo[]) => {
      if (!archiveReady) return;
      queryClient.setQueryData(["workerInfo"], nextWorkers);
      queryClient.setQueryData(["archivedWorkers"], nextArchived);
      pushRoster({ workers: nextWorkers, archived: nextArchived });
    },
    [queryClient, pushRoster, archiveReady]
  );

  return {
    basicInfo,
    workers,
    archived,
    archiveReady,
    loading: basicQuery.isLoading || workersQuery.isLoading || archivedQuery.isLoading,
    saving: savingBasic || savingWorkers || savingRoster,
    saveWorkers,
    saveRoster,
    saveBasicInfo,
  };
};
