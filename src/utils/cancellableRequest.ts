/**
 * Cancellable Network Request Utilities
 * Provides utilities for making cancellable fetch requests to prevent memory leaks
 */
import React from 'react';

/**
 * Interface for a cancellable request
 */
export interface CancellableRequest<T> {
  promise: Promise<T>;
  cancel: () => void;
}

/**
 * Create a cancellable fetch request
 * @param url - The URL to fetch
 * @param options - Fetch options
 * @returns A cancellable request object
 */
export const createCancellableRequest = <T>(
  url: string,
  options?: RequestInit
): CancellableRequest<T> => {
  // Create an AbortController to enable request cancellation
  const controller = new AbortController();
  const { signal } = controller;
  
  // Create the fetch promise
  const promise = fetch(url, { ...options, signal })
    .then(response => {
      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}: ${response.statusText}`);
      }
      return response.json() as Promise<T>;
    });
  
  // Return both the promise and a cancel function
  return {
    promise,
    cancel: () => controller.abort()
  };
};

/**
 * Hook to manage cancellable requests in React components
 * @param requestFn - Function that returns a Promise
 * @param dependencies - Dependencies array for useEffect
 * @returns The result of the request
 */
export const useCancellableRequest = <T>(
  requestFn: () => Promise<T>,
  dependencies: any[] = []
): { data: T | null; error: Error | null; isLoading: boolean } => {
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState<Error | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  
  React.useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();
    
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const result = await requestFn();
        
        if (isMounted) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (isMounted && err.name !== 'AbortError') {
          setError(err instanceof Error ? err : new Error(String(err)));
          setData(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };
    
    fetchData();
    
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, dependencies);
  
  return { data, error, isLoading };
};

/**
 * Create a cancellable Supabase query
 * @param query - Supabase query
 * @returns A cancellable request object
 */
export const createCancellableSupabaseQuery = <T>(
  query: any
): CancellableRequest<T> => {
  let isCancelled = false;
  let unsubscribe: (() => void) | null = null;
  
  const promise = new Promise<T>((resolve, reject) => {
    // Execute the query
    query
      .then((result: any) => {
        if (!isCancelled) {
          resolve(result);
        }
      })
      .catch((error: any) => {
        if (!isCancelled) {
          reject(error);
        }
      });
    
    // If the query has a subscription method, store it for cleanup
    if (query.subscription && typeof query.subscription.unsubscribe === 'function') {
      unsubscribe = () => query.subscription.unsubscribe();
    }
  });
  
  return {
    promise,
    cancel: () => {
      isCancelled = true;
      if (unsubscribe) {
        unsubscribe();
      }
    }
  };
};

/**
 * Execute multiple requests in parallel with cancellation support
 * @param requests - Array of cancellable requests
 * @returns A promise that resolves when all requests complete
 */
export const executeParallelRequests = <T>(
  requests: CancellableRequest<T>[]
): CancellableRequest<T[]> => {
  const promise = Promise.all(requests.map(request => request.promise));
  
  return {
    promise,
    cancel: () => requests.forEach(request => request.cancel())
  };
};
