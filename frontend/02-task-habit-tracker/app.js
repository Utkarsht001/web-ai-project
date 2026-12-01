(function () {
  const STORAGE_KEY = 'utkarsh_workspace_tasks_v1';
  const HABITS_KEY = 'utkarsh_workspace_habits_v1';
  const THEME_KEY = 'utkarsh_workspace_theme';

  let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || [
    {
      id: Date.now() - 3000,
      title: 'Review Bootstrap Landing Page responsiveness',
      category: 'Work',
      priority: 'High',
      dueDate: new Date().toISOString().slice(0, 10),
      completed: true,
      createdAt: Date.now() - 3000
    },
    {
      id: Date.now() - 2000,
      title: 'Build DOM filter and sorting algorithms',
      category: 'Study',
      priority: 'High',
      dueDate: new Date().toISOString().slice(0, 10),
      completed: false,
      createdAt: Date.now() - 2000
    },
    {
      id: Date.now() - 1000,
      title: 'Evening 30-minute walk',
      category: 'Health',
      priority: 'Medium',
      dueDate: '',
      completed: false,
      createdAt: Date.now() - 1000
    }
  ];

  let habits = JSON.parse(localStorage.getItem(HABITS_KEY) || 'null') || [
    { id: 1, name: 'Code 60 mins', done: true, streak: 7 },
    { id: 2, name: 'Read Tech Docs', done: false, streak: 4 },
    { id: 3, name: 'Hydrate 2.5L', done: true, streak: 11 }
  ];

  const els = {
    html: document.documentElement,
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    taskForm: document.getElementById('taskForm'),
    taskTitle: document.getElementById('taskTitle'),
    taskCategory: document.getElementById('taskCategory'),
    taskPriority: document.getElementById('taskPriority'),
    taskDueDate: document.getElementById('taskDueDate'),
    searchInput: document.getElementById('searchInput'),
    statusFilter: document.getElementById('statusFilter'),
    categoryFilter: document.getElementById('categoryFilter'),
    sortSelect: document.getElementById('sortSelect'),
    taskList: document.getElementById('taskList'),
    emptyState: document.getElementById('emptyState'),
    clearCompletedBtn: document.getElementById('clearCompletedBtn'),
    statTotal: document.getElementById('statTotal'),
    statCompleted: document.getElementById('statCompleted'),
    statPending: document.getElementById('statPending'),
    statRate: document.getElementById('statRate'),
    progressFill: document.getElementById('progressFill'),
    habitInput: document.getElementById('habitInput'),
    addHabitBtn: document.getElementById('addHabitBtn'),
    habitList: document.getElementById('habitList'),
    habitSummary: document.getElementById('habitSummary')
  };

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    localStorage.setItem(HABITS_KEY, JSON.stringify(habits));
  }

  function applyTheme(theme) {
    els.html.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    els.themeToggleBtn.textContent = theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
  }

  applyTheme(localStorage.getItem(THEME_KEY) || 'light');

  els.themeToggleBtn.addEventListener('click', () => {
    const next = els.html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const rate = total === 0 ? 0 : Math.round((completed / total) * 100);

    els.statTotal.textContent = String(total);
    els.statCompleted.textContent = String(completed);
    els.statPending.textContent = String(pending);
    els.statRate.textContent = `${rate}%`;
    els.progressFill.style.width = `${rate}%`;
  }

  function getFilteredAndSortedTasks() {
    const query = els.searchInput.value.trim().toLowerCase();
    const status = els.statusFilter.value;
    const category = els.categoryFilter.value;
    const sortBy = els.sortSelect.value;

    const priorityRank = { High: 1, Medium: 2, Low: 3 };

    return tasks
      .filter((task) => {
        if (status === 'active' && task.completed) return false;
        if (status === 'completed' && !task.completed) return false;
        if (category !== 'all' && task.category !== category) return false;
        if (query && !task.title.toLowerCase().includes(query)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
        if (sortBy === 'alpha') return a.title.localeCompare(b.title);
        if (sortBy === 'dueDate') {
          return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
        }
        return b.createdAt - a.createdAt;
      });
  }

  function renderTasks() {
    const visible = getFilteredAndSortedTasks();
    els.taskList.replaceChildren();
    els.emptyState.hidden = visible.length > 0;

    visible.forEach((task) => {
      const li = document.createElement('li');
      li.className = `task-item${task.completed ? ' completed' : ''}`;
      li.dataset.id = String(task.id);

      const left = document.createElement('div');
      left.className = 'task-left';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = task.completed;
      checkbox.ariaLabel = `Mark ${task.title} complete`;
      checkbox.addEventListener('change', () => {
        task.completed = checkbox.checked;
        saveState();
        renderAll();
      });

      const content = document.createElement('div');
      const titleEl = document.createElement('div');
      titleEl.className = 'task-title';
      titleEl.textContent = task.title;

      const meta = document.createElement('div');
      meta.className = 'task-meta';

      const catPill = document.createElement('span');
      catPill.className = 'pill';
      catPill.textContent = task.category;

      const prioPill = document.createElement('span');
      prioPill.className = `pill ${task.priority}`;
      prioPill.textContent = `${task.priority} Priority`;

      meta.append(catPill, prioPill);

      if (task.dueDate) {
        const dueEl = document.createElement('span');
        dueEl.textContent = `Due: ${task.dueDate}`;
        meta.appendChild(dueEl);
      }

      content.append(titleEl, meta);
      left.append(checkbox, content);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-delete';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => {
        tasks = tasks.filter((t) => t.id !== task.id);
        saveState();
        renderAll();
      });

      li.append(left, delBtn);
      els.taskList.appendChild(li);
    });
  }

  function renderHabits() {
    els.habitList.replaceChildren();
    const doneCount = habits.filter((h) => h.done).length;
    els.habitSummary.textContent = `${doneCount}/${habits.length} today`;

    habits.forEach((habit) => {
      const li = document.createElement('li');
      li.className = 'habit-item';

      const left = document.createElement('label');
      left.className = 'habit-left';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = habit.done;
      cb.addEventListener('change', () => {
        habit.done = cb.checked;
        habit.streak = Math.max(0, habit.streak + (cb.checked ? 1 : -1));
        saveState();
        renderHabits();
      });

      const text = document.createElement('span');
      text.textContent = `${habit.name} (🔥 ${habit.streak}d)`;
      left.append(cb, text);

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'icon-delete';
      rmBtn.textContent = '×';
      rmBtn.addEventListener('click', () => {
        habits = habits.filter((h) => h.id !== habit.id);
        saveState();
        renderHabits();
      });

      li.append(left, rmBtn);
      els.habitList.appendChild(li);
    });
  }

  function renderAll() {
    updateStats();
    renderTasks();
    renderHabits();
  }

  els.taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = els.taskTitle.value.trim();
    if (!title) return;

    tasks.unshift({
      id: Date.now(),
      title,
      category: els.taskCategory.value,
      priority: els.taskPriority.value,
      dueDate: els.taskDueDate.value,
      completed: false,
      createdAt: Date.now()
    });
    els.taskForm.reset();
    saveState();
    renderAll();
  });

  els.addHabitBtn.addEventListener('click', () => {
    const name = els.habitInput.value.trim();
    if (!name) return;
    habits.push({ id: Date.now(), name, done: false, streak: 0 });
    els.habitInput.value = '';
    saveState();
    renderHabits();
  });

  els.clearCompletedBtn.addEventListener('click', () => {
    tasks = tasks.filter((t) => !t.completed);
    saveState();
    renderAll();
  });

  [els.searchInput, els.statusFilter, els.categoryFilter, els.sortSelect].forEach((ctrl) => {
    ctrl.addEventListener('input', renderTasks);
    ctrl.addEventListener('change', renderTasks);
  });

  renderAll();
})();
