"use client"

import * as React from 'react'
import { Label } from './label'
import { cn } from '@/lib/utils'

export interface FormFieldProps {
  label: string
  htmlFor?: string
  required?: boolean
  error?: string
  description?: string
  children: React.ReactNode
  className?: string
}

export function FormField({
  label,
  htmlFor,
  required = false,
  error,
  description,
  children,
  className,
}: FormFieldProps) {
  const id = htmlFor || `field-${label.toLowerCase().replace(/\s+/g, '-')}`

  return (
    <div className={cn('space-y-2', className)}>
      <Label
        htmlFor={id}
        className={cn(
          'text-sm font-semibold',
          error && 'text-destructive'
        )}
      >
        {label}
        {required && <span className="text-destructive ml-1">*</span>}
      </Label>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<any>, {
            id,
            'aria-invalid': error ? 'true' : 'false',
            'aria-describedby': error
              ? `${id}-error`
              : description
              ? `${id}-description`
              : undefined,
          })
        : children}
      {description && !error && (
        <p
          id={`${id}-description`}
          className="text-xs text-muted-foreground mt-1"
        >
          {description}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          className="text-xs text-destructive mt-1 font-medium"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  )
}

