import * as React from "react"
import { cn } from "cn"

const DEFAULT_TEXTAREA_MAX_LENGTH = 600

function Textarea({
  className,
  maxLength,
  ...props
}) {
  const resolvedMaxLength =
    typeof maxLength === "number" && maxLength > 0
      ? Math.min(maxLength, DEFAULT_TEXTAREA_MAX_LENGTH)
      : DEFAULT_TEXTAREA_MAX_LENGTH

  return (
    <textarea
      data-slot="textarea"
      maxLength={resolvedMaxLength}
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
