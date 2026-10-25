import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BUILTIN_CONFIGS, findBuiltinConfig, type Config, type Rule, type Shift, type Worker } from "@/engine";
import { LOCAL_MODE, auth } from "./firebase";
import * as repo from "./repo";

const LOCAL_USER = { uid: "local", displayName: "로컬 사용자", email: null } as unknown as User;

export function useAuthUser() {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>(
    LOCAL_MODE ? { user: LOCAL_USER, loading: false } : { user: auth.currentUser, loading: true }
  );
  useEffect(() => {
    if (LOCAL_MODE) return;
    return onAuthStateChanged(auth, (user) => setState({ user, loading: false }));
  }, []);
  return state;
}

export function useUid(): string {
  const { user } = useAuthUser();
  return user?.uid ?? "";
}

export const qk = {
  settings: (uid: string) => ["settings", uid] as const,
  configs: (uid: string) => ["configs", uid] as const,
  rules: (uid: string) => ["rules", uid] as const,
  workers: (uid: string) => ["workers", uid] as const,
  shifts: (uid: string, months: string[]) => ["shifts", uid, months.join(",")] as const,
};

export function useSettings() {
  const uid = useUid();
  return useQuery({ queryKey: qk.settings(uid), queryFn: () => repo.readSettings(uid), enabled: !!uid });
}

export function useUpdateSettings() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (settings: repo.Settings) => repo.writeSettings(uid, settings),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.settings(uid) }),
  });
}

export function useUserConfigs() {
  const uid = useUid();
  return useQuery({ queryKey: qk.configs(uid), queryFn: () => repo.listConfigs(uid), enabled: !!uid });
}

/** Built-ins first, then the user's configs by name. */
export function useAllConfigs(): { configs: Config[]; isLoading: boolean } {
  const { data, isLoading } = useUserConfigs();
  const user = [...(data ?? [])].sort((a, b) => a.name.localeCompare(b.name, "ko"));
  return { configs: [...BUILTIN_CONFIGS, ...user], isLoading };
}

export function useConfigById(id: string | undefined): { config: Config | undefined; isLoading: boolean } {
  const { configs, isLoading } = useAllConfigs();
  if (!id) return { config: undefined, isLoading };
  return { config: findBuiltinConfig(id) ?? configs.find((c) => c.id === id), isLoading };
}

export function useActiveConfig(): { config: Config | undefined; isLoading: boolean; activeConfigId: string | null } {
  const settings = useSettings();
  const activeConfigId = settings.data?.activeConfigId ?? null;
  const { config, isLoading } = useConfigById(activeConfigId ?? undefined);
  return { config, isLoading: settings.isLoading || isLoading, activeConfigId };
}

export function useSaveConfig() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (config: Config) => repo.writeConfig(uid, config),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.configs(uid) }),
  });
}

export function useDeleteConfig() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repo.deleteConfig(uid, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.configs(uid) }),
  });
}

export function useRules() {
  const uid = useUid();
  return useQuery({ queryKey: qk.rules(uid), queryFn: () => repo.listRules(uid), enabled: !!uid });
}

export function useSaveRule() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rule: Rule) => repo.writeRule(uid, rule),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.rules(uid) }),
  });
}

export function useDeleteRule() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repo.deleteRule(uid, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.rules(uid) }),
  });
}

export function useWorkers() {
  const uid = useUid();
  return useQuery({ queryKey: qk.workers(uid), queryFn: () => repo.listWorkers(uid), enabled: !!uid });
}

export function useSaveWorker() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (worker: Worker) => repo.writeWorker(uid, worker),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workers(uid) }),
  });
}

export function useDeleteWorker() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repo.deleteWorker(uid, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workers(uid) }),
  });
}

export function useShifts(months: string[]) {
  const uid = useUid();
  return useQuery({ queryKey: qk.shifts(uid, months), queryFn: () => repo.listShifts(uid, months), enabled: !!uid && months.length > 0 });
}

export function useSaveShift() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (shift: Shift) => repo.writeShift(uid, shift),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shifts", uid] }),
  });
}

export function useDeleteShift() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (shift: Pick<Shift, "id" | "date">) => repo.deleteShift(uid, shift),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shifts", uid] }),
  });
}
