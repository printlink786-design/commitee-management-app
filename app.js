/* ===== CommitteeOS — app.js ===== */

/* ---------- DATA ---------- */
const DEFAULTERS = [];


const COMMITTEES = [];


const TRANSACTIONS = [];


const WEEK_DATA  = [0, 0, 0, 0, 0, 0, 0];
const MONTH_DATA = [0, 0, 0, 0, 0, 0, 0, 0];
const WEEK_LABELS  = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const MONTH_LABELS = ['Week1','Week2','Week3','Week4','Week5','Week6','Week7','Week8'];

const SPARK_COLORS = {
  collection: 'rgba(255,215,0,',
  committees:  'rgba(111,163,255,',
  defaulters:  'rgba(255,77,109,',
  members:     'rgba(155,89,182,',
};

/* ---------- PARTICLES ---------- */
function initParticles() {
  const container = document.getElementById('bgParticles');
  for (let i = 0; i < 18; i++) {
    const el = document.createElement('div');
    el.className = 'particle';
    const s = Math.random() * 200 + 60;
    el.style.cssText = `
      width:${s}px; height:${s}px;
      left:${Math.random()*100}%;
      animation-duration:${Math.random()*20+15}s;
      animation-delay:${Math.random()*15}s;
      opacity:${Math.random()*0.4+0.1};
    `;
    container.appendChild(el);
  }
}

/* ---------- CLOCK ---------- */
function updateClock() {
  const el = document.getElementById('headerDate');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleString('en-PK', {
    weekday:'short', day:'2-digit', month:'short',
    year:'numeric', hour:'2-digit', minute:'2-digit'
  });
}

/* ---------- COUNTER ANIMATION ---------- */
function animateCounter(el, target, prefix='', suffix='', duration=1800) {
  const start = performance.now();
  const fmt = (n) => prefix + Math.round(n).toLocaleString('en-IN') + suffix;
  function step(ts) {
    const pct = Math.min((ts - start) / duration, 1);
    const ease = 1 - Math.pow(1 - pct, 4);
    el.textContent = fmt(Math.round(target * ease));
    if (pct < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function initCounters() {
  animateCounter(document.getElementById('collectionVal'), 0, 'Rs. ');
  animateCounter(document.getElementById('committeesVal'), 0);
  animateCounter(document.getElementById('defaultersVal'), 0);
  animateCounter(document.getElementById('membersVal'), 0);
}

/* ---------- SPARKLINES (pure canvas) ---------- */
function drawSparkline(canvasId, data, colorBase) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const min = Math.min(...data), max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => ({
    x: (i / (data.length - 1)) * W,
    y: H - ((v - min) / range) * (H * 0.85) - H * 0.07
  }));

  ctx.clearRect(0, 0, W, H);

  // Fill area
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, colorBase + '0.4)');
  grad.addColorStop(1, colorBase + '0)');
  ctx.beginPath();
  ctx.moveTo(pts[0].x, H);
  pts.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length-1].x, H);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Line
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.strokeStyle = colorBase + '1)';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function initSparklines() {
  drawSparkline('sparkCollection', [0,0,0,0,0,0,0], SPARK_COLORS.collection);
  drawSparkline('sparkCommittees', [0,0,0,0,0,0,0], SPARK_COLORS.committees);
  drawSparkline('sparkDefaulters', [0,0,0,0,0,0,0], SPARK_COLORS.defaulters);
  drawSparkline('sparkMembers',    [0,0,0,0,0,0,0], SPARK_COLORS.members);
}

/* ---------- MAIN BAR CHART ---------- */
let activeChart = null;
function drawBarChart(data, labels) {
  const canvas = document.getElementById('collectionChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const pad = { top:20, right:10, bottom:30, left:52 };
  const cW = W - pad.left - pad.right;
  const cH = H - pad.top - pad.bottom;

  ctx.clearRect(0, 0, W, H);

  const max = Math.max(...data) * 1.15;
  const barW = cW / data.length * 0.5;
  const gap   = cW / data.length;

  // Grid lines
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + cH - (i / 4) * cH;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(W - pad.right, y);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(200,215,255,0.45)';
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'right';
    const label = i === 0 ? '0' : ((max * i / 4 / 1000).toFixed(0) + 'K');
    ctx.fillText(label, pad.left - 6, y + 4);
  }

  data.forEach((val, i) => {
    const x = pad.left + i * gap + gap / 2 - barW / 2;
    const barH = (val / max) * cH;
    const y = pad.top + cH - barH;

    // Bar gradient
    const grad = ctx.createLinearGradient(0, y, 0, pad.top + cH);
    grad.addColorStop(0, 'rgba(255,215,0,0.95)');
    grad.addColorStop(1, 'rgba(184,134,11,0.4)');

    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, [6, 6, 0, 0]);
    ctx.fillStyle = grad;
    ctx.fill();

    // X Label
    ctx.fillStyle = 'rgba(200,215,255,0.5)';
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], pad.left + i * gap + gap / 2, H - 6);
  });
}

function switchChart(btn, mode) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (mode === 'week') drawBarChart(WEEK_DATA, WEEK_LABELS);
  else drawBarChart(MONTH_DATA, MONTH_LABELS);
}

