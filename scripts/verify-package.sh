#!/bin/sh
set -eu

project_dir=$(pwd)
temporary_dir=$(mktemp -d)
trap 'rm -rf "$temporary_dir"' EXIT

npm run clean
tarball=$(npm pack --pack-destination "$temporary_dir" --silent)
tarball_path="$temporary_dir/$tarball"
tarball_list="$temporary_dir/tarball.txt"

tar -tzf "$tarball_path" | sort | tee "$tarball_list"

for expected_file in \
  package/dist/index.js \
  package/dist/index.d.ts \
  package/dist/form-inputs.js \
  package/dist/form-inputs.d.ts \
  package/dist/react.js \
  package/dist/react.d.ts \
  package/LICENSE \
  package/README.md \
  package/package.json
do
  grep -Fx "$expected_file" "$tarball_list" >/dev/null
done

test ! -e "$project_dir/dist/index.js.map" ||
  grep -Fx "package/dist/index.js.map" "$tarball_list" >/dev/null

mkdir "$temporary_dir/consumer"
cd "$temporary_dir/consumer"
npm init --yes >/dev/null
npm install --ignore-scripts "$tarball_path" >/dev/null
node --input-type=module -e '
  import {
    FormInputs,
    useOptionalFieldRegistration,
    useOptionalForm
  } from "formmeld"
  const form = new FormInputs()
  form.setValue("profile[name]", "packed")
  const serialized = form.asObject()
  if (serialized.profile?.name !== "packed") {
    throw new Error("Packed package did not execute correctly")
  }
  if (
    typeof useOptionalFieldRegistration !== "function"
    || typeof useOptionalForm !== "function"
  ) {
    throw new Error("Packed package did not export the optional React hooks")
  }
'

echo "Packed package imported and executed successfully from $tarball"
