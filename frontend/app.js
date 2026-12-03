/**
 * EcoChef - Lógica da Aplicação Frontend
 * Comunicação com API backend via Auth.apiFetch()
 */

// Estado global
let currentRecipeId = null;
let selectedRating = 0;

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    // Verificar se há token na URL (callback do OAuth server-side)
    handleAuthCallback();
});

// ============================================
// AUTENTICAÇÃO / CALLBACK
// ============================================

function handleAuthCallback() {
    const urlParams = new URLSearchParams(window.location.search);
    const idToken = urlParams.get('id_token');
    const error = urlParams.get('error');

    if (error) {
        document.getElementById('login-error').textContent = `Erro: ${error}`;
        document.getElementById('login-error').style.display = 'block';
        window.history.replaceState({}, document.title, window.location.pathname);
        return;
    }

    if (idToken) {
        // Guardar token e validar
        localStorage.setItem('ecochef_id_token', idToken);
        Auth.validateTokenAndRestoreSession(idToken);
        window.history.replaceState({}, document.title, window.location.pathname);
    }
}

// ============================================
// NAVEGAÇÃO ENTRE ECRÃS
// ============================================

function showScreen(screenId) {
    const screens = document.querySelectorAll('.card');
    screens.forEach(s => s.classList.add('hidden'));
    const target = document.getElementById(screenId);
    if (target) {
        target.classList.remove('hidden');
    }

    // Carregar dados específicos do ecrã
    switch (screenId) {
        case 'dashboard-screen':
            loadDashboard();
            break;
        case 'pantry-screen':
            loadPantryData();
            break;
        case 'recipe-history-screen':
            loadHistory();
            break;
        case 'favorites-screen':
            loadFavorites();
            break;
        case 'admin-screen':
            if (Auth.isAdmin()) loadAdminData();
            break;
    }
}

function showTab(tabId) {
    // Esconder todas as tabs
    document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));

    // Mostrar tab selecionada
    document.getElementById(tabId).classList.remove('hidden');
    event.target.classList.add('active');
}

// ============================================
// DASHBOARD
// ============================================

async function loadDashboard() {
    if (!Auth.isAuthenticated()) return;

    const welcomeEl = document.getElementById('dashboard-welcome');
    const menuEl = document.getElementById('daily-menu');

    try {
        // Obter perfil para saudação
        const profileRes = await Auth.apiFetch('/perfil');
        const profile = await profileRes.json();
        welcomeEl.textContent = `Bem-vindo, ${profile.Nome}! Aqui está a sua ementa de hoje:`;

        // TODO: Obter ementa do dia da API (quando endpoint existir)
        menuEl.innerHTML = `
            <div class="card-item">
                <h3>🍳 Pequeno-almoço</h3>
                <p>Carregando...</p>
            </div>
            <div class="card-item">
                <h3>🥗 Almoço</h3>
                <p>Carregando...</p>
            </div>
            <div class="card-item">
                <h3>🍲 Jantar</h3>
                <p>Carregando...</p>
            </div>
        `;
    } catch (err) {
        console.error('Erro ao carregar dashboard:', err);
    }
}

// ============================================
// DESPENSA
// ============================================

async function loadPantryData() {
    await Promise.all([
        loadPantryItems(),
        loadIngredientsForSelect(),
        loadAllergies(),
        loadDiets(),
        loadPreferences(),
    ]);
}

async function loadPantryItems() {
    try {
        const res = await Auth.apiFetch('/despensa');
        const items = await res.json();
        renderPantryList(items);
    } catch (err) {
        console.error('Erro ao carregar despensa:', err);
    }
}

function renderPantryList(items) {
    const container = document.getElementById('pantry-list');
    if (!items.length) {
        container.innerHTML = '<p class="empty-message">Despensa vazia. Adicione ingredientes acima.</p>';
        return;
    }

    container.innerHTML = items.map(item => `
        <div class="pantry-item">
            <div class="item-info">
                <strong>${item.NomeIngrediente}</strong>
                <span>${item.Quantidade} ${item.Unidade}</span>
                ${item.DataValidade ? `<span class="expiry ${isExpiringSoon(item.DataValidade) ? 'soon' : ''}">
                    📅 ${formatDate(item.DataValidade)}
                </span>` : ''}
            </div>
            <button class="btn btn-danger btn-sm" onclick="deletePantryItem(${item.IdItem})">Remover</button>
        </div>
    `).join('');
}

