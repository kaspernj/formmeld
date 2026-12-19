// @ts-check
import React, {
  createRef,
  StrictMode,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef
} from "react"
import {act, render, screen} from "@testing-library/react"
import {describe, expect, it, vi} from "vitest"
import {
  Form,
  FormInputs,
  useFieldRegistration,
  useForm,
  useFormReset,
  useOptionalFieldRegistration,
  useOptionalForm,
  useOptionalFormReset
} from "../src/index.js"

function ContextReader() {
  const form = useForm()

  return React.createElement(
    "output",
    null,
    /** @type {React.ReactNode} */ (form.getValue("name"))
  )
}

/**
 * @param {{applyValue: (value: unknown) => void, formRef: React.Ref<{write: (value: unknown) => void}>}} props
 */
function RegisteredField({applyValue, formRef}) {
  const field = useFieldRegistration("name", {applyValue, initialValue: "field"})

  useImperativeHandle(formRef, () => ({write: field.setValue}), [field])

  return null
}

describe("React integration", () => {
  it("reads optional form context without throwing", () => {
    /** @type {Array<FormInputs | null>} */
    const observedForms = []
    const form = new FormInputs()

    function OptionalContextReader() {
      observedForms.push(useOptionalForm())
      return null
    }

    const rendered = render(React.createElement(OptionalContextReader))
    rendered.rerender(
      React.createElement(
        Form,
        {form},
        React.createElement(OptionalContextReader)
      )
    )

    expect(observedForms).toEqual([null, form])
  })

  it("keeps strict form APIs fail-fast", () => {
    function StrictFormReader() {
      useForm()
      return null
    }

    function StrictUnnamedField() {
      useFieldRegistration("", {applyValue: vi.fn(), initialValue: "initial"})
      return null
    }

    expect(() => render(React.createElement(StrictFormReader))).toThrow(
      "useForm must be used inside Form"
    )
    expect(() =>
      render(
        React.createElement(
          Form,
          null,
          React.createElement(StrictUnnamedField)
        )
      )
    ).toThrow("'name' is required")
  })

  it("creates one stable local FormInputs when form is omitted", () => {
    /** @type {import("../src/form-inputs.js").FormInputs[]} */
    const observedForms = []

    function FormObserver() {
      const form = useForm()

      observedForms.push(form)
      return null
    }

    const rendered = render(
      React.createElement(Form, null, React.createElement(FormObserver))
    )
    rendered.rerender(
      React.createElement(Form, null, React.createElement(FormObserver))
    )

    expect(observedForms).toHaveLength(2)
    expect(observedForms[0]).toBeInstanceOf(FormInputs)
    expect(observedForms[1]).toBe(observedForms[0])
  })

  it("assigns and cleans up formObjectRef", () => {
    const formObjectRef = createRef()
    const form = new FormInputs()
    const rendered = render(React.createElement(Form, {form, formObjectRef}))

    expect(formObjectRef.current).toBe(form)

    rendered.unmount()

    expect(formObjectRef.current).toBeNull()
  })

  it("calls setForm after descendants commit", () => {
    /** @type {string[]} */
    const order = []
    const setForm = vi.fn((form) => {
      order.push("setForm")
      expect(form).toBeInstanceOf(FormInputs)
    })

    function CommittedChild() {
      useEffect(() => {
        order.push("child")
      }, [])

      return null
    }

    render(
      React.createElement(
        Form,
        {setForm},
        React.createElement(CommittedChild)
      )
    )

    expect(setForm).toHaveBeenCalledOnce()
    expect(order).toEqual(["child", "setForm"])
  })

  it("renders context only by default", () => {
    const rendered = render(
      React.createElement(
        Form,
        null,
        React.createElement("span", null, "content")
      )
    )

    expect(rendered.container.querySelector("form")).toBeNull()
    expect(screen.getByText("content")).toBeTruthy()
  })

  it("provides the directly-owned FormInputs instance and updates onSubmit", () => {
    const firstSubmit = vi.fn()
    const form = new FormInputs()
    const secondSubmit = vi.fn()
    const rendered = render(
      React.createElement(
        Form,
        {form, onSubmit: firstSubmit},
        React.createElement(ContextReader)
      )
    )

    act(() => form.setValue("name", "owned"))
    rendered.rerender(
      React.createElement(
        Form,
        {form, onSubmit: secondSubmit},
        React.createElement(ContextReader)
      )
    )
    form.submit()

    expect(screen.getByText("owned")).toBeTruthy()
    expect(firstSubmit).not.toHaveBeenCalled()
    expect(secondSubmit).toHaveBeenCalledOnce()
  })

  it("renders an optional HTML form, preserves props, and prevents browser submission", () => {
    const form = new FormInputs()
    const formRef = createRef()
    const onSubmit = vi.fn()

    render(
      React.createElement(
        Form,
        {
          form,
          formRef,
          htmlFormProps: {"aria-label": "editor", className: "form", id: "editor"},
          onSubmit,
          useHtmlForm: true
        },
        React.createElement("button", {type: "submit"}, "Save")
      )
    )
    const htmlForm = screen.getByLabelText("editor")
    const event = new Event("submit", {bubbles: true, cancelable: true})

    htmlForm.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(htmlForm.className).toBe("form")
    expect(htmlForm.id).toBe("editor")
    expect(formRef.current).toBe(htmlForm)
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it("registers and unregisters fields with a stable user write path", () => {
    const applyValue = vi.fn()
    const fieldRef = createRef()
    const form = new FormInputs()
    const rendered = render(
      React.createElement(
        Form,
        {form},
        React.createElement(RegisteredField, {applyValue, formRef: fieldRef})
      )
    )

    act(() => fieldRef.current?.write("typed"))
    expect(form.getValue("name")).toBe("typed")
    expect(applyValue).not.toHaveBeenCalled()

    rendered.unmount()
    act(() => fieldRef.current?.write("stale"))
    expect(form.getValue("name")).toBeUndefined()
  })

  it("removes the sole mounted field value when React unmounts it", () => {
    const form = new FormInputs()
    const rendered = render(
      React.createElement(
        Form,
        {form},
        React.createElement(RegisteredField, {
          applyValue: vi.fn(),
          formRef: createRef()
        })
      )
    )

    expect(form.getValue("name")).toBe("field")

    rendered.unmount()

    expect(form.getValue("name")).toBeUndefined()
    expect(form.asObject()).toEqual({})
  })

  it("retains a mounted programmatic value across unmount and remount", () => {
    const firstApplyValue = vi.fn()
    const form = new FormInputs()
    const rendered = render(
      React.createElement(
        Form,
        {form},
        React.createElement(RegisteredField, {
          applyValue: firstApplyValue,
          formRef: createRef()
        })
      )
    )

    act(() => form.setValue("name", "programmatic"))
    expect(firstApplyValue).toHaveBeenCalledWith("programmatic")

    rendered.unmount()

    const laterApplyValue = vi.fn()
    render(
      React.createElement(
        Form,
        {form},
        React.createElement(RegisteredField, {
          applyValue: laterApplyValue,
          formRef: createRef()
        })
      )
    )

    expect(form.getValue("name")).toBe("programmatic")
    expect(laterApplyValue).toHaveBeenCalledWith("programmatic")
  })

  it("removes a field write made after a mounted programmatic value", () => {
    const fieldRef = createRef()
    const form = new FormInputs()
    const rendered = render(
      React.createElement(
        Form,
        {form},
        React.createElement(RegisteredField, {
          applyValue: vi.fn(),
          formRef: fieldRef
        })
      )
    )

    act(() => form.setValue("name", "programmatic"))
    act(() => fieldRef.current?.write("typed"))
    rendered.unmount()

    expect(form.getValue("name")).toBeUndefined()
    expect(form.asObject()).toEqual({})
  })

  it("does not apply initialValue back to a field during StrictMode replay", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()

    render(
      React.createElement(
        StrictMode,
        null,
        React.createElement(
          Form,
          {form},
          React.createElement(RegisteredField, {applyValue, formRef: createRef()})
        )
      )
    )

    expect(form.getValue("name")).toBe("field")
    expect(applyValue).not.toHaveBeenCalled()
  })

  it("accepts a later layout-effect write on initial mount", () => {
    const form = new FormInputs()

    function LayoutWritingField() {
      const field = useFieldRegistration("name", {
        applyValue: vi.fn(),
        initialValue: "initial"
      })

      useLayoutEffect(() => {
        field.setValue("layout")
      }, [field])

      return null
    }

    render(
      React.createElement(
        Form,
        {form},
        React.createElement(LayoutWritingField)
      )
    )

    expect(form.getValue("name")).toBe("layout")
  })

  it("targets the replacement name and form from a later layout effect", () => {
    const firstForm = new FormInputs()
    const secondForm = new FormInputs()

    /**
     * @param {{form: FormInputs, name: string, value: string}} props
     */
    function LayoutWritingForm({form, name, value}) {
      return React.createElement(
        Form,
        {form},
        React.createElement(LayoutWritingField, {name, value})
      )
    }

    /**
     * @param {{name: string, value: string}} props
     */
    function LayoutWritingField({name, value}) {
      const field = useFieldRegistration(name, {
        applyValue: vi.fn(),
        initialValue: `${name}-initial`
      })

      useLayoutEffect(() => {
        field.setValue(value)
      }, [field, value])

      return null
    }

    const rendered = render(
      React.createElement(LayoutWritingForm, {
        form: firstForm,
        name: "first",
        value: "first-layout"
      })
    )
    rendered.rerender(
      React.createElement(LayoutWritingForm, {
        form: secondForm,
        name: "second",
        value: "second-layout"
      })
    )

    expect(firstForm.getValue("first")).toBeUndefined()
    expect(firstForm.getValue("second")).toBeUndefined()
    expect(secondForm.getValue("second")).toBe("second-layout")
  })

  it("re-registers when the name changes and keeps the returned handle stable", () => {
    /** @type {Array<{setValue: (value: unknown) => void}>} */
    const handles = []
    const form = new FormInputs()

    /**
     * @param {{name: string}} props
     */
    function ChangingField({name}) {
      const applyValue = useRef(vi.fn()).current
      const field = useFieldRegistration(name, {applyValue, initialValue: name})

      handles.push(field)
      return null
    }

    const rendered = render(
      React.createElement(Form, {form}, React.createElement(ChangingField, {name: "first"}))
    )
    rendered.rerender(
      React.createElement(Form, {form}, React.createElement(ChangingField, {name: "second"}))
    )

    expect(handles[0]).toBe(handles[1])
    expect(form.getValue("second")).toBe("second")
    const currentHandle = handles[1]

    if (!currentHandle) {
      throw new Error("Expected the field registration handle")
    }

    act(() => currentHandle.setValue("new"))
    expect(form.getValue("first")).toBeUndefined()
    expect(form.getValue("second")).toBe("new")
  })

  it("returns a stable no-op field handle outside Form and for unnamed fields", () => {
    /** @type {Array<{setValue: (value: unknown) => void}>} */
    const handles = []
    const form = new FormInputs()

    /**
     * @param {{name?: string | null}} props
     */
    function OptionalField({name}) {
      const field = useOptionalFieldRegistration(name, {
        applyValue: vi.fn(),
        initialValue: "initial"
      })

      handles.push(field)
      useLayoutEffect(() => field.setValue("layout"), [field, name])
      return null
    }

    const outside = render(React.createElement(OptionalField, {name: "outside"}))
    const outsideHandle = handles.at(-1)
    act(() => handles.at(-1)?.setValue("outside-write"))
    outside.unmount()

    const unnamedHandleStart = handles.length
    const unnamed = render(
      React.createElement(
        Form,
        {form},
        React.createElement(OptionalField, {name: null})
      )
    )
    unnamed.rerender(
      React.createElement(
        Form,
        {form},
        React.createElement(OptionalField, {name: ""})
      )
    )
    act(() => handles.at(-1)?.setValue("unnamed-write"))

    expect(outsideHandle).toBeDefined()
    expect(
      handles
        .slice(unnamedHandleStart)
        .every((handle) => handle === handles[unnamedHandleStart])
    ).toBe(true)
    expect(form.asObject()).toEqual({})
  })

  it("activates for a valid name before a later layout effect", () => {
    const form = new FormInputs()

    /**
     * @param {{name?: string}} props
     */
    function OptionalLayoutField({name}) {
      const field = useOptionalFieldRegistration(name, {
        applyValue: vi.fn(),
        initialValue: `${name}-initial`
      })

      useLayoutEffect(() => field.setValue(`${name}-layout`), [field, name])
      return null
    }

    const rendered = render(
      React.createElement(
        Form,
        {form},
        React.createElement(OptionalLayoutField)
      )
    )
    rendered.rerender(
      React.createElement(
        Form,
        {form},
        React.createElement(OptionalLayoutField, {name: "active"})
      )
    )

    expect(form.getValue("active")).toBe("active-layout")
  })

  it("unregisters and retargets optional fields when the name or form changes", () => {
    const firstForm = new FormInputs()
    const secondForm = new FormInputs()
    const applyValue = vi.fn()
    /** @type {{setValue: (value: unknown) => void} | undefined} */
    let field

    /**
     * @param {{form: FormInputs, name: string | null, value: string}} props
     */
    function OptionalFieldInForm({form, name, value}) {
      return React.createElement(
        Form,
        {form},
        React.createElement(OptionalChangingField, {name, value})
      )
    }

    /**
     * @param {{name: string | null, value: string}} props
     */
    function OptionalChangingField({name, value}) {
      field = useOptionalFieldRegistration(name, {
        applyValue,
        initialValue: `${value}-initial`
      })

      useLayoutEffect(() => field?.setValue(value), [name, value])
      return null
    }

    const rendered = render(
      React.createElement(OptionalFieldInForm, {
        form: firstForm,
        name: "first",
        value: "first-layout"
      })
    )
    rendered.rerender(
      React.createElement(OptionalFieldInForm, {
        form: firstForm,
        name: null,
        value: "inactive-layout"
      })
    )
    act(() => firstForm.setValue("first", "after-unregister"))
    expect(applyValue).not.toHaveBeenCalled()

    rendered.rerender(
      React.createElement(OptionalFieldInForm, {
        form: secondForm,
        name: "second",
        value: "second-layout"
      })
    )

    expect(firstForm.getValue("first")).toBe("after-unregister")
    expect(firstForm.getValue("second")).toBeUndefined()
    expect(secondForm.getValue("second")).toBe("second-layout")

    rendered.unmount()
    act(() => field?.setValue("after-unmount"))
    expect(secondForm.getValue("second")).toBeUndefined()
  })

  it("uses latest optional field callbacks and initial values", () => {
    const firstApply = vi.fn()
    const secondApply = vi.fn()
    const form = new FormInputs()

    /**
     * @param {{active: boolean, applyValue: (value: unknown) => void, initialValue: string}} props
     */
    function OptionalField({active, applyValue, initialValue}) {
      useOptionalFieldRegistration(active ? "name" : null, {
        applyValue,
        initialValue
      })
      return null
    }

    const rendered = render(
      React.createElement(
        Form,
        {form},
        React.createElement(OptionalField, {
          active: false,
          applyValue: firstApply,
          initialValue: "first"
        })
      )
    )
    rendered.rerender(
      React.createElement(
        Form,
        {form},
        React.createElement(OptionalField, {
          active: true,
          applyValue: secondApply,
          initialValue: "second"
        })
      )
    )
    act(() => form.setValue("name", "programmatic"))

    expect(form.getValue("name")).toBe("programmatic")
    expect(firstApply).not.toHaveBeenCalled()
    expect(secondApply).toHaveBeenCalledWith("programmatic")
  })

  it("does not write an optional initial value back during StrictMode replay", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()

    function OptionalField() {
      useOptionalFieldRegistration("name", {
        applyValue,
        initialValue: "field"
      })
      return null
    }

    render(
      React.createElement(
        StrictMode,
        null,
        React.createElement(
          Form,
          {form},
          React.createElement(OptionalField)
        )
      )
    )

    expect(form.getValue("name")).toBe("field")
    expect(applyValue).not.toHaveBeenCalled()
  })

  it("runs a reset listener inside a form and unsubscribes on unmount", () => {
    const listener = vi.fn()
    const form = new FormInputs()

    function ResetSubscriber() {
      useOptionalFormReset(listener)
      return null
    }

    const rendered = render(
      React.createElement(Form, {form}, React.createElement(ResetSubscriber))
    )

    form.reset()

    expect(listener).toHaveBeenCalledOnce()

    rendered.unmount()
    form.reset()

    expect(listener).toHaveBeenCalledOnce()
  })

  it("keeps an optional reset listener inactive outside a form", () => {
    const listener = vi.fn()

    function OutsideForm() {
      useOptionalFormReset(listener)
      return null
    }

    expect(() => render(React.createElement(OutsideForm))).not.toThrow()
  })

  it("throws a strict reset listener outside a form", () => {
    function StrictSubscriber() {
      useFormReset(() => {})
      return null
    }

    expect(() => render(React.createElement(StrictSubscriber))).toThrow(
      "useForm must be used inside Form"
    )
  })

  it("retargets reset listeners when the surrounding form changes", () => {
    const firstForm = new FormInputs()
    const secondForm = new FormInputs()
    const listener = vi.fn()

    function ResetSubscriber() {
      useOptionalFormReset(listener)
      return null
    }

    const rendered = render(
      React.createElement(Form, {form: firstForm}, React.createElement(ResetSubscriber))
    )

    rendered.rerender(
      React.createElement(Form, {form: secondForm}, React.createElement(ResetSubscriber))
    )

    firstForm.reset()

    expect(listener).not.toHaveBeenCalled()

    secondForm.reset()

    expect(listener).toHaveBeenCalledOnce()
  })

  it("fires a reset listener once during StrictMode replay", () => {
    const listener = vi.fn()
    const form = new FormInputs()

    function ResetSubscriber() {
      useOptionalFormReset(listener)
      return null
    }

    render(
      React.createElement(
        StrictMode,
        null,
        React.createElement(
          Form,
          {form},
          React.createElement(ResetSubscriber)
        )
      )
    )

    form.reset()

    expect(listener).toHaveBeenCalledOnce()
  })
})
