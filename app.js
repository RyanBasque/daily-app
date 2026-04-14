(() => {
  'use strict';

  // ===== XP / LEVEL CONFIG =====
  const XP_MAP = { easy: 10, medium: 25, hard: 50 };
  const DIFF_LABELS = { easy: 'Fácil', medium: 'Média', hard: 'Difícil' };

  function xpForLevel(level) {
    return (level * (level - 1) / 2) * 100;
  }

  function getLevelFromXP(totalXP) {
    let level = 1;
    while (xpForLevel(level + 1) <= totalXP) level++;
    return level;
  }

  // ===== STORAGE =====
  const KEYS = { user: 'qd_user', tasks: 'qd_tasks', history: 'qd_history' };

  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function save(key, data) { localStorage.setItem(key, JSON.stringify(data)); }

  function getUser() { return load(KEYS.user) || null; }
  function saveUser(user) { save(KEYS.user, user); }

  function getTasks() { return load(KEYS.tasks) || []; }
  function saveTasks(tasks) { save(KEYS.tasks, tasks); }

  function getHistory() { return load(KEYS.history) || []; }
  function saveHistory(history) { save(KEYS.history, history); }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // ===== DOM REFS =====
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const onboarding = $('#onboarding');
  const dashboard = $('#dashboard');
  const userName = $('#userName');
  const btnNext = $('#btnNextStep');
  const taskForm = $('#taskForm');
  const taskInput = $('#taskInput');
  const taskDesc = $('#taskDesc');
  const tasksList = $('#tasksList');
  const editModal = $('#editModal');
  const editForm = $('#editForm');
  const editInput = $('#editInput');
  const editDescInput = $('#editDesc');
  const editId = $('#editId');
  const cancelEdit = $('#cancelEdit');
  const levelUpToast = $('#levelUpToast');
  const toastLevel = $('#toastLevel');

  // Profile page
  const playerAvatar = $('#playerAvatar');
  const playerName = $('#playerName');
  const playerLevel = $('#playerLevel');
  const xpFill = $('#xpFill');
  const xpText = $('#xpText');
  const statTotal = $('#statTotal');
  const statCompleted = $('#statCompleted');
  const statStreak = $('#statStreak');
  const profileSince = $('#profileSince');
  const todayDate = $('#todayDate');
  const btnResetData = $('#btnResetData');
  const confirmModal = $('#confirmModal');
  const cancelReset = $('#cancelReset');
  const confirmReset = $('#confirmReset');

  // Report
  const prevMonth = $('#prevMonth');
  const nextMonth = $('#nextMonth');
  const currentMonthEl = $('#currentMonth');
  const summaryTasks = $('#summaryTasks');
  const summaryXP = $('#summaryXP');
  const summaryLevels = $('#summaryLevels');

  let levelChart = null;
  let tasksChart = null;
  let reportDate = new Date();

  // ===== NOTIFICATIONS =====
  function requestNotificationPermission() {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  function sendNotification(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    new Notification(title, { body });
  }

  function notifyPendingTasks() {
    const tasks = getTasks();
    const pending = tasks.filter(t => !t.completed);
    if (pending.length === 0) return;

    const s = pending.length === 1 ? 'missão te espera' : 'missões te esperam';
    sendNotification('Quest Daily', `${pending.length} ${s} hoje! 🗡️`);
  }

  // ===== DAILY RESET =====
  function resetTasksIfNewDay() {
    const tasks = getTasks();
    if (tasks.length === 0) return;

    const today = todayStr();
    let changed = false;

    tasks.forEach(t => {
      if (t.lastCompletedDate !== today && t.completed) {
        t.completed = false;
        delete t.completedAt;
        changed = true;
      }
    });

    if (changed) saveTasks(tasks);
  }

  // ===== INIT =====
  function init() {
    const user = getUser();
    if (!user) {
      showOnboarding();
    } else {
      resetTasksIfNewDay();
      showDashboard(user);
      notifyPendingTasks();
    }
  }

  // ===== ONBOARDING =====
  function showOnboarding() {
    onboarding.classList.remove('hidden');
    dashboard.classList.add('hidden');

    userName.addEventListener('input', () => {
      btnNext.disabled = userName.value.trim().length === 0;
    });

    btnNext.addEventListener('click', () => {
      const name = userName.value.trim();
      if (!name) return;
      requestNotificationPermission();
      const user = { name, totalXP: 0, createdAt: todayStr(), lastActiveDate: null };
      saveUser(user);
      showDashboard(user);
    });
  }

  // ===== DASHBOARD =====
  function showDashboard(user) {
    onboarding.classList.add('hidden');
    dashboard.classList.remove('hidden');

    setupNav();
    renderProfile(user);
    renderTasks();
    setupTaskForm();
    setupEditModal();
    setupResetData();
    setTodayLabel();
  }

  function setTodayLabel() {
    const d = new Date();
    const options = { weekday: 'short', day: 'numeric', month: 'short' };
    todayDate.textContent = d.toLocaleDateString('pt-BR', options);
  }

  // ===== NAV =====
  function setupNav() {
    $$('.tab').forEach(tab => {
      tab.addEventListener('click', () => {
        $$('.tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const page = tab.dataset.page;
        $$('.page').forEach(p => p.classList.add('hidden'));
        $(`#page-${page}`).classList.remove('hidden');
        if (page === 'report') renderReport();
        if (page === 'profile') renderProfile();
      });
    });
  }

  // ===== PROFILE =====
  function renderProfile(userOverride) {
    const user = userOverride || getUser();
    if (!user) return;

    const level = getLevelFromXP(user.totalXP);
    const currentLevelXP = xpForLevel(level);
    const nextLevelXP = xpForLevel(level + 1);
    const progressXP = user.totalXP - currentLevelXP;
    const neededXP = nextLevelXP - currentLevelXP;
    const pct = Math.min(100, (progressXP / neededXP) * 100);

    playerAvatar.textContent = user.name.charAt(0).toUpperCase();
    playerName.textContent = user.name;
    playerLevel.textContent = level;
    xpFill.style.width = pct + '%';
    xpText.textContent = `${progressXP} / ${neededXP} XP`;
    statTotal.textContent = user.totalXP;

    if (user.createdAt) {
      const parts = user.createdAt.split('-');
      const created = new Date(parts[0], parts[1] - 1, parts[2]);
      profileSince.textContent = `Jogando desde ${created.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}`;
    }

    const allHistory = getHistory();
    const completed = allHistory.filter(h => h.completedAt).length;
    statCompleted.textContent = completed;

    const streak = calculateStreak(allHistory);
    statStreak.textContent = streak;
  }

  function calculateStreak(history) {
    const completedDates = [...new Set(
      history.filter(h => h.completedAt).map(h => h.completedAt.split('T')[0])
    )].sort().reverse();

    if (completedDates.length === 0) return 0;

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < completedDates.length; i++) {
      const expected = new Date(today);
      expected.setDate(expected.getDate() - i);
      const expStr = `${expected.getFullYear()}-${String(expected.getMonth() + 1).padStart(2, '0')}-${String(expected.getDate()).padStart(2, '0')}`;
      if (completedDates.includes(expStr)) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }

  // ===== RESET DATA =====
  function setupResetData() {
    btnResetData.addEventListener('click', () => {
      confirmModal.classList.remove('hidden');
    });
    cancelReset.addEventListener('click', () => {
      confirmModal.classList.add('hidden');
    });
    confirmModal.addEventListener('click', (e) => {
      if (e.target === confirmModal) confirmModal.classList.add('hidden');
    });
    confirmReset.addEventListener('click', () => {
      localStorage.removeItem(KEYS.user);
      localStorage.removeItem(KEYS.tasks);
      localStorage.removeItem(KEYS.history);
      confirmModal.classList.add('hidden');
      location.reload();
    });
  }

  // ===== TASKS =====
  function renderTasks() {
    const tasks = getTasks();
    tasksList.innerHTML = '';

    if (tasks.length === 0) {
      tasksList.appendChild(createEmptyState());
      return;
    }

    const uncompleted = tasks.filter(t => !t.completed);
    const completed = tasks.filter(t => t.completed);
    [...uncompleted, ...completed].forEach(t => tasksList.appendChild(createTaskEl(t)));
  }

  function createEmptyState() {
    const div = document.createElement('div');
    div.className = 'empty-state';
    div.innerHTML = '<span class="empty-icon">📜</span><p>Nenhuma missão criada. Adicione suas tarefas diárias acima!</p>';
    return div;
  }

  function createTaskEl(task) {
    const el = document.createElement('div');
    el.className = 'task-item' + (task.completed ? ' completed' : '');
    el.dataset.id = task.id;

    const descHtml = task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : '';

    el.innerHTML = `
      <button class="task-check" title="Concluir">${task.completed ? '✓' : ''}</button>
      <div class="task-content">
        <span class="task-name">${escapeHtml(task.name)}</span>
        ${descHtml}
        <div class="task-meta">
          <span class="task-diff ${task.difficulty}">${DIFF_LABELS[task.difficulty]}</span>
          <span class="task-xp">${XP_MAP[task.difficulty]} XP</span>
        </div>
      </div>
      <div class="task-actions">
        ${!task.completed ? `<button class="btn-sm edit" title="Editar">✏️</button>` : ''}
        <button class="btn-sm delete" title="Apagar">🗑️</button>
      </div>
    `;

    el.querySelector('.task-check').addEventListener('click', () => toggleTask(task.id));
    const editBtn = el.querySelector('.edit');
    if (editBtn) editBtn.addEventListener('click', () => openEditModal(task));
    el.querySelector('.delete').addEventListener('click', () => deleteTask(task.id));

    return el;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function setupTaskForm() {
    taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = taskInput.value.trim();
      if (!name) return;
      const difficulty = document.querySelector('input[name="difficulty"]:checked').value;

      const description = taskDesc.value.trim();

      const task = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name,
        description,
        difficulty,
        completed: false,
        lastCompletedDate: null,
        createdAt: new Date().toISOString()
      };

      const tasks = getTasks();
      tasks.push(task);
      saveTasks(tasks);
      taskInput.value = '';
      taskDesc.value = '';
      renderTasks();
    });
  }

  function toggleTask(id) {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const user = getUser();
    const history = getHistory();
    const prevLevel = getLevelFromXP(user.totalXP);

    const today = todayStr();

    if (!task.completed) {
      task.completed = true;
      task.completedAt = new Date().toISOString();
      task.lastCompletedDate = today;
      user.totalXP += XP_MAP[task.difficulty];
      user.lastActiveDate = today;
      history.push({
        taskId: task.id,
        name: task.name,
        difficulty: task.difficulty,
        xp: XP_MAP[task.difficulty],
        completedAt: new Date().toISOString(),
        date: today
      });
    } else {
      task.completed = false;
      user.totalXP = Math.max(0, user.totalXP - XP_MAP[task.difficulty]);
      const idx = history.findIndex(h => h.taskId === id && h.date === today);
      if (idx !== -1) history.splice(idx, 1);
      delete task.completedAt;
    }

    saveTasks(tasks);
    saveUser(user);
    saveHistory(history);

    const newLevel = getLevelFromXP(user.totalXP);
    if (newLevel > prevLevel) showLevelUp(newLevel);

    renderProfile(user);
    renderTasks();
  }

  function deleteTask(id) {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const today = todayStr();

    if (task.completed && task.lastCompletedDate === today) {
      const user = getUser();
      user.totalXP = Math.max(0, user.totalXP - XP_MAP[task.difficulty]);
      saveUser(user);

      const history = getHistory();
      const idx = history.findIndex(h => h.taskId === id && h.date === today);
      if (idx !== -1) history.splice(idx, 1);
      saveHistory(history);
      renderProfile();
    }

    saveTasks(tasks.filter(t => t.id !== id));
    renderTasks();
  }

  // ===== EDIT MODAL =====
  function setupEditModal() {
    cancelEdit.addEventListener('click', closeEditModal);
    editModal.addEventListener('click', (e) => {
      if (e.target === editModal) closeEditModal();
    });

    editForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = editId.value;
      const name = editInput.value.trim();
      const difficulty = document.querySelector('input[name="editDifficulty"]:checked').value;
      if (!name) return;

      const tasks = getTasks();
      const task = tasks.find(t => t.id === id);
      if (!task) return;

      if (task.completed) {
        const user = getUser();
        const oldXP = XP_MAP[task.difficulty];
        const newXP = XP_MAP[difficulty];
        user.totalXP = Math.max(0, user.totalXP - oldXP + newXP);
        saveUser(user);

        const history = getHistory();
        const hEntry = history.find(h => h.taskId === id);
        if (hEntry) {
          hEntry.name = name;
          hEntry.difficulty = difficulty;
          hEntry.xp = newXP;
        }
        saveHistory(history);
        renderProfile();
      }

      task.name = name;
      task.description = editDescInput.value.trim();
      task.difficulty = difficulty;
      saveTasks(tasks);
      renderTasks();
      closeEditModal();
    });
  }

  function openEditModal(task) {
    editId.value = task.id;
    editInput.value = task.name;
    editDescInput.value = task.description || '';
    const radio = document.querySelector(`input[name="editDifficulty"][value="${task.difficulty}"]`);
    if (radio) radio.checked = true;
    editModal.classList.remove('hidden');
    editInput.focus();
  }

  function closeEditModal() {
    editModal.classList.add('hidden');
  }

  // ===== LEVEL UP TOAST =====
  function showLevelUp(level) {
    toastLevel.textContent = level;
    levelUpToast.classList.remove('hidden');
    requestAnimationFrame(() => levelUpToast.classList.add('show'));
    setTimeout(() => {
      levelUpToast.classList.remove('show');
      setTimeout(() => levelUpToast.classList.add('hidden'), 500);
    }, 3500);

    sendNotification('Level Up! 🎉', `Parabéns! Você alcançou o Nível ${level}!`);
  }

  // ===== REPORTS =====
  function renderReport() {
    const year = reportDate.getFullYear();
    const month = reportDate.getMonth();
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    currentMonthEl.textContent = `${monthNames[month]} ${year}`;

    const history = getHistory();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const dailyTasks = new Array(daysInMonth).fill(0);
    const dailyXP = new Array(daysInMonth).fill(0);

    let monthTasks = 0;
    let monthXP = 0;

    history.forEach(h => {
      const d = new Date(h.completedAt);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate() - 1;
        dailyTasks[day]++;
        dailyXP[day] += h.xp;
        monthTasks++;
        monthXP += h.xp;
      }
    });

    let xpBeforeMonth = 0;
    history.forEach(h => {
      const d = new Date(h.completedAt);
      if (d < new Date(year, month, 1)) xpBeforeMonth += h.xp;
    });

    const dailyLevels = [];
    let cumXP = xpBeforeMonth;
    for (let i = 0; i < daysInMonth; i++) {
      cumXP += dailyXP[i];
      dailyLevels.push(getLevelFromXP(cumXP));
    }

    const startLevel = getLevelFromXP(xpBeforeMonth);
    const endLevel = dailyLevels[dailyLevels.length - 1] || startLevel;
    const levelsGained = endLevel - startLevel;

    summaryTasks.textContent = monthTasks;
    summaryXP.textContent = monthXP;
    summaryLevels.textContent = levelsGained;

    const labels = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const chartColors = {
      primary: '#7c5cfc',
      primaryAlpha: 'rgba(124,92,252,.2)',
      easy: '#34d399',
      easyAlpha: 'rgba(52,211,153,.2)',
    };

    const commonOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,.05)' },
          ticks: { color: '#9896a8', font: { size: 10 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255,255,255,.05)' },
          ticks: { color: '#9896a8', font: { size: 10 }, stepSize: 1 }
        }
      }
    };

    if (levelChart) levelChart.destroy();
    levelChart = new Chart($('#levelChart'), {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Nível',
          data: dailyLevels,
          borderColor: chartColors.primary,
          backgroundColor: chartColors.primaryAlpha,
          fill: true,
          tension: .3,
          pointRadius: 2,
          pointHoverRadius: 5,
        }]
      },
      options: { ...commonOptions }
    });

    if (tasksChart) tasksChart.destroy();
    tasksChart = new Chart($('#tasksChart'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Tarefas',
          data: dailyTasks,
          backgroundColor: chartColors.easyAlpha,
          borderColor: chartColors.easy,
          borderWidth: 1,
          borderRadius: 4,
        }]
      },
      options: { ...commonOptions }
    });
  }

  prevMonth.addEventListener('click', () => {
    reportDate.setMonth(reportDate.getMonth() - 1);
    renderReport();
  });

  nextMonth.addEventListener('click', () => {
    reportDate.setMonth(reportDate.getMonth() + 1);
    renderReport();
  });

  // ===== KEYBOARD =====
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeEditModal();
      confirmModal.classList.add('hidden');
    }
  });

  // ===== START =====
  init();
})();
