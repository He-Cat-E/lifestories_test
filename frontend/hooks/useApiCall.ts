import { useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { isAuthError } from '@/lib/auth-utils'

interface UseApiCallOptions<T> {
  onSuccess?: (data: T) => void
  onError?: (error: any) => void
  onFinally?: () => void
  onAuthError?: () => void
}

export function useApiCall<T = any>(options: UseApiCallOptions<T> = {}) {
  const [isLoading, setIsLoading] = useState(false)
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<any>(null)
  const isCallingRef = useRef(false)
  const router = useRouter()

  const execute = useCallback(async (apiCall: () => Promise<T>) => {
    // Prevent duplicate calls
    if (isCallingRef.current) {
      console.log('API call already in progress, skipping...')
      return
    }

    isCallingRef.current = true
    setIsLoading(true)
    setError(null)

    try {
      const result = await apiCall()
      setData(result)
      options.onSuccess?.(result)
      return result
    } catch (err: any) {
      setError(err)
      
      // Check if it's an authentication error
      if (isAuthError(err)) {
        console.log('Authentication error detected, logging out user')
        api.removeAuthToken()
        options.onAuthError?.()
        
        // Redirect to login after a short delay
        setTimeout(() => {
          router.push('/login')
        }, 1000)
      } else {
        options.onError?.(err)
      }
      
      throw err
    } finally {
      setIsLoading(false)
      isCallingRef.current = false
      options.onFinally?.()
    }
  }, [router]) // Remove options from dependency array to prevent infinite re-renders

  return {
    execute,
    isLoading,
    data,
    error,
    reset: () => {
      setData(null)
      setError(null)
      isCallingRef.current = false
    }
  }
}