async function loadIngredientsForSelect() {
    try {
        const res = await Auth.apiFetch('/ingredientes');
        const ingredients = await res.json();

        const selects = ['pantry-ingredient-select', 'blacklist-ingredient-select'];
        selects.forEach(id => {
            const select = document.getElementById(id);
            if (select) {
                select.innerHTML = '<option value="">Selecione um ingrediente...</option>' +
                    ingredients.map(i => `<option value="${i.IdIngrediente}">${i.Nome} (${i.Categoria})</option>`).join('');
            }
        });
    } catch (err) {
        console.error('Erro ao carregar ingredientes:', err);
    }
}

async function addPantryItem() {
    const idIngrediente = document.getElementById('pantry-ingredient-select').value;
    const quantidade = document.getElementById('pantry-quantity').value;
    const unidade = document.getElementById('pantry-unit').value;
    const dataValidade = document.getElementById('pantry-expiry').value || null;

    if (!idIngrediente || !quantidade) {
        alert('Selecione ingrediente e quantidade');
        return;
    }

    try {
        const res = await Auth.apiFetch('/despensa', {
            method: 'POST',
            body: JSON.stringify({ idIngrediente: Number(idIngrediente), quantidade: Number(quantidade), unidade, dataValidade }),
        });
        if (res.ok) {
            document.getElementById('pantry-ingredient-select').value = '';
            document.getElementById('pantry-quantity').value = '';
            document.getElementById('pantry-expiry').value = '';
            loadPantryItems();
        } else {
            const err = await res.json();
            alert(err.error || 'Erro ao adicionar item');
        }
    } catch (err) {
        console.error('Erro:', err);
        alert('Erro ao adicionar item');
    }
}

async function deletePantryItem(idItem) {
    if (!confirm('Remover este item da despensa?')) return;

    try {
        const res = await Auth.apiFetch(`/despensa/${idItem}`, { method: 'DELETE' });
        if (res.ok) {
            loadPantryItems();
        } else {
            alert('Erro ao remover item');
        }
    } catch (err) {
        console.error('Erro:', err);
    }
}

// ============================================
// ALERGIAS E DIETAS
// ============================================

async function loadAllergies() {
    try {
        const [allergiesRes, profileRes] = await Promise.all([
            Auth.apiFetch('/alergias'),
            Auth.apiFetch('/perfil'),
        ]);
        const allergies = await allergiesRes.json();
        const profile = await profileRes.json();
        const userAllergyIds = new Set(profile.alergias?.map(a => a.IdAlergia) || []);

        const container = document.getElementById('allergies-checkboxes');
        container.innerHTML = allergies.map(a => `
            <label>
                <input type="checkbox" value="${a.IdAlergia}" ${userAllergyIds.has(a.IdAlergia) ? 'checked' : ''}>
                ${a.Nome} ${a.Descricao ? `- ${a.Descricao}` : ''}
            </label>
        `).join('');
    } catch (err) {
        console.error('Erro ao carregar alergias:', err);
    }
}

async function saveAllergies() {
    const selected = Array.from(document.querySelectorAll('#allergies-checkboxes input:checked'))
        .map(cb => Number(cb.value));

    try {
        const res = await Auth.apiFetch('/perfil', {
            method: 'PUT',
            body: JSON.stringify({ idsAlergias: selected }),
        });
        if (res.ok) {
            alert('Alergias guardadas!');
        } else {
            alert('Erro ao guardar');
        }
    } catch (err) {
        console.error('Erro:', err);
    }
}

async function loadDiets() {
    try {
        const [dietsRes, profileRes] = await Promise.all([
            Auth.apiFetch('/dietas'),
            Auth.apiFetch('/perfil'),
        ]);
        const diets = await dietsRes.json();
        const userDietIds = new Set(profile.dietas?.map(d => d.IdDieta) || []);

        const container = document.getElementById('diets-checkboxes');
        container.innerHTML = diets.map(d => `
            <label>
                <input type="checkbox" value="${d.IdDieta}" ${userDietIds.has(d.IdDieta) ? 'checked' : ''}>
                ${d.Nome} ${d.Descricao ? `- ${d.Descricao}` : ''}
            </label>
        `).join('');
    } catch (err) {
        console.error('Erro ao carregar dietas:', err);
    }
}

async function saveDiets() {
    const selected = Array.from(document.querySelectorAll('#diets-checkboxes input:checked'))
        .map(cb => Number(cb.value));

    try {
        const res = await Auth.apiFetch('/perfil', {
            method: 'PUT',
            body: JSON.stringify({ idsDietas: selected }),
        });
        if (res.ok) {
            alert('Dietas guardadas!');
        } else {
            alert('Erro ao guardar');
        }
    } catch (err) {
        console.error('Erro:', err);
    }
}

