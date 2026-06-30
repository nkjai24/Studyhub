import axios from 'axios';
import { toast } from 'sonner';

let rawApiUrl = import.meta.env.VITE_API_URL || 'https://studyhub-backend-rxk1.onrender.com/api';
if (rawApiUrl && !rawApiUrl.endsWith('/api') && !rawApiUrl.endsWith('/api/')) {
  rawApiUrl = rawApiUrl.replace(/\/$/, '') + '/api';
}
const API_URL = rawApiUrl;

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach Auth Token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response Interceptor: Handle Global Errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || 'Something went wrong';
    
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      // We'll handle redirection to /auth via global state or router
    }

    // Only toast on non-GET errors or specific failures
    if (error.config.method !== 'get' || error.response?.status >= 500) {
      toast.error(message);
    }

    return Promise.reject(error);
  }
);

export default api;
