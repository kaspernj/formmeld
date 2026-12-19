# Form input reset

- Add `FormInputs.reset()`: clears every owned value, applies `undefined` to
  every mounted field, then runs the form's reset listeners. Ownership is
  released, so a value written after a reset is owned by whoever writes it
  next. The `onSubmit` callback stays in place.
- Add `FormInputs.onReset(listener)`, which subscribes to reset events and
  returns its removal.
- Add the React hooks `useFormReset(listener)` and
  `useOptionalFormReset(listener)`, so inputs can clear their own controls on a
  form reset without owning a value. The optional hook stays inactive outside a
  form, and both re-subscribe when the surrounding form changes.
- Document reset in the README as one of Formmeld's purposes: a create form can
  start over without remounting its inputs or abusing `key` props to force
  re-renders.
