export class MotifError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number,
    readonly suggestion: string,
  ) {
    super(message);
    this.name = "MotifError";
  }
}
