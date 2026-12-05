import * as React from "react";
import { useQueryClient } from "react-query";
import { SheetReset } from "../../database/api/api";
import { BasicInfo } from "../../database/component/BasicInfo";
import { SheetRecord } from "../../database/component/SheetRecord";
import { WorkerInfo } from "../../database/component/WorkerInfo";
import { useBasicInfo, useModifyBasicInfo } from "../../database/dataHook/useBasicInfo";
import {
  useModifySheetTitle,
  useRemoveSheetRecord,
  useResetSheet,
  useSheetHistory,
  useSheetTitle,
} from "../../database/dataHook/useSheetHistory";
import {
  useArchivedWorkers,
  useModifyWorkerInfo,
  useModifyWorkersAndArchive,
  useWorkerInfo,
} from "../../database/dataHook/useWorkerInfo";
import { cleanSheetTitle } from "../../lib/sheetHistory";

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
  const titleQuery = useSheetTitle({ retry: false, refetchOnWindowFocus: false });
  const { mutate: pushTitle, isLoading: savingTitle } = useModifySheetTitle();
  const { mutate: pushReset, isLoading: resetting } = useResetSheet();

  const basicInfo = basicQuery.data ?? EMPTY_BASIC_INFO;
  const workers = React.useMemo(() => workersQuery.data ?? [], [workersQuery.data]);
  const archived = React.useMemo(() => archivedQuery.data ?? [], [archivedQuery.data]);
  // Writing the archive before it was read would replace it with an empty list.
  const archiveReady = archivedQuery.isSuccess;
  // null: no title is recorded, because this timesheet was never exported. "": exported without a title.
  const sheetTitle = titleQuery.data ?? null;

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

  /** Records the title an export was made with: on top of the next export, and the record's name after 초기화. */
  const saveSheetTitle = React.useCallback(
    (title: string) => {
      const next = cleanSheetTitle(title);
      // Compared with null as well: an export without a title is recorded as such.
      if (next === (queryClient.getQueryData<string | null>(["sheetTitle"]) ?? null)) return;
      queryClient.setQueryData(["sheetTitle"], next);
      pushTitle(next);
    },
    [queryClient, pushTitle]
  );

  /** 초기화: the cleared hours and the record of what was there, in one write. */
  const resetSheet = React.useCallback(
    (reset: SheetReset) => {
      queryClient.setQueryData(["workerInfo"], reset.workers);
      if (reset.archived) queryClient.setQueryData(["archivedWorkers"], reset.archived);
      queryClient.setQueryData(["sheetTitle"], null);
      if (reset.record) {
        const record = reset.record;
        // Only when the list is already on hand; otherwise 지난 근무표 reads it when it opens.
        queryClient.setQueryData<SheetRecord[] | undefined>(["sheetHistory"], (shown) =>
          shown ? [record, ...shown] : shown
        );
      }
      pushReset(reset);
    },
    [queryClient, pushReset]
  );

  return {
    basicInfo,
    workers,
    archived,
    archiveReady,
    loading: basicQuery.isLoading || workersQuery.isLoading || archivedQuery.isLoading,
    saving: savingBasic || savingWorkers || savingRoster || savingTitle || resetting,
    sheetTitle,
    saveSheetTitle,
    resetSheet,
    saveWorkers,
    saveRoster,
    saveBasicInfo,
  };
};

/** 지난 근무표: read when the tab is opened, since the list grows by one timesheet every month. */
export const useSheetHistoryData = () => {
  const queryClient = useQueryClient();
  const query = useSheetHistory({ retry: false, refetchOnWindowFocus: false });
  const { mutate: pushRemove } = useRemoveSheetRecord();

  const remove = React.useCallback(
    (id: string) => {
      queryClient.setQueryData<SheetRecord[] | undefined>(["sheetHistory"], (shown) =>
        shown?.filter((record) => record.id !== id)
      );
      pushRemove(id);
    },
    [queryClient, pushRemove]
  );

  return { records: query.data ?? [], loading: query.isLoading, failed: query.isError, remove };
};
