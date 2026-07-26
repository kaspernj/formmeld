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
import {Form, FormInputs, useFieldRegistration, useForm} from "../src/index.js"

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
    expect(form.getValue("name")).toBe("typed")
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

    expect(firstForm.getValue("first")).toBe("first-layout")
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
    expect(form.getValue("first")).toBe("first")
    expect(form.getValue("second")).toBe("new")
  })
})
