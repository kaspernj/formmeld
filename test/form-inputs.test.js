// @ts-check
import {describe, expect, it, vi} from "vitest"
import {FormInputs} from "../src/index.js"

describe("FormInputs", () => {
  it("owns values and serializes bracketed names", () => {
    const form = new FormInputs()

    form.setValue("project[name]", "Formmeld")
    form.setValue("project[contributors][0][name]", "Kasper")

    expect(form.getValue("project[name]")).toBe("Formmeld")
    expect(form.asObject()).toEqual({
      project: {
        contributors: {
          0: {name: "Kasper"}
        },
        name: "Formmeld"
      }
    })
  })

  it("initializes ownership without applying back to the first field", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()

    form.registerField("name", {applyValue, initialValue: "initial"})

    expect(form.getValue("name")).toBe("initial")
    expect(applyValue).not.toHaveBeenCalled()
  })

  it("applies an existing value when a field registers", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()

    form.setValue("name", "owned")
    form.registerField("name", {applyValue, initialValue: "ignored"})

    expect(applyValue).toHaveBeenCalledOnce()
    expect(applyValue).toHaveBeenCalledWith("owned")
  })

  it("does not apply an equal already-owned value during registration", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()

    form.setValue("name", "same")
    form.registerField("name", {applyValue, initialValue: "same"})

    expect(applyValue).not.toHaveBeenCalled()
  })

  it("still applies a different already-owned value during registration", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()

    form.setValue("name", "owned")
    form.registerField("name", {applyValue, initialValue: "field"})

    expect(applyValue).toHaveBeenCalledOnce()
    expect(applyValue).toHaveBeenCalledWith("owned")
  })

  it("does not rewrite an equal duplicate field during registration", () => {
    const firstApply = vi.fn()
    const form = new FormInputs()
    const secondApply = vi.fn()

    form.registerField("name", {applyValue: firstApply, initialValue: "same"})
    form.registerField("name", {applyValue: secondApply, initialValue: "same"})

    expect(firstApply).not.toHaveBeenCalled()
    expect(secondApply).not.toHaveBeenCalled()
  })

  it("propagates programmatic values to duplicate registrations", () => {
    const firstApply = vi.fn()
    const form = new FormInputs()
    const secondApply = vi.fn()

    form.registerField("name", {applyValue: firstApply, initialValue: "first"})
    form.registerField("name", {applyValue: secondApply, initialValue: "second"})
    firstApply.mockClear()
    secondApply.mockClear()
    form.setValue("name", "programmatic")

    expect(firstApply).toHaveBeenCalledWith("programmatic")
    expect(secondApply).toHaveBeenCalledWith("programmatic")
  })

  it("skips the originating field while synchronizing peers", () => {
    const firstApply = vi.fn()
    const form = new FormInputs()
    const secondApply = vi.fn()
    const first = form.registerField("name", {applyValue: firstApply, initialValue: ""})

    form.registerField("name", {applyValue: secondApply, initialValue: ""})
    firstApply.mockClear()
    secondApply.mockClear()
    first.setValue("typed")

    expect(form.getValue("name")).toBe("typed")
    expect(firstApply).not.toHaveBeenCalled()
    expect(secondApply).toHaveBeenCalledWith("typed")
  })

  it("removes a field-owned value when its final registration unregisters", () => {
    const form = new FormInputs()
    const field = form.registerField("name", {
      applyValue: vi.fn(),
      initialValue: "initial"
    })

    field.setValue("typed")
    field.unregister()

    expect(form.getValue("name")).toBeUndefined()
    expect(form.asObject()).toEqual({})
  })

  it("preserves a shared value until the final same-name registration unregisters", () => {
    const form = new FormInputs()
    const first = form.registerField("name", {
      applyValue: vi.fn(),
      initialValue: "initial"
    })
    const second = form.registerField("name", {
      applyValue: vi.fn(),
      initialValue: "initial"
    })

    first.setValue("shared")
    first.unregister()
    expect(form.getValue("name")).toBe("shared")

    second.unregister()
    expect(form.getValue("name")).toBeUndefined()
    expect(form.asObject()).toEqual({})
  })

  it("retains programmatic values assigned while no field is mounted", () => {
    const form = new FormInputs()
    const applyValue = vi.fn()

    form.setValue("name", "programmatic")
    form.registerField("name", {applyValue, initialValue: "field"})

    expect(form.getValue("name")).toBe("programmatic")
    expect(applyValue).toHaveBeenCalledWith("programmatic")
  })

  it("retains a programmatic value after the final mounted field unregisters", () => {
    const form = new FormInputs()
    const mounted = form.registerField("name", {
      applyValue: vi.fn(),
      initialValue: "initial"
    })

    form.setValue("name", "programmatic")
    mounted.unregister()

    const laterApplyValue = vi.fn()
    form.registerField("name", {
      applyValue: laterApplyValue,
      initialValue: "later"
    })

    expect(form.getValue("name")).toBe("programmatic")
    expect(laterApplyValue).toHaveBeenCalledWith("programmatic")
  })

  it("makes a later field write removable after a programmatic value", () => {
    const form = new FormInputs()
    const field = form.registerField("name", {
      applyValue: vi.fn(),
      initialValue: "initial"
    })

    form.setValue("name", "programmatic")
    field.setValue("typed")
    field.unregister()

    expect(form.getValue("name")).toBeUndefined()
    expect(form.asObject()).toEqual({})
  })

  it("makes cleanup idempotent and ignores stale writes", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()
    const field = form.registerField("name", {applyValue, initialValue: "initial"})

    field.unregister()
    field.unregister()
    field.setValue("stale")
    form.setValue("name", "current")

    expect(form.getValue("name")).toBe("current")
    expect(applyValue).not.toHaveBeenCalled()
  })

  it("unsets ownership and propagates undefined", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()

    form.registerField("name", {applyValue, initialValue: "initial"})
    form.unsetValue("name")

    expect(form.getValue("name")).toBeUndefined()
    expect(form.asObject()).toEqual({})
    expect(applyValue).toHaveBeenCalledWith(undefined)
  })

  it("resets every owned value and clears registered fields", () => {
    const applyValue = vi.fn()
    const form = new FormInputs()

    form.setValue("name", "owned")
    form.registerField("other[name]", {applyValue, initialValue: "initial"})

    form.reset()

    expect(form.getValue("name")).toBeUndefined()
    expect(form.getValue("other[name]")).toBeUndefined()
    expect(form.asObject()).toEqual({})
    expect(applyValue).toHaveBeenCalledWith(undefined)
  })

  it("resets field-owned values across duplicate registrations", () => {
    const firstApply = vi.fn()
    const secondApply = vi.fn()
    const form = new FormInputs()

    const field = form.registerField("name", {applyValue: firstApply, initialValue: "a"})
    field.setValue("typed")
    form.registerField("name", {applyValue: secondApply, initialValue: "b"})

    form.reset()

    expect(form.getValue("name")).toBeUndefined()
    expect(firstApply).toHaveBeenLastCalledWith(undefined)
    expect(secondApply).toHaveBeenLastCalledWith(undefined)
  })

  it("notifies reset listeners after the values are cleared", () => {
    const form = new FormInputs()
    /** @type {Array<unknown>} */
    const observedValues = []

    form.setValue("name", "owned")
    form.onReset(() => observedValues.push(form.getValue("name")))
    form.reset()

    expect(observedValues).toEqual([undefined])
  })

  it("stops notifying a reset listener after unsubscribe", () => {
    const form = new FormInputs()
    const listener = vi.fn()
    const unsubscribe = form.onReset(listener)

    form.reset()
    unsubscribe()
    form.reset()

    expect(listener).toHaveBeenCalledOnce()
  })

  it("lets the next writer own a value written after a reset", () => {
    const form = new FormInputs()

    form.setValue("name", "old")
    form.reset()
    form.setValue("name", "new")

    expect(form.getValue("name")).toBe("new")
    expect(form.asObject()).toEqual({name: "new"})
  })

  it("keeps the submit callback across a reset", () => {
    const onSubmit = vi.fn()
    const form = new FormInputs({onSubmit})

    form.reset()
    form.submit()

    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it("submits through the latest callback", () => {
    const firstSubmit = vi.fn()
    const form = new FormInputs({onSubmit: firstSubmit})
    const secondSubmit = vi.fn()

    form.submit()
    form.onSubmit = secondSubmit
    form.submit()

    expect(firstSubmit).toHaveBeenCalledOnce()
    expect(secondSubmit).toHaveBeenCalledOnce()
  })

  it.each([null, undefined])(
    "sets a %s value through the normal path and returns a legacy hidden input",
    (value) => {
      const applyValue = vi.fn()
      const form = new FormInputs()

      form.registerField("profile[name]", {applyValue, initialValue: "initial"})
      applyValue.mockClear()

      const hiddenInput = form.setValueWithHidden("profile[name]", value)

      expect(form.getValue("profile[name]")).toBe(value)
      expect(applyValue).toHaveBeenCalledWith(value)
      expect(hiddenInput.type).toBe("input")
      expect(hiddenInput.props).toEqual({
        name: "profile[name]",
        type: "hidden",
        value: ""
      })
    }
  )

  it("requires field names and value appliers", () => {
    const form = new FormInputs()

    expect(() => form.setValue("", "value")).toThrow("'name' is required")
    expect(() => form.unsetValue("")).toThrow("'name' is required")
    // @ts-expect-error Verifies the JavaScript boundary.
    expect(() => form.registerField("name", {applyValue: null, initialValue: ""}))
      .toThrow("'applyValue' must be a function")
  })

  it.each(["__proto__", "constructor", "prototype"])(
    "owns and serializes the unsafe-looking flat name %s",
    (name) => {
      const applyValue = vi.fn()
      const form = new FormInputs()
      const field = form.registerField(name, {applyValue, initialValue: "initial"})

      field.setValue("user")
      form.setValue(name, "programmatic")
      const object = form.asObject()

      expect(form.getValue(name)).toBe("programmatic")
      expect(applyValue).toHaveBeenCalledWith("programmatic")
      expect(Object.hasOwn(object, name)).toBe(true)
      expect(Object.getOwnPropertyDescriptor(object, name)?.value).toBe("programmatic")
      expect(Object.getPrototypeOf(object)).toBe(Object.prototype)
    }
  )
})
