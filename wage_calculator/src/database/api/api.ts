import "firebase/firestore";
import {
  getDatabase,
  ref,
  get,
  update,
  remove,
  child,
} from "firebase/database";
import { apidb, auth } from "../authentication/firebaseAuthentifcation";
import { BasicInfo } from "../component/BasicInfo";
import { SheetRecord } from "../component/SheetRecord";
import { WorkerInfo } from "../component/WorkerInfo";
import { readSheetRecords } from "../../lib/sheetHistory";
import {
  ARCHIVED_WORKERS_KEY,
  BASIC_INFO_ROUTE,
  SHEET_HISTORY_KEY,
  SHEET_TITLE_KEY,
  WORKER_INFO_ROUTE,
} from "./apiRoutes";

const dbRef = ref(getDatabase());

export async function pushBasicInfo(
  info: BasicInfo,
  uid: string
): Promise<boolean> {
  return new Promise(function (resolve, reject) {
    get(ref(apidb, BASIC_INFO_ROUTE.replace("{uid}", uid)))
      .then((snapshot) => {
        if (snapshot.exists()) {
          updateBasicInfo(info);
        } else {
          addBasicInfo(info);
        }
        resolve(true);
      })
      .catch((err) => {
        reject(err);
      });
  });
}

export async function pushWorkersInfo(
  workersInfo: WorkerInfo[],
  uid: string
): Promise<boolean> {
  return new Promise(function (resolve, reject) {
    get(ref(apidb, WORKER_INFO_ROUTE.replace("{uid}", uid)))
      .then((snapshot) => {
        if (snapshot.exists()) {
          updateWorkersInfo(workersInfo);
        } else {
          addWorkersInfo(workersInfo);
        }
        resolve(true);
      })
      .catch((err) => {
        reject(err);
      });
  });
}

export async function pullBasicInfo(uid: string): Promise<BasicInfo> {
  return new Promise(function (resolve, reject) {
    get(child(dbRef, BASIC_INFO_ROUTE.replace("{uid}", uid)))
      .then((snapshot) => {
        if (snapshot.exists()) {
          resolve(snapshot.val());
        } else {
          reject("Basic information do not exist");
        }
      })
      .catch((err) => {
        reject(err.message);
      });
  });
}

export async function pullWorkersInfo(uid: string): Promise<Array<WorkerInfo>> {
  return new Promise(function (resolve, reject) {
    // Only the active list is read: the node also holds the archive (v1.4) and the past
    // timesheets (v1.6), which grow every month and are fetched where they are shown.
    get(child(dbRef, WORKER_INFO_ROUTE.replace("{uid}", uid) + "workers"))
      .then((snapshot) => {
        if (snapshot.exists()) {
          resolve(snapshot.val() ?? []);
        } else {
          reject("Workers information do not exist");
        }
      })
      .catch((err) => {
        reject(err.message);
      });
  });
}

async function updateBasicInfo(info: BasicInfo) {
  if (auth.currentUser) {
    // update() changes only the fields named here. The original settings screen sends just the
    // four numbers, and must not erase the 추가 수당 kinds saved by the new screen.
    const fields: Record<string, unknown> = {
      minimumWage: info.minimumWage,
      lateNightWorkMultiplier: info.lateNightWorkMultiplier,
      holidayAllowanceMinimumWorkTime: info.holidayAllowanceMinimumWorkTime,
      weeklyWorkingDays: info.weeklyWorkingDays,
    };
    if (info.extraPayItems) fields.extraPayItems = JSON.parse(JSON.stringify(info.extraPayItems));
    // The custom worker fields (v1.4). An empty list removes the key; the flag says it was set on purpose.
    if (info.workerFieldsSet) {
      fields.workerFieldsSet = true;
      fields.workerFields = JSON.parse(JSON.stringify(info.workerFields ?? []));
    }
    update(ref(apidb, BASIC_INFO_ROUTE.replace("{uid}", auth.currentUser.uid)), fields);
  }
}

async function updateWorkersInfo(info: WorkerInfo[]) {
  if (auth.currentUser) {
    // update(), not set(): the archive of deactivated workers (v1.4) is kept beside "workers" in
    // this node, and saving the active list, from either design, must not erase it.
    update(ref(apidb, WORKER_INFO_ROUTE.replace("{uid}", auth.currentUser.uid)), {
      workers: JSON.parse(JSON.stringify(info)),
    });
  }
}

