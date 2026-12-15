import axios from 'axios';

// Centralized API origin and axios instance for all API calls.
export const API_BASE = process.env.REACT_APP_API_URL ||
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:5000'
        : 'https://forensictoolproject.onrender.com');

export const getLocalDateStr = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const api = axios.create({
    baseURL: API_BASE,
    withCredentials: true,
    timeout: 45000,
});

// Attach JWT token to every outgoing request
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Automatically handle expired/revoked sessions (HTTP 401)
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error?.response?.status === 401) {
            const path = window.location.pathname || '';
            const isPublicAuthPage = path.startsWith('/login') || path.startsWith('/activate') || path.startsWith('/reset-password');
            if (!isPublicAuthPage && localStorage.getItem('token')) {
                localStorage.removeItem('token');
                localStorage.removeItem('user_id');
                localStorage.removeItem('username');
                localStorage.removeItem('is_admin');
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default api;
