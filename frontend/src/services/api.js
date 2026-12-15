import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 65000
});

// Keep JWT in memory + sessionStorage fallback only for active browser tab reload (never sensitive health data in localStorage)
let authToken = sessionStorage.getItem('diacare_session_token') || '';

export function setAuthToken(token) {
  authToken = token || '';
  if (authToken) {
    sessionStorage.setItem('diacare_session_token', authToken);
  } else {
    sessionStorage.removeItem('diacare_session_token');
  }
}

export function getAuthToken() {
  return authToken;
}

api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && authToken) {
      setAuthToken('');
    }
    return Promise.reject(error);
  }
);

export default api;
