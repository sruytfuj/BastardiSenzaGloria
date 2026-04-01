// Telegram WebApp SDK Initialization
const tg = window.Telegram.WebApp;
tg.expand();

// DOM Elements
const pseudonymEl = document.getElementById('pseudonym');
const levelEl = document.getElementById('level');
const xpProgressEl = document.getElementById('xp-progress');
const xpCurrentEl = document.getElementById('xp-current');
const creditsEl = document.getElementById('credits');
const tasksDoneEl = document.getElementById('tasks-done');
const historyListEl = document.getElementById('history-list');

// Theme Management
function changeTheme(themeName) {
    document.body.className = themeName;
    localStorage.setItem('game-theme', themeName);
}

// Load Saved Theme
const savedTheme = localStorage.getItem('game-theme');
if (savedTheme) {
    changeTheme(savedTheme);
}

// Fetch Data (Simulated for now, would connect to backend API)
async function loadUserData() {
    // In a real app, we'd use tg.initData to authenticate
    const userData = tg.initDataUnsafe.user;
    
    // Default values for testing
    const mockData = {
        pseudonym: userData ? (userData.username || userData.first_name) : "Recluta",
        level: 2,
        xp: 140,
        nextXp: 400,
        credits: 45,
        tasksDone: 3,
        history: [
            { action: "Task Completato", details: "Porta una prova di coraggio", date: "Oggi" },
            { action: "Livello Up", details: "Raggiunto livello 2", date: "Ieri" },
            { action: "Pacco Sorpresa", details: "Trovati 20 crediti", date: "2 giorni fa" }
        ]
    };

    render(mockData);
}

function render(data) {
    pseudonymEl.innerText = data.pseudonym;
    levelEl.innerText = data.level;
    creditsEl.innerText = data.credits;
    tasksDoneEl.innerText = data.tasksDone;
    xpCurrentEl.innerText = data.xp;
    
    const progress = (data.xp / data.nextXp) * 100;
    xpProgressEl.style.width = `${progress}%`;

    if (data.history.length > 0) {
        historyListEl.innerHTML = data.history.map(item => `
            <div class="history-item">
                <h3>${item.action}</h3>
                <p>${item.details}</p>
                <span class="history-date">${item.date}</span>
            </div>
        `).join('');
    }
}

loadUserData();
