import React from "react"
import {
  Form,
  FormContext,
  FormInputs,
  useFieldRegistration,
  useForm
} from "../dist/index.js"

const form = new FormInputs()
const formObjectRef = React.createRef<FormInputs>()
const formRef = React.createRef<unknown>()
const hiddenInput: React.ReactElement = form.setValueWithHidden("name", null)

React.createElement(Form, {
  form,
  formObjectRef,
  formRef,
  setForm: (committedForm) => committedForm.submit(),
  useHtmlForm: false
})

void FormContext
void hiddenInput
void useFieldRegistration
void useForm
