// Base API functionality
const API_URL = '/api';

// Authentication helper
const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
};

// Global API caller
const apiCall = async (endpoint, method = 'GET', body = null) => {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders()
        }
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, options);
        const data = await response.json();
        
        if (!response.ok) {
            // Handle token expiration
            if (response.status === 401 && !endpoint.includes('/auth/login')) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/login.html';
                throw new Error('Session expired');
            }
            throw new Error(data.message || 'API Error');
        }
        
        return data;
    } catch (error) {
        throw error;
    }
};

// Toast Notification System
const showToast = (message, type = 'success') => {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'success' 
        ? '<i class="fa-solid fa-circle-check" style="color: var(--success);"></i>'
        : '<i class="fa-solid fa-circle-exclamation" style="color: var(--error);"></i>';
        
    toast.innerHTML = `
        ${icon}
        <div>${message}</div>
    `;

    container.appendChild(toast);

    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 10);

    // Remove after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
};

// Copy to clipboard helper
const copyToClipboard = async (text) => {
    try {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard!', 'success');
    } catch (err) {
        showToast('Failed to copy', 'error');
    }
};

// Modal helpers
const openModal = (id) => {
    document.getElementById(id).classList.add('show');
};

const closeModal = (id) => {
    document.getElementById(id).classList.remove('show');
};
