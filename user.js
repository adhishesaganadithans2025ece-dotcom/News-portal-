const API = '';  // Flask serves on same origin
let currentPage = 1;
let currentCategory = '';
let currentSearch = '';

// ── Load categories ──────────────────────────────────────────────
async function loadCategories() {
    const res = await fetch(`${API}/api/categories/`);
    const cats = await res.json();

    // Nav categories
    const nav = document.getElementById('nav-categories');
    if (nav) {
        nav.innerHTML = cats.map(c =>
            `<a href="#" class="nav-cat" onclick="filterByCategory('${c.slug}')">${c.name}</a>`
        ).join('');
    }

    // Category filter buttons
    const bar = document.getElementById('category-buttons');
    if (bar) {
        bar.innerHTML = cats.map(c =>
            `<button class="cat-btn" data-cat="${c.slug}" onclick="filterByCategory('${c.slug}')">${c.name}</button>`
        ).join('');
    }

    // Footer categories
    const footer = document.getElementById('footer-categories');
    if (footer) {
        footer.innerHTML = cats.map(c =>
            `<li><a href="#" onclick="filterByCategory('${c.slug}')">${c.name}</a></li>`
        ).join('');
    }
}

// ── Filter by category ───────────────────────────────────────────
function filterByCategory(slug) {
    currentCategory = slug;
    currentPage = 1;
    document.querySelectorAll('.cat-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.cat === slug);
    });
    loadArticles();
    window.scrollTo({ top: 300, behavior: 'smooth' });
}

// ── Search ───────────────────────────────────────────────────────
function doSearch() {
    const input = document.getElementById('search-input');
    if (!input) return;
    currentSearch = input.value.trim();
    currentPage = 1;
    currentCategory = '';
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    const allBtn = document.querySelector('.cat-btn[data-cat=""]');
    if (allBtn) allBtn.classList.add('active');
    loadArticles();
}

// Allow Enter key to search
document.getElementById('search-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doSearch();
});

// ── Load articles ────────────────────────────────────────────────
async function loadArticles() {
    const grid = document.getElementById('articles-grid');
    if (!grid) return;
    grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:40px;color:#888">Loading articles...</p>';

    const params = new URLSearchParams({ page: currentPage, limit: 9 });
    if (currentCategory) params.append('category', currentCategory);
    if (currentSearch) params.append('search', currentSearch);

    const res = await fetch(`${API}/api/articles/?${params}`);
    const data = await res.json();

    if (!data.articles.length) {
        grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:40px;color:#888">No articles found.</p>';
        document.getElementById('pagination').innerHTML = '';
        return;
    }

    grid.innerHTML = data.articles.map(a => articleCard(a)).join('');
    renderPagination(data.pages, data.page);
}

function articleCard(a) {
    const date = a.created_at ? new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const img = a.image_url || `https://picsum.photos/seed/${a._id}/600/400`;
    return `
    <div class="article-card">
        <div class="card-image">
            <a href="/article/${a._id}">
                <img src="${img}" alt="${a.title}" loading="lazy" onerror="this.src='https://picsum.photos/seed/${a._id}/600/400'">
            </a>
        </div>
        <div class="card-body">
            <div class="card-meta">
                <span class="cat-badge">${a.category || 'General'}</span>
                <span class="card-date">${date}</span>
            </div>
            <h3><a href="/article/${a._id}">${a.title}</a></h3>
            <p>${a.summary || a.content.substring(0, 150)}...</p>
            <div class="card-footer">
                <span class="card-author"><i class="fas fa-user-circle"></i> ${a.author || 'Admin'}</span>
                <a href="/article/${a._id}" class="read-more">Read more →</a>
            </div>
        </div>
    </div>`;
}

// ── Pagination ───────────────────────────────────────────────────
function renderPagination(pages, current) {
    const el = document.getElementById('pagination');
    if (!el || pages <= 1) { if (el) el.innerHTML = ''; return; }
    let html = '';
    if (current > 1) html += `<button class="page-btn" onclick="goPage(${current - 1})">‹</button>`;
    for (let i = 1; i <= pages; i++) {
        html += `<button class="page-btn ${i === current ? 'active' : ''}" onclick="goPage(${i})">${i}</button>`;
    }
    if (current < pages) html += `<button class="page-btn" onclick="goPage(${current + 1})">›</button>`;
    el.innerHTML = html;
}

function goPage(p) {
    currentPage = p;
    loadArticles();
    window.scrollTo({ top: 300, behavior: 'smooth' });
}

// ── Load hero featured article ───────────────────────────────────
async function loadHero() {
    const res = await fetch(`${API}/api/articles/?page=1&limit=1`);
    const data = await res.json();
    if (!data.articles.length) return;
    const a = data.articles[0];
    document.getElementById('hero-title').textContent = a.title;
    document.getElementById('hero-summary').textContent = (a.summary || a.content).substring(0, 180) + '...';
    document.getElementById('hero-link').href = `/article/${a._id}`;
}

// ── Load single article ──────────────────────────────────────────
async function loadArticle(id) {
    const container = document.getElementById('article-container');
    const res = await fetch(`${API}/api/articles/${id}`);
    if (!res.ok) { container.innerHTML = '<p>Article not found.</p>'; return; }
    const a = await res.json();
    const date = a.created_at ? new Date(a.created_at).toLocaleDateString('en-IN', { dateStyle: 'long' }) : '';
    const img = a.image_url || `https://picsum.photos/seed/${a._id}/1200/600`;
    document.title = `${a.title} — NewsPortal`;
    container.innerHTML = `
        <a href="/" style="color:#888;font-size:.9rem;display:inline-block;margin-bottom:20px;">← Back to Home</a>
        <img class="art-hero-image" src="${img}" alt="${a.title}" onerror="this.style.display='none'">
        <div class="art-meta">
            <span class="cat-badge">${a.category}</span>
            <span><i class="fas fa-user"></i> ${a.author || 'Admin'}</span>
            <span><i class="fas fa-calendar"></i> ${date}</span>
            <span><i class="fas fa-eye"></i> ${a.views || 0} views</span>
        </div>
        <h1>${a.title}</h1>
        <div class="art-content">${a.content.replace(/\n/g, '<br>')}</div>
        ${a.tags?.length ? `<div style="margin-top:30px">${a.tags.map(t => `<span style="background:#f0f2f5;padding:4px 12px;border-radius:20px;font-size:.8rem;margin-right:6px">#${t}</span>`).join('')}</div>` : ''}
    `;
}

// ── Init ─────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
    await loadCategories();
    if (document.getElementById('articles-grid')) {
        await loadHero();
        await loadArticles();
    }
    if (typeof articleId !== 'undefined') {
        await loadArticle(articleId);
    }
});