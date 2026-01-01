/**
 * Centralized Error Handling Utility
 * Provides consistent error parsing and user-friendly error messages
 */

export interface ApiError {
  message: string
  field?: string
  code?: string
}

export class ErrorHandler {
  /**
   * Parse API error response into user-friendly messages
   */
  static parseApiError(error: any): string {
    try {
      // Network errors
      if (!error.response) {
        if (error.message === 'Network Error' || error.code === 'ECONNABORTED') {
          return 'Unable to connect to the server. Please check your internet connection.'
        }
        return error.message || 'An unexpected error occurred. Please try again.'
      }

      const errorData = error.response.data

      // Handle Pydantic validation errors (array format)
      if (Array.isArray(errorData?.detail)) {
        const messages = errorData.detail
          .map((err: any) => {
            if (typeof err === 'string') return err
            if (err && typeof err === 'object') {
              if (err.msg) {
                const field = err.loc && Array.isArray(err.loc)
                  ? err.loc.filter((l: any) => l !== 'body').join('.')
                  : 'field'
                return field ? `${this.formatFieldName(field)}: ${err.msg}` : err.msg
              }
              return String(err.msg || err.message || JSON.stringify(err))
            }
            return String(err)
          })
          .filter(Boolean)
        
        return messages.length > 0 ? messages.join('. ') : 'Validation error occurred.'
      }

      // Handle single error message (string format)
      if (errorData?.detail) {
        if (typeof errorData.detail === 'string') {
          return errorData.detail
        }
        if (typeof errorData.detail === 'object') {
          return errorData.detail.msg || errorData.detail.message || String(errorData.detail)
        }
        return String(errorData.detail)
      }

      // Handle HTTP status codes
      const status = error.response.status
      switch (status) {
        case 400:
          return 'Invalid request. Please check your input and try again.'
        case 401:
          return 'Your session has expired. Please log in again.'
        case 403:
          return 'You do not have permission to perform this action.'
        case 404:
          return 'The requested resource was not found.'
        case 422:
          return 'Validation error. Please check your input.'
        case 429:
          return 'Too many requests. Please wait a moment and try again.'
        case 500:
          return 'Server error. Please try again later.'
        case 503:
          return 'Service temporarily unavailable. Please try again later.'
        default:
          return errorData?.message || `An error occurred (${status}). Please try again.`
      }
    } catch (parseError) {
      console.error('Error parsing error response:', parseError)
      return 'An unexpected error occurred. Please try again.'
    }
  }

  /**
   * Format field names for display
   */
  private static formatFieldName(field: string): string {
    return field
      .split(/[._-]/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

  /**
   * Extract field-specific errors from API response
   */
  static extractFieldErrors(error: any): Record<string, string> {
    const fieldErrors: Record<string, string> = {}

    try {
      if (error.response?.data?.detail && Array.isArray(error.response.data.detail)) {
        error.response.data.detail.forEach((err: any) => {
          if (err.loc && Array.isArray(err.loc)) {
            const field = err.loc.filter((l: any) => l !== 'body').join('.')
            if (field && err.msg) {
              fieldErrors[field] = err.msg
            }
          }
        })
      }
    } catch (e) {
      console.error('Error extracting field errors:', e)
    }

    return fieldErrors
  }

  /**
   * Check if error is a validation error
   */
  static isValidationError(error: any): boolean {
    return (
      error.response?.status === 422 ||
      error.response?.status === 400 ||
      (Array.isArray(error.response?.data?.detail) && 
       error.response.data.detail.some((e: any) => e.loc))
    )
  }
}