/* ---------- DONUT CHART ---------- */
function drawDonut() {
  const canvas = document.getElementById('donutChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const cx = canvas.width / 2, cy = canvas.height / 2, r = 80, inner = 52;
  const slices = [
    { value: 1, color: '#FFD700' },
    { value: 1, color: '#1a3a8f' },
    { value: 1, color: '#9b59b6' },
  ];
  const total = slices.reduce((s, sl) => s + sl.value, 0);
  let start = -Math.PI / 2;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  slices.forEach(sl => {
    const angle = (sl.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + angle);
    ctx.arc(cx, cy, inner, start + angle, start, true);
    ctx.closePath();
    ctx.fillStyle = sl.color;
    ctx.fill();
    start += angle + 0.025;
  });

  // Center circle
  ctx.beginPath();
  ctx.arc(cx, cy, inner - 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,20,71,0.95)';
  ctx.fill();
}

/* ---------- DEFAULTERS TABLE ---------- */
function renderDefaulters(list) {
  const tbody = document.getElementById('defaultersTbody');
  if (!tbody) return;
  tbody.innerHTML = list.map((d, i) => {
    const badge = d.status === 'Critical' ? 'badge-danger'
                : d.status === 'Warning'  ? 'badge-warn'
                : 'badge-blue';
    return `<tr>
      <td>${i + 1}</td>
      <td><strong style="color:var(--text-primary)">${d.name}</strong></td>
      <td>${d.committee}</td>
      <td style="color:var(--danger);font-weight:700">Rs. ${Math.round(d.due).toLocaleString('en-IN')}</td>
      <td>${d.days} days</td>
      <td><span class="badge ${badge}">${d.status}</span></td>
      <td><button class="act-link" onclick="sendReminder('${d.name}')">Send Reminder</button></td>
    </tr>`;
  }).join('');
}

/* ---------- COMMITTEES TABLE ---------- */
let committeeData = [...COMMITTEES];
function renderCommittees(list) {
  const tbody = document.getElementById('committeesTbody');
  if (!tbody) return;
  tbody.innerHTML = list.map((c, i) => {
    const badge = c.status === 'Active' ? 'badge-success' : 'badge-warn';
    return `<tr>
      <td>${i + 1}</td>
      <td><strong style="color:var(--text-primary)">${c.name}</strong></td>
      <td>${c.organizer}</td>
      <td>${c.members}</td>
      <td style="color:var(--gold);font-weight:700">Rs. ${Math.round(c.monthly).toLocaleString('en-IN')}</td>
      <td>${c.nextPayout}</td>
      <td>
        <div style="display:flex;align-items:center;gap:8px">
          <div class="prog-wrap"><div class="prog-fill" style="width:${c.collected}%"></div></div>
          <span style="font-size:0.72rem;color:var(--text-secondary)">${c.collected}%</span>
        </div>
      </td>
      <td><span class="badge ${badge}">${c.status}</span></td>
    </tr>`;
  }).join('');
}

function filterCommittees() {
  const q = document.getElementById('committeeSearch').value.toLowerCase();
  renderCommittees(committeeData.filter(c =>
    c.name.toLowerCase().includes(q) ||
    c.organizer.toLowerCase().includes(q)
  ));
}

/* ---------- ACTIVITY LIST ---------- */
function renderActivity() {
  const list = document.getElementById('activityList');
  if (!list) return;
  list.innerHTML = TRANSACTIONS.map(t => {
    const amtClass = t.type === 'credit' ? 'positive' : 'negative';
    const sign = t.type === 'credit' ? '+' : '-';
    return `<li class="activity-item">
      <div class="activity-icon" style="background:rgba(255,215,0,0.1)">${t.icon}</div>
      <div class="activity-info">
        <div class="activity-name">${t.name}</div>
        <div class="activity-detail">${t.committee} · ${t.time}</div>
      </div>
      <div class="activity-amount ${amtClass}">${sign}Rs. ${Math.round(Math.abs(t.amount)).toLocaleString('en-IN')}</div>
    </li>`;
  }).join('');
}

/* ---------- INTERACTIVE ACTIONS ---------- */
function refreshData() {
  showToast('🔄 Data refreshed successfully!');
  initCounters();
}

function addEntry() {
  document.getElementById('addModal').classList.add('open');
  // Set today's date
  const di = document.querySelector('#addModal input[type=date]');
  if (di) di.valueAsDate = new Date();
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function saveEntry() {
  closeModal('addModal');
  showToast('✅ Entry saved successfully!');
}

function sendReminder(name) {
  showToast(`📨 Reminder sent to ${name}`);
}

function exportDefaulters() {
  showToast('📥 Defaulters list exported!');
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

/* ---------- NAV LINKS ---------- */
function initNav() {
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      // Could expand with page routing
    });
  });
}

/* ---------- RESIZE HANDLER ---------- */
function handleResize() {
  const cChart = document.getElementById('collectionChart');
  if (cChart) {
    cChart.width = cChart.parentElement.offsetWidth;
    drawBarChart(WEEK_DATA, WEEK_LABELS);
  }
  initSparklines();
}

/* ---------- INIT ---------- */
function init() {
  initParticles();
  updateClock();
  setInterval(updateClock, 1000);
  initCounters();
  initSparklines();
  drawBarChart(WEEK_DATA, WEEK_LABELS);
  drawDonut();
  renderDefaulters(DEFAULTERS);
  renderCommittees(COMMITTEES);
  renderActivity();
  initNav();

  window.addEventListener('resize', handleResize);

  // Live pulse disabled — no demo data
  // setInterval(() => { ... }, 8000);
}

document.addEventListener('DOMContentLoaded', init);
