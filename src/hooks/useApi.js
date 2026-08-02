import { useState, useCallback } from 'react';

const API_BASE = '/api';
const MAX_RETRIES = 3;
const RETRY_DELAY = 5000;

/**
 * Custom hook for authenticated API calls.
 * GET requests may retry transient failures; mutations are never replayed automatically.
 */
export function useApi() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async (endpoint, options = {}) => {
    setLoading(true);
    setError(null);

    let lastError = null;
    const retries = options.retries ?? MAX_RETRIES;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const url = `${API_BASE}${endpoint}`;
        const token = localStorage.getItem('fa_token');
        const baseHeaders = { 'Content-Type': 'application/json' };
        if (token) baseHeaders.Authorization = `Bearer ${token}`;

        const {
          body,
          headers: customHeaders = {},
          retries: ignoredRetries,
          ...fetchOptions
        } = options;
        void ignoredRetries;

        const response = await fetch(url, {
          ...fetchOptions,
          headers: { ...baseHeaders, ...customHeaders },
          body: body === undefined ? undefined : JSON.stringify(body),
        });

        if (response.status === 401) {
          localStorage.removeItem('fa_token');
          window.location.href = '/login';
          return null;
        }

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const requestError = new Error(errorData.error || `Request failed with status ${response.status}`);
          requestError.status = response.status;
          throw requestError;
        }

        const data = await response.json();
        setLoading(false);
        return data;
      } catch (err) {
        lastError = err;
        const retryable = !err.status || err.status >= 500;
        if (attempt < retries && retryable) {
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
          continue;
        }
        break;
      }
    }

    setError(lastError?.message || 'Request failed');
    setLoading(false);
    return null;
  }, []);

  const get = useCallback((endpoint, options = {}) => {
    return fetchData(endpoint, { method: 'GET', ...options });
  }, [fetchData]);

  const post = useCallback((endpoint, body, options = {}) => {
    return fetchData(endpoint, { method: 'POST', body, retries: 0, ...options });
  }, [fetchData]);

  const remove = useCallback((endpoint, options = {}) => {
    return fetchData(endpoint, { method: 'DELETE', retries: 0, ...options });
  }, [fetchData]);

  const clearError = useCallback(() => setError(null), []);

  return { loading, error, get, post, delete: remove, clearError };
}
