// ─── STATE ───────────────────────────────────────────────────────────────
const COLORS = ['#e8ff47','#4fa8ff','#4fffa0','#ff4f4f','#ffaa4f','#c084fc','#f472b6'];
const DAYS   = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const HOURS  = Array.from({length:14}, (_,i) => i+8);

let subjects  = JSON.parse(localStorage.getItem('sg-subjects') || '[]');
let schedule  = JSON.parse(localStorage.getItem('sg-schedule') || '{}');
let activeDay = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay()-1];
let selectedColor = COLORS[0];

let activeTimer = null;

// 🔔 CLEAN ALARM (FIXED)
const alarm = new Audio("/static/alarm.wav");
alarm.load();

// ─── SAVE ───────────────────────────────────────────────────────────────
function save() {
  localStorage.setItem('sg-subjects', JSON.stringify(subjects));
  localStorage.setItem('sg-schedule', JSON.stringify(schedule));
}

// ⏱ FORMAT TIME
function formatTime(minutes) {
  const totalSeconds = Math.floor(minutes * 60);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

// ─── STATS ──────────────────────────────────────────────────────────────
function updateStats() {
  const all = Object.values(schedule).flat();

  let totalMinutes = 0;
  let completed = 0;

  all.forEach(s => {
    totalMinutes += (60 - (s.remaining ?? 60));
    if (s.done) completed++;
  });

  const hours = (totalMinutes / 60).toFixed(1);

  document.getElementById('stat-sessions').textContent = all.length;
  document.getElementById('stat-done').textContent = completed;
  document.getElementById('stat-hours').textContent = hours + 'h';
}

// ─── CLEAR ALL ───────────────────────────────────────────────────────────
function clearSubjects() {
  if (!confirm('Remove all subjects and sessions?')) return;

  subjects = [];
  schedule = {};
  save();

  renderSubjects();
  renderTimeGrid();
}

// ─── CLEAR DAY ───────────────────────────────────────────────────────────
function clearDay() {
  if (!confirm('Clear all sessions for this day?')) return;

  HOURS.forEach(h => {
    delete schedule[`${activeDay}_${h}`];
  });

  save();
  renderTimeGrid();
}

// ─── COLOR PICKER ───────────────────────────────────────────────────────
function renderColorDots() {
  const el = document.getElementById('color-dots');
  el.innerHTML = '';

  COLORS.forEach(c => {
    const d = document.createElement('div');
    d.className = 'color-dot' + (c === selectedColor ? ' selected' : '');
    d.style.background = c;

    d.onclick = () => {
      selectedColor = c;
      renderColorDots();
    };

    el.appendChild(d);
  });
}

// ─── ADD SUBJECT ────────────────────────────────────────────────────────
function addSubject() {
  const name = document.getElementById('subj-name').value.trim();
  if (!name) return;

  subjects.push({
    id: Date.now().toString(),
    name,
    color: selectedColor
  });

  save();
  document.getElementById('subj-name').value = '';

  renderSubjects();
}

// ─── SUBJECT LIST ───────────────────────────────────────────────────────
function renderSubjects() {
  const ul = document.getElementById('subject-list');
  ul.innerHTML = '';

  if (!subjects.length) {
    ul.innerHTML = `<li class="empty-msg">No subjects yet.</li>`;
    return;
  }

  subjects.forEach(s => {
    const li = document.createElement('li');
    li.className = 'subject-item';
    li.innerHTML = `<span style="color:${s.color}; font-weight:bold;">${s.name}</span>`;
    ul.appendChild(li);
  });
}

// ─── DAY TABS ───────────────────────────────────────────────────────────
function renderDayTabs() {
  const el = document.getElementById('day-tabs');
  el.innerHTML = '';

  const todayName = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay()-1];

  DAYS.forEach(d => {
    const btn = document.createElement('button');

    btn.className =
      'day-tab' +
      (d === activeDay ? ' active' : '') +
      (d === todayName ? ' today' : '');

    btn.innerHTML =
      d.slice(0,3) +
      (d === todayName ? '<span class="day-dot"></span>' : '');

    btn.onclick = () => {
      activeDay = d;
      renderDayTabs();
      renderTimeGrid();
    };

    el.appendChild(btn);
  });
}

