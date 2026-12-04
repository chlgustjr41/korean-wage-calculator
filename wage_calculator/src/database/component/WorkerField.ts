/** What a custom worker field holds: a line of text, or a yes/no checkbox. */
export type WorkerFieldKind = "text" | "check";

/**
 * One extra thing the shop keeps about each worker, next to the name and wage:
 * for example 전화번호. The list of these is the template for the add and edit forms.
 */
export interface WorkerField {
  /** stable key, also used as a Firebase key: letters and digits only */
  id: string;
  label: string;
  kind: WorkerFieldKind;
  /** a text field that must be filled in before a worker can be saved */
  required?: boolean;
}
