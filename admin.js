const API = '';
let adminToken = localStorage.getItem('adminToken');
let currentAdminPage = 1;
let editingArticleId = null;
let allCategories = [];

// ── AUTH ─────────────────────────────────────────────────────────
async function doLogin(e) {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    document.getElementById('btn-text').textContent = 'Signing in...';

    const res = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    const data = await res.json();

    if (!res.ok) {
        errEl.textContent = data.error || 'Login failed';
        errEl.classList.remove('hidden');
        document.getElementById('btn-text').textContent = 'Login';
        return;
    }
    localStorage.setItem('adminToken', data.token);
    localStorage.setItem('adminUsername', data.username);
    window.location.href = '/admin/dashboard';
}

function doLogout() {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUsername');
    window.location.href = '/admin/login';
}

function checkAuth() {
    if (!adminToken && window.location.pathname.includes('dashboard')) {
        window.location.href = '/admin/login';
    }
    if (adminToken && window.location.pathname.includes('login')) {
        window.location.href = '/admin/dashboard';
    }
}

function authHeaders() {
    return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` };
}

// ── NAVIGATION ───────────────────────────────────────────────────
function switchSection(section) {
    document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById(`section-${section}`).classList.add('active');
    document.querySelector(`[data-section="${section}"]`)?.classList.add('active');
    document.getElementById('page-title').textContent = section.charAt(0).toUpperCase() + section.slice(1);
    if (section === 'articles') loadAdminArticles();
    if (section === 'categories') loadCategories();
    if (section === 'dashboard') loadDashboard();
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ── DASHBOARD ────────────────────────────────────────────────────
async function loadDashboard() {
    const [statsRes, catsRes] = await Promise.all([
        fetch(`${API}/api/articles/stats/summary`, { headers: authHeaders() }),
        fetch(`${API}/api/categories/`)
    ]);
    const stats = await statsRes.json();
    const cats = await catsRes.json();

    document.getElementById('stat-total').textContent = stats.total;
    document.getElementById('stat-published').textContent = stats.published;
    document.getElementById('stat-drafts').textContent = stats.drafts;
    document.getElementById('stat-categories').textContent = cats.length;

    // Category chart
    const ctx = document.getElementById('catChart')?.getContext('2d');
    if (ctx) {
        const existing = Chart.getChart(ctx);
        if (existing) existing.destroy();
        const labels = stats.by_category.map(c => c._id || 'Unknown');
        const values = stats.by_category.map(c => c.count);
        const colors = ['#e63946','#457b9d','#2a9d8f','#e9c46a','#f4a261','#8b5cf6'];
        new Chart(ctx, {
            type: 'doughnut',
            data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 0 }] },
            options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { font: { size: 12 } } } } }
        });
    }

    // Top viewed
    const list = document.getElementById('top-viewed-list');
    if (list) {
        list.innerHTML = stats.top_viewed.map(a => `
            <div class="top-article-item">
                <span class="top-art-title">${a.title}</span>
                <span class="views-badge"><i class="fas fa-eye"></i> ${a.views || 0}</span>
            </div>`).join('') || '<p style="color:#aaa;font-size:.85rem">No data yet</p>';
    }
}

// ── ARTICLES ─────────────────────────────────────────────────────
async function loadAdminArticles() {
    const search = document.getElementById('admin-search')?.value || '';
    const category = document.getElementById('admin-cat-filter')?.value || '';
    const status = document.getElementById('admin-status-filter')?.value || '';
    const params = new URLSearchParams({ page: currentAdminPage, limit: 10 });
    if (search) params.append('search', search);
    if (category) params.append('category', category);

    const res = await fetch(`${API}/api/articles/?${params}`);
    const data = await res.json();

    let articles = data.articles;
    if (status) articles = articles.filter(a => a.status === status);

    const tbody = document.getElementById('articles-table-body');
    if (!tbody) return;
    tbody.innerHTML = articles.map(a => {
        const date = a.created_at ? new Date(a.created_at).toLocaleDateString('en-IN') : '—';
        return `<tr>
            <td style="max-width:240px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${a.title}">${a.title}</td>
            <td>${a.category}</td>
            <td>${a.author || 'Admin'}</td>
            <td><span class="status-badge ${a.status}">${a.status}</span></td>
            <td>${a.views || 0}</td>
            <td>${date}</td>
            <td>
                <div class="action-btns">
                    <button class="btn-edit" onclick="openEditModal('${a._id}')"><i class="fas fa-edit"></i> Edit</button>
                    <button class="btn-delete" onclick="deleteArticle('${a._id}')"><i class="fas fa-trash"></i> Delete</button>
                </div>
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="7" style="text-align:center;color:#aaa;padding:30px">No articles found</td></tr>';

    // Admin pagination
    const pages = data.pages;
    const pag = document.getElementById('admin-pagination');
    if (pag) {
        pag.innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) =>
            `<button class="page-btn ${i + 1 === currentAdminPage ? 'active' : ''}" onclick="currentAdminPage=${i+1};loadAdminArticles()">${i + 1}</button>`
        ).join('') : '';
    }
}

// ── ARTICLE MODAL ─────────────────────────────────────────────────
function openArticleModal() {
    editingArticleId = null;
    document.getElementById('modal-title').textContent = 'Add Article';
    clearArticleForm();
    document.getElementById('article-modal').classList.add('open');
}

