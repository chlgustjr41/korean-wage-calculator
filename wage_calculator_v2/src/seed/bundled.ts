// The private export of the old app, bundled only in local mode and only when seed/original-export.json exists.
// The file is git-ignored. The env check lets production builds drop the import so real data never ships.
const modules: Record<string, unknown> =
  import.meta.env.VITE_LOCAL_MODE === "1"
    ? import.meta.glob("../../seed/original-export.json", { eager: true, import: "default" })
    : {};

export const bundledLegacyExport: unknown = Object.values(modules)[0] ?? null;