// ─── TIMER FUNCTIONS ─────────────────────────────────────────────────────
function startSession(key, idx) {
  const session = schedule[key][idx];

  if (session.running || session.done) return;

  session.running = true;

  activeTimer = setInterval(() => {
    if (session.remaining > 0) {
      session.remaining -= 1/60;
    }

    if (session.remaining <= 0) {
      completeSession(key, idx);
    }

    renderTimeGrid();
  }, 1000);

  save();
}

function pauseSession(key, idx) {
  const session = schedule[key][idx];

  session.running = false;
  clearInterval(activeTimer);

  save();
  renderTimeGrid();
}

// 🔔 FIXED COMPLETE SESSION
function completeSession(key, idx) {
  const session = schedule[key][idx];

  session.running = false;
  session.done = true;
  session.remaining = 0;

  clearInterval(activeTimer);

  // 🔔 Chrome-safe audio
  alarm.currentTime = 0;
  alarm.loop = false;
  alarm.volume = 1.0;

  const playPromise = alarm.play();
  if (playPromise !== undefined) {
    playPromise.catch(() => {
      alert("🔔 Session Completed!");
    });
  }

  save();
  renderTimeGrid();
}

// ─── TIME GRID ──────────────────────────────────────────────────────────
function renderTimeGrid() {
  const grid = document.getElementById('time-grid');
  grid.innerHTML = '';

  HOURS.forEach(h => {
    const key = `${activeDay}_${h}`;
    const sessions = schedule[key] || [];

    const row = document.createElement('div');
    row.className = 'time-slot';

    const label = document.createElement('div');
    label.className = 'time-label';
    label.textContent =
      h < 12 ? `${h}am` :
      h === 12 ? '12pm' :
      `${h-12}pm`;

    const content = document.createElement('div');
    content.className = 'slot-content';

    sessions.forEach((sess, idx) => {
      const subj = subjects.find(s => s.id === sess.subjectId);
      if (!subj) return;

      const block = document.createElement('div');
      block.className = 'session-block';

      block.innerHTML = `
        <span class="pill" style="background:${subj.color}">
          ${subj.name}
        </span>

        <span style="font-size:11px; color:#aaa;">
          ${formatTime(sess.remaining || 0)}
        </span>

        <div style="display:flex; gap:5px;">
          ${
            !sess.running && !sess.done
              ? `<button onclick="startSession('${key}',${idx})">▶</button>`
              : ''
          }

          ${
            sess.running
              ? `<button onclick="pauseSession('${key}',${idx})">⏸</button>`
              : ''
          }

          ${
            !sess.done
              ? `<button onclick="completeSession('${key}',${idx})">✔</button>`
              : `<span style="color:#4fffa0;">✔ Done</span>`
          }

          <button onclick="removeSession('${key}',${idx})">✕</button>
        </div>
      `;

      content.appendChild(block);
    });

    const addBtn = document.createElement('button');
    addBtn.className = 'slot-add-btn';
    addBtn.textContent = '+ add study session';

addBtn.onclick = () => {
  if (!subjects.length) return alert('Add subject first');

  // remove existing picker if already open
  const existing = content.querySelector('.slot-picker');
  if (existing) existing.remove();

  const picker = document.createElement('div');
  picker.className = 'slot-picker';

  subjects.forEach(s => {
    const chip = document.createElement('button');
    chip.className = 'slot-chip';
    chip.textContent = s.name;
    chip.style.background = s.color;

    chip.onclick = () => {
      addSession(key, s.id); // ✅ ONLY ONE SUBJECT
      picker.remove();
    };

    picker.appendChild(chip);
  });

  content.appendChild(picker);
};

    content.appendChild(addBtn);

    row.appendChild(label);
    row.appendChild(content);
    grid.appendChild(row);
  });

  updateStats();
}

// ─── SESSION FUNCTIONS ───────────────────────────────────────────────────
function addSession(key, subjectId) {
  // ✅ overwrite instead of push
  schedule[key] = [{
    subjectId: subjectId,
    remaining: 60,
    running: false,
    done: false
  }];

  save();
  renderTimeGrid();
}

function removeSession(key, idx) {
  schedule[key].splice(idx, 1);
  save();
  renderTimeGrid();
}

// 🔄 RENDER EXTENSION
const originalRender = renderTimeGrid;
renderTimeGrid = function () {
  originalRender();
  updateStreak();
};

// ─── BOOT ───────────────────────────────────────────────────────────────
renderColorDots();
renderSubjects();
renderDayTabs();
renderTimeGrid();