async function addBasicInfo(info: BasicInfo) {
  if (auth.currentUser) {
    const updates = {
      [BASIC_INFO_ROUTE.replace("{uid}", auth.currentUser.uid)]: JSON.parse(JSON.stringify(info))
    };

    update(ref(apidb), updates);
  }
}

async function addWorkersInfo(info: WorkerInfo[]) {
  if (auth.currentUser) {
    const workersInfo = {
      workers: JSON.parse(JSON.stringify(info)),
    };

    const updates = {
      [WORKER_INFO_ROUTE.replace("{uid}", auth.currentUser.uid)]: workersInfo
    };

    update(ref(apidb), updates);
  }
}

/** The workers who were deactivated (v1.4), kept beside the active list. */
export async function pullArchivedWorkers(uid: string): Promise<Array<WorkerInfo>> {
  const snapshot = await get(child(dbRef, WORKER_INFO_ROUTE.replace("{uid}", uid) + ARCHIVED_WORKERS_KEY));
  if (!snapshot.exists()) return [];
  const stored = snapshot.val();
  return (Array.isArray(stored) ? stored : Object.values(stored)).filter(Boolean) as WorkerInfo[];
}

/**
 * Saves the active list and the archive in one write, so a worker moving between
 * them is never in both or in neither.
 */
export async function pushWorkersAndArchive(
  workersInfo: WorkerInfo[],
  archived: WorkerInfo[],
  uid: string
): Promise<boolean> {
  await update(ref(apidb, WORKER_INFO_ROUTE.replace("{uid}", uid)), {
    workers: JSON.parse(JSON.stringify(workersInfo)),
    [ARCHIVED_WORKERS_KEY]: JSON.parse(JSON.stringify(archived)),
  });
  return true;
}

/**
 * The title given to the timesheet being filled in (v1.6).
 * null while none is recorded (the timesheet was never exported; a default is offered then); "" after an export without a title.
 */
export async function pullSheetTitle(uid: string): Promise<string | null> {
  const snapshot = await get(child(dbRef, WORKER_INFO_ROUTE.replace("{uid}", uid) + SHEET_TITLE_KEY));
  const stored = snapshot.exists() ? snapshot.val() : null;
  return typeof stored === "string" ? stored : null;
}

export async function pushSheetTitle(title: string, uid: string): Promise<boolean> {
  // "" is stored as it is: it says an export was made without a title, which a missing key would not.
  await update(ref(apidb, WORKER_INFO_ROUTE.replace("{uid}", uid)), { [SHEET_TITLE_KEY]: title });
  return true;
}

/** The timesheets put away by 초기화 (v1.6), newest first. */
export async function pullSheetHistory(uid: string): Promise<SheetRecord[]> {
  const snapshot = await get(child(dbRef, WORKER_INFO_ROUTE.replace("{uid}", uid) + SHEET_HISTORY_KEY));
  return snapshot.exists() ? readSheetRecords(snapshot.val()) : [];
}

export interface SheetReset {
  /** the active workers with their hours cleared */
  workers: WorkerInfo[];
  /** the archive with its hours cleared; left out when the archive was not read */
  archived?: WorkerInfo[];
  /** the timesheet as it was; left out when it was empty or is not to be kept */
  record?: SheetRecord;
}

/**
 * 초기화 as one write: the record is added and the hours are cleared together, so the hours
 * are never gone without the record being there.
 */
export async function pushSheetReset(reset: SheetReset, uid: string): Promise<boolean> {
  const changes: Record<string, unknown> = { workers: JSON.parse(JSON.stringify(reset.workers)) };
  if (reset.archived) changes[ARCHIVED_WORKERS_KEY] = JSON.parse(JSON.stringify(reset.archived));
  if (reset.record) changes[`${SHEET_HISTORY_KEY}/${reset.record.id}`] = JSON.parse(JSON.stringify(reset.record));
  // The title belonged to the timesheet that is gone now, kept or not; the next one starts without one.
  changes[SHEET_TITLE_KEY] = null;
  await update(ref(apidb, WORKER_INFO_ROUTE.replace("{uid}", uid)), changes);
  return true;
}

export async function removeSheetRecord(id: string, uid: string): Promise<boolean> {
  await update(ref(apidb, WORKER_INFO_ROUTE.replace("{uid}", uid)), { [`${SHEET_HISTORY_KEY}/${id}`]: null });
  return true;
}