async function openEditModal(id) {
    editingArticleId = id;
    document.getElementById('modal-title').textContent = 'Edit Article';
    const res = await fetch(`${API}/api/articles/${id}`);
    const a = await res.json();
    document.getElementById('art-title').value = a.title;
    document.getElementById('art-summary').value = a.summary || '';
    document.getElementById('art-content').value = a.content;
    document.getElementById('art-category').value = a.category;
    document.getElementById('art-author').value = a.author || '';
    document.getElementById('art-image').value = a.image_url || '';
    document.getElementById('art-tags').value = (a.tags || []).join(', ');
    document.getElementById('art-status').value = a.status || 'published';
    document.getElementById('article-modal').classList.add('open');
}

function clearArticleForm() {
    ['art-title', 'art-summary', 'art-content', 'art-author', 'art-image', 'art-tags'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    const artAuthor = document.getElementById('art-author');
    if (artAuthor) artAuthor.value = 'Admin';
    const status = document.getElementById('art-status');
    if (status) status.value = 'published';
}

async function saveArticle() {
    const payload = {
        title: document.getElementById('art-title').value.trim(),
        summary: document.getElementById('art-summary').value.trim(),
        content: document.getElementById('art-content').value.trim(),
        category: document.getElementById('art-category').value,
        author: document.getElementById('art-author').value.trim(),
        image_url: document.getElementById('art-image').value.trim(),
        tags: document.getElementById('art-tags').value.split(',').map(t => t.trim()).filter(Boolean),
        status: document.getElementById('art-status').value
    };

    if (!payload.title || !payload.content || !payload.category) {
        showToast('Title, content and category are required.', 'error'); return;
    }

    const url = editingArticleId ? `${API}/api/articles/${editingArticleId}` : `${API}/api/articles/`;
    const method = editingArticleId ? 'PUT' : 'POST';

    const res = await fetch(url, { method, headers: authHeaders(), body: JSON.stringify(payload) });
    if (res.ok) {
        showToast(editingArticleId ? 'Article updated!' : 'Article created!', 'success');
        closeModal('article-modal');
        loadAdminArticles();
        loadDashboard();
    } else {
        const d = await res.json();
        showToast(d.error || 'Error saving article', 'error');
    }
}

async function deleteArticle(id) {
    if (!confirm('Are you sure you want to delete this article?')) return;
    const res = await fetch(`${API}/api/articles/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (res.ok) {
        showToast('Article deleted', 'success');
        loadAdminArticles();
        loadDashboard();
    } else {
        showToast('Error deleting article', 'error');
    }
}

// ── CATEGORIES ────────────────────────────────────────────────────
async function loadCategories() {
    const res = await fetch(`${API}/api/categories/`);
    allCategories = await res.json();

    // Category cards grid
    const grid = document.getElementById('cat-cards-grid');
    if (grid) {
        grid.innerHTML = allCategories.map(c => `
            <div class="cat-card">
                <div class="cat-color-dot" style="background:${c.color}"></div>
                <div class="cat-card-info">
                    <h4>${c.name}</h4>
                    <p>${c.slug}</p>
                </div>
                <button class="cat-delete-btn" onclick="deleteCategory('${c._id}')"><i class="fas fa-times"></i></button>
            </div>`).join('');
    }

    // Article category dropdowns
    ['art-category', 'admin-cat-filter'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const savedVal = el.value;
        el.innerHTML = (id === 'admin-cat-filter' ? '<option value="">All Categories</option>' : '<option value="">Select category</option>') +
            allCategories.map(c => `<option value="${c.slug}">${c.name}</option>`).join('');
        if (savedVal) el.value = savedVal;
    });
}

function openCatModal() { document.getElementById('cat-modal').classList.add('open'); }

async function saveCategory() {
    const name = document.getElementById('cat-name').value.trim();
    const color = document.getElementById('cat-color').value;
    if (!name) { showToast('Category name is required', 'error'); return; }

    const res = await fetch(`${API}/api/categories/`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name, color })
    });
    if (res.ok) {
        showToast('Category added!', 'success');
        document.getElementById('cat-name').value = '';
        closeModal('cat-modal');
        loadCategories();
    } else {
        const d = await res.json();
        showToast(d.error || 'Error adding category', 'error');
    }
}

async function deleteCategory(id) {
    if (!confirm('Delete this category?')) return;
    const res = await fetch(`${API}/api/categories/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (res.ok) { showToast('Category deleted', 'success'); loadCategories(); }
    else showToast('Error deleting category', 'error');
}

// ── UTILITIES ─────────────────────────────────────────────────────
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function showToast(msg, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.className = `toast ${type}`;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
}

// ── INIT ──────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
    checkAuth();

    const username = localStorage.getItem('adminUsername');
    if (username) {
        const el = document.getElementById('admin-username');
        if (el) el.innerHTML = `<i class="fas fa-user-circle"></i> ${username}`;
    }

    // Sidebar navigation
    document.querySelectorAll('.nav-item[data-section]').forEach(item => {
        item.addEventListener('click', e => {
            e.preventDefault();
            switchSection(item.dataset.section);
        });
    });

    // Load initial dashboard data
    if (document.getElementById('section-dashboard')) {
        loadDashboard();
        loadCategories();
    }
});