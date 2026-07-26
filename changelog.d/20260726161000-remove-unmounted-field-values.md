Fixed field lifecycle cleanup so unmounting the final registration removes a
field-owned value while preserving a value last assigned programmatically.
Same-name peers continue to keep a shared field-owned value until the final
registration unmounts.