// ============================================
// LISTA NEGRA / PREFERÊNCIAS
// ============================================

async function loadPreferences() {
    try {
        const res = await Auth.apiFetch('/preferencias-ingredientes');
        const prefs = await res.json();
        renderPreferencesList(prefs);
    } catch (err) {
        console.error('Erro ao carregar preferências:', err);
    }
}

function renderPreferencesList(prefs) {
    const container = document.getElementById('preferences-list');
    if (!prefs.length) {
        container.innerHTML = '<p class="empty-message">Sem preferências definidas.</p>';
        return;
    }

    const icons = { 'Rejeitado': '🚫', 'Neutro': '⚪', 'Preferido': '⭐' };
    container.innerHTML = prefs.map(p => `
        <div class="pantry-item">
            <div class="item-info">
                <strong>${icons[p.Preferencia] || ''} ${p.NomeIngrediente}</strong>
                <span>${p.Preferencia}</span>
                ${p.Motivo ? `<span class="motivo">${p.Motivo}</span>` : ''}
            </div>
        </div>
    `).join('');
}

async function savePreference() {
    const idIngrediente = document.getElementById('blacklist-ingredient-select').value;
    const preferencia = document.getElementById('blacklist-preference').value;
    const motivo = document.getElementById('blacklist-motivo').value;

    if (!idIngrediente) {
        alert('Selecione um ingrediente');
        return;
    }

    try {
        const res = await Auth.apiFetch('/preferencias-ingredientes', {
            method: 'PUT',
            body: JSON.stringify({ idIngrediente: Number(idIngrediente), preferencia, motivo }),
        });
        if (res.ok) {
            document.getElementById('blacklist-ingredient-select').value = '';
            document.getElementById('blacklist-motivo').value = '';
            loadPreferences();
        } else {
            const err = await res.json();
            alert(err.error || 'Erro ao guardar');
        }
    } catch (err) {
        console.error('Erro:', err);
    }
}

// ============================================
// HISTÓRICO E FAVORITOS
// ============================================

async function loadHistory() {
    try {
        const res = await Auth.apiFetch('/historico');
        const history = await res.json();
        renderHistoryList(history);
    } catch (err) {
        console.error('Erro ao carregar histórico:', err);
    }
}

function renderHistoryList(history) {
    const container = document.getElementById('history-list');
    if (!history.length) {
        container.innerHTML = '<p class="empty-message">Sem histórico. Gere a sua primeira receita!</p>';
        return;
    }

    container.innerHTML = history.map(h => `
        <div class="pantry-item">
            <div class="item-info">
                <strong>${h.Titulo || 'Receita'}</strong>
                <span>${formatDateTime(h.DataPedido)}</span>
                <span class="status ${h.Estado === 'Sucesso' ? 'success' : 'error'}">${h.Estado}</span>
            </div>
            <button class="btn btn-primary btn-sm" onclick="viewRecipe(${h.IdReceita})">Ver</button>
        </div>
    `).join('');
}

async function loadFavorites() {
    try {
        const res = await Auth.apiFetch('/favoritos');
        const favorites = await res.json();
        renderFavoritesList(favorites);
    } catch (err) {
        console.error('Erro ao carregar favoritos:', err);
    }
}

function renderFavoritesList(favorites) {
    const container = document.getElementById('favorites-list');
    if (!favorites.length) {
        container.innerHTML = '<p class="empty-message">Sem favoritos ainda.</p>';
        return;
    }

    container.innerHTML = favorites.map(f => `
        <div class="pantry-item">
            <div class="item-info">
                <strong>⭐ ${f.Titulo}</strong>
                <span>${formatDate(f.DataGuardado)}</span>
            </div>
            <button class="btn btn-primary btn-sm" onclick="viewRecipe(${f.IdReceita})">Ver</button>
        </div>
    `).join('');
}

// ============================================
// RECEITAS / IA
// ============================================

async function generateRecipe() {
    // TODO: Implementar chamada a POST /api/receitas/gerar
    alert('Funcionalidade de geração de receita com IA será implementada na Fase 4.');
}

async function viewRecipe(idReceita) {
    currentRecipeId = idReceita;
    showScreen('recipe-screen');
    loadRecipeDetails(idReceita);
}

async function loadRecipeDetails(idReceita) {
    try {
        const res = await Auth.apiFetch(`/receitas/${idReceita}`);
        const recipe = await res.json();
        renderRecipe(recipe);
    } catch (err) {
        console.error('Erro ao carregar receita:', err);
    }
}

