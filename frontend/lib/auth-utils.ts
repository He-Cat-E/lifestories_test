import { api } from './api'

export interface AuthErrorHandlerOptions {
  onAuthError?: () => void
  redirectToLogin?: boolean
  showToast?: boolean
}

export function isAuthError(error: any): boolean {
  return error.message && (
    error.message.includes('Not authorized') || 
    error.message.includes('Token invalid') ||
    error.message.includes('User not found') ||
    error.message.includes('401')
  )
}

export function handleAuthError(
  error: any, 
  options: AuthErrorHandlerOptions = {}
): boolean {
  const {
    onAuthError,
    redirectToLogin = true,
    showToast = true
  } = options

  if (isAuthError(error)) {
    console.log('Authentication error detected, logging out user')
    
    // Remove auth token
    api.removeAuthToken()
    
    // Call custom handler if provided
    onAuthError?.()
    
    // Show toast notification
    if (showToast && typeof window !== 'undefined') {
      // Import toast dynamically to avoid SSR issues
      import('@/hooks/use-toast').then(({ useToast }) => {
        // Note: This won't work directly here, components should handle their own toasts
        console.log('User logged out due to expired/invalid token')
      }).catch(() => {
        console.log('User logged out due to expired/invalid token')
      })
    }
    
    // Redirect to login page
    if (redirectToLogin && typeof window !== 'undefined' && window.location.pathname !== '/login') {
      setTimeout(() => {
        window.location.href = '/login'
      }, 1000)
    }
    
    return true // Indicates this was an auth error
  }
  
  return false // Not an auth error
}
