import axios from 'axios';

const api = axios.create({
    baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api`,
});

// Adicionar token automaticamente em cada pedido
api.interceptors.request.use((config) => {
    // Se a request já trouxe Authorization (ex.: token do paciente),
    // não sobrescrever com o token "admin/médico".
    const existing = config.headers?.authorization || config.headers?.Authorization;
    if (existing) return config;

    const token = localStorage.getItem('token');
    if (token) {
        config.headers['authorization'] = token;
    }
    return config;
});

export default api;