function renderRecipe(recipe) {
    document.getElementById('recipe-title').textContent = recipe.Titulo;
    document.getElementById('recipe-meta').innerHTML = `
        <b>Tempo:</b> ${recipe.TempoPreparacao} min |
        <b>Porções:</b> ${recipe.Porcoes} |
        <b>Calorias:</b> ${recipe.Calorias} kcal
    `;

    document.getElementById('recipe-ingredients').innerHTML =
        recipe.ingredientes?.map(i => `<li>${i.Quantidade} ${i.Unidade} de ${i.Nome}</li>`).join('') || 'Sem ingredientes';

    document.getElementById('recipe-steps').innerHTML =
        recipe.passos?.map(p => `<li>${p.Instrucao}</li>`).join('') || 'Sem passos';
}

async function saveFavorite() {
    if (!currentRecipeId) return;
    try {
        const res = await Auth.apiFetch(`/favoritos/${currentRecipeId}`, { method: 'POST' });
        if (res.ok) alert('Adicionado aos favoritos!');
    } catch (err) { console.error(err); }
}

function rateRecipe() {
    selectedRating = 0;
    document.querySelectorAll('#rating-stars span').forEach(s => s.classList.remove('active'));
    document.getElementById('rating-comment').value = '';
    document.getElementById('rating-modal').classList.remove('hidden');
}

function closeModal() {
    document.getElementById('rating-modal').classList.add('hidden');
}

document.getElementById('rating-stars').addEventListener('click', (e) => {
    if (e.target.dataset.rating) {
        selectedRating = Number(e.target.dataset.rating);
        document.querySelectorAll('#rating-stars span').forEach((s, i) => {
            s.classList.toggle('active', i < selectedRating);
        });
    }
});

async function submitRating() {
    if (!selectedRating || !currentRecipeId) return;
    try {
        const res = await Auth.apiFetch(`/receitas/${currentRecipeId}/avaliacao`, {
            method: 'POST',
            body: JSON.stringify({ rating: selectedRating, comentario: document.getElementById('rating-comment').value }),
        });
        if (res.ok) {
            alert('Avaliação enviada!');
            closeModal();
        }
    } catch (err) { console.error(err); }
}

// ============================================
// ADMIN
// ============================================

async function loadAdminData() {
    try {
        const [metricsRes, usersRes] = await Promise.all([
            Auth.apiFetch('/admin/metricas'),
            Auth.apiFetch('/admin/utilizadores'),
        ]);
        const metrics = await metricsRes.json();
        const users = await usersRes.json();
        renderAdminMetrics(metrics);
        renderAdminUsers(users);
    } catch (err) {
        console.error('Erro ao carregar admin:', err);
    }
}

function renderAdminMetrics(metrics) {
    document.getElementById('admin-metrics').innerHTML = `
        <div class="card-item stat"><h2>${metrics.utilizadores || 0}</h2><p>Utilizadores</p></div>
        <div class="card-item stat"><h2>${metrics.receitas || 0}</h2><p>Receitas</p></div>
        <div class="card-item stat"><h2>${metrics.tokens || 0}</h2><p>Tokens IA</p></div>
    `;
}

function renderAdminUsers(users) {
    const container = document.getElementById('admin-users');
    container.innerHTML = users.map(u => `
        <div class="pantry-item">
            <div class="item-info">
                <strong>${u.Nome}</strong>
                <span>${u.Email}</span>
                <span class="badge ${u.NivelAcesso === 'Administrador' ? 'admin' : 'user'}">${u.NivelAcesso}</span>
                <span class="badge ${u.Estado === 'Ativo' ? 'active' : 'suspended'}">${u.Estado}</span>
            </div>
        </div>
    `).join('');
}

// ============================================
// UTILITÁRIOS
// ============================================

function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-PT');
}

function formatDateTime(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleString('pt-PT');
}

function isExpiringSoon(dateStr) {
    if (!dateStr) return false;
    const expiry = new Date(dateStr);
    const now = new Date();
    const diff = expiry - now;
    return diff > 0 && diff < 3 * 24 * 60 * 60 * 1000; // 3 dias
}

// Disponibilizar globalmente para onclick inline
window.showScreen = showScreen;
window.showTab = showTab;
window.addPantryItem = addPantryItem;
window.deletePantryItem = deletePantryItem;
window.saveAllergies = saveAllergies;
window.saveDiets = saveDiets;
window.savePreference = savePreference;
window.generateRecipe = generateRecipe;
window.viewRecipe = viewRecipe;
window.saveFavorite = saveFavorite;
window.rateRecipe = rateRecipe;
window.closeModal = closeModal;
window.submitRating = submitRating;
window.loadDashboard = loadDashboard;
window.Auth = Auth;