import React from "react"
import {Form} from "../dist/index.js"

const formRef = React.createRef<HTMLFormElement>()

Form({
  formRef,
  useHtmlForm: true
})

Form<HTMLFormElement>({
  formRef,
  htmlFormProps: {
    acceptCharset: "UTF-8",
    onReset: (event) => {
      const form: HTMLFormElement = event.currentTarget
      void form
    }
  },
  useHtmlForm: true
})
