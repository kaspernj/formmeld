import React from "react"
import {
  Form,
  FormContext,
  FormInputs,
  useFieldRegistration,
  useForm,
  useOptionalFieldRegistration,
  useOptionalForm
} from "../dist/index.js"

const form = new FormInputs()
const formObjectRef = React.createRef<FormInputs>()
const formRef = React.createRef<unknown>()
const hiddenInput: React.ReactElement = form.setValueWithHidden("name", null)
const optionalForm: FormInputs | null = useOptionalForm()
const optionalField: {setValue: (value: unknown) => void} =
  useOptionalFieldRegistration(undefined, {
    applyValue: () => {},
    initialValue: undefined
  })

React.createElement(Form, {
  form,
  formObjectRef,
  formRef,
  setForm: (committedForm) => committedForm.submit(),
  useHtmlForm: false
})

void FormContext
void hiddenInput
void optionalField
void optionalForm
void useFieldRegistration
void useForm
void useOptionalFieldRegistration
void useOptionalForm
