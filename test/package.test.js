// @ts-check
import {readFileSync} from "node:fs"
import {describe, expect, it} from "vitest"

describe("package lifecycle", () => {
  it("builds distributable files during prepack", () => {
    const packageJson = JSON.parse(
      readFileSync("package.json", "utf8")
    )

    expect(packageJson.files).toContain("dist")
    expect(packageJson.scripts.prepack).toBe("npm run build")
    expect(packageJson.scripts["verify:package"]).toBe("sh scripts/verify-package.sh")
  })
})
