export type DomainErrorCode =
  | "validation"
  | "conflict"
  | "content_too_large"
  | "category_depth"
  | "category_cycle"
  | "category_in_use"
  | "not_found"
  | "slug_taken";

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
