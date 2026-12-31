/** An answer that is not a success, with the same codes as the API. It also undoes everything the request changed. */
export class Refusal extends Error {
  readonly status: number;
  readonly fields: string[];

  constructor(status: number, code: string, ...fields: string[]) {
    super(code);
    this.status = status;
    this.fields = fields;
  }
}
