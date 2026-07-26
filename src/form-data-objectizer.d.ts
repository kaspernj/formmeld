declare module "form-data-objectizer" {
  export default class FormDataObjectizer {
    treatInitial(
      key: string,
      value: unknown,
      result: Record<string, unknown>
    ): void
  }
}
