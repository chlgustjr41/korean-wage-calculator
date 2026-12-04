import { useMutation, useQuery, UseQueryOptions } from "react-query"
import { auth } from "../authentication/firebaseAuthentifcation"
import { pullArchivedWorkers, pullWorkersInfo, pushWorkersAndArchive, pushWorkersInfo } from "../api/api"
import { WorkerInfo } from "../component/WorkerInfo"

const fetchWorkerInfo = () => {
    if (!auth.currentUser) throw Error("There is no current user")
    return pullWorkersInfo(auth.currentUser.uid)
}
export const useWorkerInfo = (options?: UseQueryOptions<WorkerInfo[]>) => {
    return useQuery<WorkerInfo[]>(["workerInfo"], () => fetchWorkerInfo(), options);
};

const modifyWorkerInfo = (info: WorkerInfo[]) => {
    if (!auth.currentUser) throw Error("There is no current user")
    return pushWorkersInfo(info, auth.currentUser.uid)
}
export const useModifyWorkerInfo = () => {
    return useMutation(["workerInfo"], (info: WorkerInfo[]) => modifyWorkerInfo(info))
}

const fetchArchivedWorkers = () => {
    if (!auth.currentUser) throw Error("There is no current user")
    return pullArchivedWorkers(auth.currentUser.uid)
}
/** The deactivated workers (v1.4). */
export const useArchivedWorkers = (options?: UseQueryOptions<WorkerInfo[]>) => {
    return useQuery<WorkerInfo[]>(["archivedWorkers"], () => fetchArchivedWorkers(), options);
};

const modifyWorkersAndArchive = (state: { workers: WorkerInfo[]; archived: WorkerInfo[] }) => {
    if (!auth.currentUser) throw Error("There is no current user")
    return pushWorkersAndArchive(state.workers, state.archived, auth.currentUser.uid)
}
/** Saves the active list and the archive together (v1.4). */
export const useModifyWorkersAndArchive = () => {
    return useMutation(["workersAndArchive"], (state: { workers: WorkerInfo[]; archived: WorkerInfo[] }) => modifyWorkersAndArchive(state))
}
