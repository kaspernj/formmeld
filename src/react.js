// @ts-check
import React, {
  createContext,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef
} from "react"
import {FormInputs} from "./form-inputs.js"

/** @type {React.Context<import("./form-inputs.js").FormInputs | null>} */
export const FormContext = createContext(
  /** @type {import("./form-inputs.js").FormInputs | null} */ (null)
)

/**
 * @returns {import("./form-inputs.js").FormInputs}
 */
export function useForm() {
  const form = useOptionalForm()

  if (!form) {
    throw new Error("useForm must be used inside Form")
  }

  return form
}

/**
 * Reads the current form when present.
 *
 * @returns {import("./form-inputs.js").FormInputs | null}
 */
export function useOptionalForm() {
  return useContext(FormContext)
}

/**
 * Owns the shared lifecycle mechanics for strict and optional field hooks.
 *
 * @param {import("./form-inputs.js").FormInputs | null} form
 * @param {string | null | undefined} name
 * @param {{applyValue: (value: unknown) => void, initialValue: unknown}} options
 * @returns {{setValue: (value: unknown) => void}}
 */
function useFieldRegistrationLifecycle(form, name, {applyValue, initialValue}) {
  const applyValueRef = useRef(applyValue)
  const initialValueRef = useRef(initialValue)
  const registrationRef = useRef(
    /** @type {import("./form-inputs.js").FieldRegistration | undefined} */ (undefined)
  )
  const handleRef = useRef({
    setValue: (/** @type {unknown} */ value) => {
      if (registrationRef.current) {
        registrationRef.current.setValue(value)
      }
    }
  })

  applyValueRef.current = applyValue
  initialValueRef.current = initialValue

  useLayoutEffect(() => {
    if (!form || typeof name !== "string" || name.length === 0) {
      return
    }

    const registration = form.registerField(name, {
      applyValue: (/** @type {unknown} */ value) => applyValueRef.current(value),
      initialValue: initialValueRef.current
    })

    registrationRef.current = registration

    return () => {
      registration.unregister()

      if (registrationRef.current === registration) {
        registrationRef.current = undefined
      }
    }
  }, [form, name])

  return handleRef.current
}

/**
 * Registers an uncontrolled field for its mounted lifecycle.
 *
 * @param {string} name
 * @param {{applyValue: (value: unknown) => void, initialValue: unknown}} options
 * @returns {{setValue: (value: unknown) => void}}
 */
export function useFieldRegistration(name, options) {
  const form = useForm()

  if (typeof name !== "string" || name.length === 0) {
    throw new Error("'name' is required")
  }

  return useFieldRegistrationLifecycle(form, name, options)
}

/**
 * Optionally registers an uncontrolled field when both form and name exist.
 *
 * @param {string | null | undefined} name
 * @param {{applyValue: (value: unknown) => void, initialValue: unknown}} options
 * @returns {{setValue: (value: unknown) => void}}
 */
export function useOptionalFieldRegistration(name, options) {
  const form = useOptionalForm()

  return useFieldRegistrationLifecycle(form, name, options)
}

/**
 * Owns the shared lifecycle mechanics for strict and optional reset hooks.
 *
 * @param {import("./form-inputs.js").FormInputs | null} form
 * @param {() => void} listener
 */
function useFormResetLifecycle(form, listener) {
  const listenerRef = useRef(listener)

  listenerRef.current = listener

  useLayoutEffect(() => {
    if (!form) {
      return
    }

    return form.onReset(() => listenerRef.current())
  }, [form])
}

/**
 * Runs the listener whenever the surrounding form is reset. The listener
 * observes the already-cleared form, so it can reset the input's own control.
 *
 * @param {() => void} listener
 */
export function useFormReset(listener) {
  const form = useForm()

  useFormResetLifecycle(form, listener)
}

/**
 * Runs the listener whenever a surrounding form is reset. Outside a form the
 * subscription stays inactive, so reusable inputs can render standalone.
 *
 * @param {() => void} listener
 */
export function useOptionalFormReset(listener) {
  const form = useOptionalForm()

  useFormResetLifecycle(form, listener)
}

/**
 * @template [TFormElement=unknown]
 * @typedef {object} FormProps
 * @property {React.ReactNode} [children]
 * @property {import("./form-inputs.js").FormInputs} [form]
 * @property {React.Ref<import("./form-inputs.js").FormInputs>} [formObjectRef]
 * @property {React.Ref<TFormElement>} [formRef]
 * @property {React.FormHTMLAttributes<TFormElement>} [htmlFormProps]
 * @property {() => unknown} [onSubmit]
 * @property {(form: import("./form-inputs.js").FormInputs) => void} [setForm]
 * @property {boolean} [useHtmlForm]
 */

/**
 * Provides a supplied FormInputs instance, or one stable locally-owned
 * instance, to descendants. Direct ownership remains the preferred modern
 * usage; formObjectRef and setForm support legacy integrations.
 *
 * @template [TFormElement=unknown]
 * @param {FormProps<TFormElement>} props
 * @returns {React.ReactElement}
 */
export function Form({
  children,
  form,
  formObjectRef,
  formRef,
  htmlFormProps,
  onSubmit,
  setForm,
  useHtmlForm = false
}) {
  const localFormRef = useRef(
    /** @type {import("./form-inputs.js").FormInputs | undefined} */ (undefined)
  )

  if (!localFormRef.current) {
    localFormRef.current = new FormInputs()
  }

  const ownedForm = form || localFormRef.current

  ownedForm.onSubmit = onSubmit
  useImperativeHandle(formObjectRef, () => ownedForm, [ownedForm])

  useEffect(() => {
    if (setForm) {
      setForm(ownedForm)
    }
  }, [ownedForm, setForm])

  if (useHtmlForm) {
    return React.createElement(
      FormContext.Provider,
      {value: ownedForm},
      React.createElement(
        "form",
        {
          ...htmlFormProps,
          ref: /** @type {React.Ref<never>} */ (formRef),
          onSubmit: (/** @type {React.FormEvent<TFormElement>} */ event) => {
            event.preventDefault()
            ownedForm.submit()
          }
        },
        children
      )
    )
  }

  return React.createElement(FormContext.Provider, {value: ownedForm}, children)
}
