// @ts-check
import FormDataObjectizer from "form-data-objectizer"
import React from "react"

/**
 * @typedef {object} FieldRegistration
 * @property {(value: unknown) => void} setValue Records a user-originated value.
 * @property {() => void} unregister Removes the mounted field registration.
 */

/**
 * @typedef {object} RegisteredField
 * @property {(value: unknown) => void} applyValue
 */

/**
 * Owns the values for one form independently of any rendering platform.
 */
export class FormInputs {
  /**
   * @param {{onSubmit?: () => unknown}} [options]
   */
  constructor(options = {}) {
    /** @type {Map<string, Set<RegisteredField>>} */
    this.#fieldRegistrations = new Map()
    /** @type {Map<string, unknown>} */
    this.#inputs = new Map()
    /** @type {Set<string>} */
    this.#fieldOwnedNames = new Set()
    /** @type {Set<() => void>} */
    this.#resetListeners = new Set()
    /** @type {(() => unknown) | undefined} */
    this.onSubmit = options.onSubmit
  }

  /**
   * Serializes owned values using form-data-objectizer's bracket-name semantics.
   *
   * @returns {Record<string, unknown>}
   */
  asObject() {
    /** @type {Record<string, unknown>} */
    const result = {}
    const objectizer = new FormDataObjectizer()

    for (const [name, value] of this.#inputs) {
      if (this.#isUnsafeFlatName(name)) {
        Object.defineProperty(result, name, {
          configurable: true,
          enumerable: true,
          value,
          writable: true
        })
      } else {
        objectizer.treatInitial(name, value, result)
      }
    }

    return result
  }

  /**
   * @param {string} name
   * @returns {unknown}
   */
  getValue(name) {
    return this.#inputs.get(name)
  }

  /**
   * Registers a mounted uncontrolled field.
   *
   * @param {string} name
   * @param {{applyValue: (value: unknown) => void, initialValue: unknown}} options
   * @returns {FieldRegistration}
   */
  registerField(name, {applyValue, initialValue}) {
    this.#assertName(name)

    if (typeof applyValue !== "function") {
      throw new Error("'applyValue' must be a function")
    }

    const field = {applyValue}
    let fields = this.#fieldRegistrations.get(name)
    let active = true

    if (!fields) {
      fields = new Set()
      this.#fieldRegistrations.set(name, fields)
    }

    fields.add(field)

    if (this.#inputs.has(name)) {
      const ownedValue = this.#inputs.get(name)

      if (!Object.is(ownedValue, initialValue)) {
        applyValue(ownedValue)
      }
    } else {
      this.#inputs.set(name, initialValue)
      this.#fieldOwnedNames.add(name)
    }

    return {
      setValue: (value) => {
        if (active) {
          this.#setValue(name, value, field)
        }
      },
      unregister: () => {
        if (!active) {
          return
        }

        active = false
        fields.delete(field)

        if (fields.size === 0) {
          this.#fieldRegistrations.delete(name)

          if (this.#fieldOwnedNames.delete(name)) {
            this.#inputs.delete(name)
          }
        }
      }
    }
  }

  /**
   * Stores a programmatic value and applies it to all mounted fields for the name.
   *
   * @param {string} name
   * @param {unknown} value
   * @returns {void}
   */
  setValue(name, value) {
    this.#assertName(name)
    this.#setValue(name, value)
  }

  /**
   * Stores and propagates a value exactly like `setValue`, then returns the
   * legacy web hidden-input representation. Calling this method is an explicit
   * request for a React element; FormInputs itself never mounts it.
   *
   * The string element type keeps this contract independent of React DOM and
   * React Native packages.
   *
   * @param {string} name
   * @param {unknown} value
   * @returns {React.ReactElement}
   */
  setValueWithHidden(name, value) {
    this.setValue(name, value)

    return React.createElement("input", {
      name,
      type: "hidden",
      value: value ?? ""
    })
  }

  /**
   * @param {string} name
   * @returns {void}
   */
  unsetValue(name) {
    this.#assertName(name)
    this.#inputs.delete(name)
    this.#fieldOwnedNames.delete(name)

    for (const field of this.#fieldRegistrations.get(name) || []) {
      field.applyValue(undefined)
    }
  }

  /**
   * Subscribes a listener to reset events. Listeners run after `reset()`
   * cleared every owned value, so they observe the empty form. Registered
   * fields do not need a listener: their applier receives `undefined` from
   * `reset()` like any other value change.
   *
   * @param {() => void} listener
   * @returns {() => void} Removes the subscription.
   */
  onReset(listener) {
    this.#resetListeners.add(listener)

    return () => {
      this.#resetListeners.delete(listener)
    }
  }

  /**
   * Clears every owned value and resets all mounted fields.
   *
   * Ownership is fully released: a value written after a reset is owned by
   * whoever writes it next. Registered fields receive `undefined` through
   * their appliers, and reset listeners run afterwards. The `onSubmit`
   * callback is not part of the form values and stays in place.
   *
   * @returns {void}
   */
  reset() {
    this.#inputs.clear()
    this.#fieldOwnedNames.clear()

    for (const fields of this.#fieldRegistrations.values()) {
      for (const field of fields) {
        field.applyValue(undefined)
      }
    }

    for (const listener of [...this.#resetListeners]) {
      listener()
    }
  }

  /**
   * @returns {unknown}
   */
  submit() {
    if (this.onSubmit) {
      return this.onSubmit()
    }
  }

  /** @type {Map<string, Set<RegisteredField>>} */
  #fieldRegistrations

  /** @type {Map<string, unknown>} */
  #inputs

  /** @type {Set<string>} */
  #fieldOwnedNames

  /** @type {Set<() => void>} */
  #resetListeners

  /**
   * @param {string} name
   * @returns {void}
   */
  #assertName(name) {
    if (!name) {
      throw new Error("'name' is required")
    }
  }

  /**
   * form-data-objectizer rejects these segments to prevent prototype mutation.
   * A flat name has no traversal and can safely be defined as an own property.
   *
   * @param {string} name
   * @returns {boolean}
   */
  #isUnsafeFlatName(name) {
    return !name.includes("[")
      && (name === "__proto__" || name === "constructor" || name === "prototype")
  }

  /**
   * @param {string} name
   * @param {unknown} value
   * @param {RegisteredField} [origin]
   * @returns {void}
   */
  #setValue(name, value, origin) {
    this.#inputs.set(name, value)

    if (origin) {
      this.#fieldOwnedNames.add(name)
    } else {
      this.#fieldOwnedNames.delete(name)
    }

    for (const field of this.#fieldRegistrations.get(name) || []) {
      if (field !== origin) {
        field.applyValue(value)
      }
    }
  }
}
