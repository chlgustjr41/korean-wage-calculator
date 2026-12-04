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
import { WorkerInfo } from "../component/WorkerInfo";
import { ARCHIVED_WORKERS_KEY, BASIC_INFO_ROUTE, WORKER_INFO_ROUTE } from "./apiRoutes";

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
    get(child(dbRef, WORKER_INFO_ROUTE.replace("{uid}", uid)))
      .then((snapshot) => {
        if (snapshot.exists()) {
          // The node can exist with only archived workers in it (v1.4).
          resolve(snapshot.val()["workers"] ?? []);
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
