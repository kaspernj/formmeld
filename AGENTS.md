# AGENTS

## Scope

Formmeld is a standalone, framework-light form ownership package for React and React Native-compatible applications.

## Architecture

- Keep the package independent of API Maker and application-specific components.
- Prefer uncontrolled inputs. `FormInputs` is the single owner of collected and programmatically assigned values.
- Platform-specific inputs register a value applier with `FormInputs`; user-originated writes must not redundantly write back to the originating control.
- Keep React Native compatibility without requiring DOM APIs or importing React Native into the form-value core.
- Support multiple mounted fields with the same name deterministically and clean up registrations on unmount.
- Keep serialization of bracketed field names compatible with `form-data-objectizer`.

## Development

- Use strict TDD for behavior changes.
- Run installs, tests, lint, typecheck, and builds in Docker.
- Commit generated package lockfiles, but do not commit generated build output unless the package's release process explicitly requires it.
- Add timestamped changelog fragments using `YYYYMMDDHHMMSS-short-slug.md`.
- Keep public APIs documented in README and generated declarations.
- Use ESM and support current React 18/19 consumers.
- Review the final diff before committing or publishing.
