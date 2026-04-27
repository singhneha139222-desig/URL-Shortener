// Dashboard Logic
let chartInstance = null;
let currentSearch = '';

// Check Auth
const initDashboard = () => {
    const userStr = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (!token || !userStr) {
        window.location.href = '/login.html';
        return;
    }

    const user = JSON.parse(userStr);
    
    // UI Setup
    document.getElementById('userName').textContent = `Hi, ${user.name.split(' ')[0]}`;

    // Load initial data
    loadStats();
    loadLinks();
    
    // Event Listeners
    setupEventListeners();
};

const setupEventListeners = () => {
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
    });

    // Shorten Form
    document.getElementById('shortenForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('shortenBtn');
        const originalText = btn.textContent;
        btn.innerHTML = '<div class="spinner mx-auto"></div>';
        btn.disabled = true;

        const payload = {
            originalUrl: document.getElementById('originalUrl').value
        };

        const alias = document.getElementById('customAlias')?.value;
        const expiry = document.getElementById('expiryDate')?.value;

        if (alias) payload.customAlias = alias;
        if (expiry) payload.expiryDate = expiry;

        try {
            const res = await apiCall('/url/shorten', 'POST', payload);
            showToast(res.message, 'success');
            
            // Reset form
            e.target.reset();
            
            // Reload data
            loadStats();
            loadLinks();
        } catch (error) {
            showToast(error.message, 'error');
        } finally {
            btn.textContent = originalText;
            btn.disabled = false;
        }
    });

    // Search
    let debounceTimer;
    document.getElementById('searchInput').addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            currentSearch = e.target.value;
            loadLinks();
        }, 300);
    });
};

const loadStats = async () => {
    try {
        const res = await apiCall('/url/stats');
        document.getElementById('statTotalLinks').textContent = res.totalLinks;
        document.getElementById('statTotalClicks').textContent = res.totalClicks;
    } catch (err) {
        console.error('Failed to load stats');
    }
};

const loadLinks = async () => {
    try {
        const tbody = document.getElementById('linksTableBody');
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4"><div class="spinner mx-auto" style="border-top-color: var(--primary);"></div></td></tr>';

        const res = await apiCall(`/url/user-links?search=${currentSearch}`);
        
        if (res.urls.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" class="text-center py-8 text-secondary">
                        No links found. Create your first short link above!
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = res.urls.map(url => `
            <tr>
                <td>
                    <div class="flex items-center gap-2">
                        <a href="${url.shortUrl}" target="_blank" class="short-url-link">/${url.shortCode}</a>
                    </div>
                    ${url.isExpired ? '<div class="text-error" style="font-size: 0.75rem; margin-top: 2px;">Expired</div>' : ''}
                </td>
                <td>
                    <a href="${url.originalUrl}" target="_blank" class="original-url-text" title="${url.originalUrl}">
                        ${url.originalUrl}
                    </a>
                    <div class="text-tertiary" style="font-size: 0.75rem; margin-top: 2px;">
                        ${new Date(url.createdAt).toLocaleDateString()}
                    </div>
                </td>
                <td class="font-bold">${url.clicks}</td>
                <td>
                    <div class="flex gap-2">
                        <button class="action-btn" onclick="copyToClipboard('${url.shortUrl}')" title="Copy">
                            <i class="fa-regular fa-copy"></i>
                        </button>
                        <button class="action-btn" onclick="showQR('${url._id}')" title="QR Code">
                            <i class="fa-solid fa-qrcode"></i>
                        </button>
                        <button class="action-btn" onclick="loadAnalytics('${url._id}')" title="Analytics">
                            <i class="fa-solid fa-chart-simple"></i>
                        </button>
                        <button class="action-btn delete" onclick="deleteLink('${url._id}')" title="Delete">
                            <i class="fa-regular fa-trash-can"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    } catch (err) {
        showToast('Failed to load links', 'error');
    }
};

const showQR = async (id) => {
    try {
        const res = await apiCall(`/url/qr/${id}`);
        document.getElementById('qrcode-img').src = res.qr;
        document.getElementById('qr-short-url').textContent = res.shortUrl;
        
        document.getElementById('downloadQrBtn').onclick = () => {
            const a = document.createElement('a');
            a.href = res.qr;
            a.download = `QR-${res.shortUrl.split('/').pop()}.png`;
            a.click();
        };
        
        openModal('qrModal');
    } catch (err) {
        showToast('Failed to generate QR code', 'error');
    }
};

const deleteLink = async (id) => {
    if (!confirm('Are you sure you want to delete this link?')) return;
    
    try {
        await apiCall(`/url/${id}`, 'DELETE');
        showToast('Link deleted', 'success');
        loadStats();
        loadLinks();
        // Clear analytics panel if it was showing the deleted link
        document.getElementById('analyticsContent').innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-chart-pie mb-2" style="font-size: 2rem;"></i>
                <p>Select a link to view its performance</p>
            </div>
        `;
    } catch (err) {
        showToast('Failed to delete link', 'error');
    }
};

const loadAnalytics = async (id) => {
    const container = document.getElementById('analyticsContent');
    container.innerHTML = `
        <div class="skeleton" style="height: 200px; margin-bottom: 1rem;"></div>
        <div class="skeleton" style="height: 100px;"></div>
    `;

    try {
        const { analytics } = await apiCall(`/url/analytics/${id}`);
        const user = JSON.parse(localStorage.getItem('user'));
        
        let html = `
            <div class="mb-4">
                <h4 class="text-primary font-bold">/${analytics.shortCode}</h4>
                <p class="text-secondary" style="font-size: 0.875rem;">Total Clicks: <span class="font-bold text-primary">${analytics.totalClicks}</span></p>
            </div>
            
            <div style="position: relative; height: 200px; width: 100%;" class="mb-4">
                <canvas id="clicksChart"></canvas>
            </div>
        `;

        if (analytics.devices) {
            html += `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                    <div>
                        <h5 class="text-secondary mb-2" style="font-size: 0.8rem; text-transform: uppercase;">Devices</h5>
                        ${Object.entries(analytics.devices).map(([dev, count]) => 
                            `<div class="flex justify-between mb-1" style="font-size: 0.875rem;">
                                <span>${dev}</span>
                                <span class="font-bold">${count}</span>
                            </div>`
                        ).join('')}
                    </div>
                    <div>
                        <h5 class="text-secondary mb-2" style="font-size: 0.8rem; text-transform: uppercase;">Browsers</h5>
                        ${Object.entries(analytics.browsers).slice(0, 3).map(([br, count]) => 
                            `<div class="flex justify-between mb-1" style="font-size: 0.875rem;">
                                <span>${br}</span>
                                <span class="font-bold">${count}</span>
                            </div>`
                        ).join('')}
                    </div>
                </div>
            `;
        }

        container.innerHTML = html;

        // Render Chart
        const ctx = document.getElementById('clicksChart').getContext('2d');
        if (chartInstance) chartInstance.destroy();

        const labels = analytics.clickTrends.map(t => {
            const d = new Date(t.date);
            return `${d.getMonth() + 1}/${d.getDate()}`;
        }).reverse();
        
        const data = analytics.clickTrends.map(t => t.clicks).reverse();

        chartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Clicks',
                    data,
                    borderColor: '#6366f1',
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: { beginAtZero: true, ticks: { stepSize: 1 } }
                }
            }
        });

    } catch (err) {
        container.innerHTML = `<div class="text-error">Failed to load analytics: ${err.message}</div>`;
    }
};

// Initialize
document.addEventListener('DOMContentLoaded', initDashboard);
