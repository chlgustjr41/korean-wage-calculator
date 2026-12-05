import { useMutation, useQuery, UseQueryOptions } from "react-query"
import { auth } from "../authentication/firebaseAuthentifcation"
import { pullSheetHistory, pullSheetTitle, pushSheetReset, pushSheetTitle, removeSheetRecord, SheetReset } from "../api/api"
import { SheetRecord } from "../component/SheetRecord"

const uid = (): string => {
    if (!auth.currentUser) throw Error("There is no current user")
    return auth.currentUser.uid
}

/** The title of the timesheet being filled in (v1.6); null while none was decided on. */
export const useSheetTitle = (options?: UseQueryOptions<string | null>) => {
    return useQuery<string | null>(["sheetTitle"], () => pullSheetTitle(uid()), options);
};
export const useModifySheetTitle = () => {
    return useMutation(["sheetTitle"], (title: string) => pushSheetTitle(title, uid()))
}

/** The timesheets put away by 초기화 (v1.6), newest first. */
export const useSheetHistory = (options?: UseQueryOptions<SheetRecord[]>) => {
    return useQuery<SheetRecord[]>(["sheetHistory"], () => pullSheetHistory(uid()), options);
};
/** 초기화: the record and the cleared hours in one write. */
export const useResetSheet = () => {
    return useMutation(["sheetReset"], (reset: SheetReset) => pushSheetReset(reset, uid()))
}
export const useRemoveSheetRecord = () => {
    return useMutation(["sheetHistoryRemove"], (id: string) => removeSheetRecord(id, uid()))
}
