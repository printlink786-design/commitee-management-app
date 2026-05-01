/* grid.js — CommitteeOS Data Grid */

// ── CONSTANTS ──────────────────────────────────────────────
const TOTAL_DAYS = 30;
const CYCLE_START = new Date('2026-05-01');
const TODAY = new Date('2026-05-01');
const CYCLE_DAY = Math.max(1, Math.min(TOTAL_DAYS, Math.ceil((TODAY - CYCLE_START) / 86400000) + 1));

const AVATAR_COLORS = [
  '#FFD700','#00d4a1','#6fa3ff','#ff7eb6','#f0a500',
  '#a78bfa','#34d399','#fb923c','#38bdf8','#f87171'
];

// ── DATA ───────────────────────────────────────────────────
const MEMBERS_RAW = [];


// Generate 30-day payment history per member
function genHistory(memberId) {
  const states = ['paid','paid','paid','missed','partial','future'];
  const hist = [];
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    if (d > CYCLE_DAY) { hist.push('future'); continue; }
    const r = (memberId * 7 + d * 13) % 10;
    hist.push(r < 7 ? 'paid' : r < 8 ? 'partial' : 'missed');
  }
  return hist;
}

let members = MEMBERS_RAW.map((m, i) => ({
  ...m,
  avatarColor: AVATAR_COLORS[i % AVATAR_COLORS.length],
  initials: m.name.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase(),
  history: genHistory(m.id),
}));

// Derive status from history
function getMemberStatus(hist) {
  const past = hist.slice(0, CYCLE_DAY);
  const misses = past.filter(h => h === 'missed').length;
  const partials = past.filter(h => h === 'partial').length;
  const todayStatus = hist[CYCLE_DAY - 1];
  if (misses >= 3) return 'defaulter';
  if (todayStatus === 'paid') return 'paid';
  if (partials > 0 || todayStatus === 'partial') return 'partial';
  return 'pending';
}

// ── STATE ──────────────────────────────────────────────────
let activeFilter = 'all';
let searchQuery = '';
let committeeFilter = '';
let selectedMemberId = null;
let payMemberId = null;
let payOption = 'full';

// ── CYCLE SETUP ─────────────────────────────────────────────
function initCycle() {
  const pct = Math.round((CYCLE_DAY / TOTAL_DAYS) * 100);
  document.getElementById('cyclePct').textContent = pct + '%';
  document.getElementById('cycleFill').style.width = pct + '%';
  document.getElementById('cycleThumb').style.left = pct + '%';
  document.getElementById('cycleDayLabel').textContent = `Day ${CYCLE_DAY} of ${TOTAL_DAYS}`;
  document.getElementById('cycleStart').textContent = 'May 1';
  document.getElementById('cycleEnd').textContent = 'May 30';
  document.getElementById('cycleToday').textContent = `▲ Day ${CYCLE_DAY}`;

  // Desktop calendar header day numbers
  const hdr = document.getElementById('calDaysHeader');
  if (hdr) {
    hdr.innerHTML = Array.from({length: TOTAL_DAYS}, (_, i) => {
      const d = i + 1;
      const cls = d === CYCLE_DAY ? 'cal-day-hdr today-hdr' : 'cal-day-hdr';
      return `<div class="${cls}">${d}</div>`;
    }).join('');
  }
}

// ── SUMMARY ─────────────────────────────────────────────────
function updateSummary(list) {
  const total = list.length;
  const paid = list.filter(m => getMemberStatus(m.history) === 'paid').length;
  const def  = list.filter(m => getMemberStatus(m.history) === 'defaulter').length;
  const amount = list.reduce((sum, m) => {
    const paidDays = m.history.slice(0, CYCLE_DAY).filter(h => h === 'paid').length;
    return sum + paidDays * Math.round(m.amount / TOTAL_DAYS);
  }, 0);
  document.getElementById('sumTotal').textContent = total;
  document.getElementById('sumPaid').textContent = paid;
  document.getElementById('sumDefaulters').textContent = def;
  document.getElementById('sumAmount').textContent = 'Rs. ' + Math.round(amount).toLocaleString('en-IN');
}

// ── BADGE HELPERS ───────────────────────────────────────────
function statusBadge(status) {
  const map = {
    paid:      ['badge-paid','Paid'],
    pending:   ['badge-pending','Pending'],
    defaulter: ['badge-defaulter','Defaulter'],
    partial:   ['badge-partial','Partial'],
  };
  const [cls, lbl] = map[status] || ['badge-pending','Pending'];
  return `<span class="profile-badge ${cls}">${lbl}</span>`;
}

// ── RENDER CALENDAR DOTS ─────────────────────────────────────
function renderDots(hist) {
  return hist.map((state, i) => {
    const d = i + 1;
    const todayCls = d === CYCLE_DAY ? ' day-today' : '';
    const iconMap = { paid:'✓', missed:'✗', partial:'◑', future:d };
    return `<div class="cal-day day-${state}${todayCls}" 
              title="Day ${d}: ${state}" 
              onclick="toggleDay(event,${d})">${iconMap[state]}</div>`;
  }).join('');
}

// ── RENDER MEMBER ROWS ───────────────────────────────────────
function renderGrid(list) {
  const container = document.getElementById('memberRows');
  const empty = document.getElementById('emptyState');
  if (!list.length) {
    container.innerHTML = '';
    empty.style.display = 'block';
    updateSummary([]);
    return;
  }
  empty.style.display = 'none';
  updateSummary(list);

  const paidDays = m => m.history.slice(0, CYCLE_DAY).filter(h => h === 'paid').length;
  const progPct  = m => Math.round((paidDays(m) / CYCLE_DAY) * 100);

  container.innerHTML = list.map(m => {
    const status = getMemberStatus(m.history);
    const pd = paidDays(m);
    const pp = progPct(m);
    const isPaidToday = m.history[CYCLE_DAY - 1] === 'paid';
    return `
    <div class="member-row-card" id="card-${m.id}">
      <!-- Top / Member info -->
      <div class="card-top" onclick="openProfile(${m.id})">
        <div class="card-avatar" style="background:${m.avatarColor}">${m.initials}</div>
        <div class="card-info">
          <div class="card-name">${m.name}</div>
          <div class="card-meta">${m.committee} · ${m.phone}</div>
        </div>
        ${statusBadge(status)}
      </div>

      <!-- Calendar attendance row -->
      <div>
        <div class="cal-label">30-Day Attendance</div>
        <div class="cal-dots" id="dots-${m.id}">${renderDots(m.history)}</div>
        <div class="member-prog-wrap">
          <div class="member-prog-fill" style="width:${pp}%"></div>
        </div>
      </div>

      <!-- Bottom actions -->
      <div class="card-bottom">
        <div class="card-amount">Monthly <strong>Rs. ${Math.round(m.amount).toLocaleString('en-IN')}</strong> · Paid ${pd}/${CYCLE_DAY}d</div>
        <div class="card-actions-row">
          <button class="view-btn" onclick="openProfile(${m.id})">Profile</button>
          <button class="quick-pay-btn" onclick="openPayModal(${m.id})" ${isPaidToday ? 'disabled title="Already paid today"' : ''}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
            ${isPaidToday ? 'Paid ✓' : 'Quick Pay'}
          </button>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ── SIDEBAR ──────────────────────────────────────────────────
function renderSidebar(list) {
  const container = document.getElementById('sidebarMembers');
  container.innerHTML = list.map(m => {
    const status = getMemberStatus(m.history);
    return `
    <div class="member-card ${selectedMemberId === m.id ? 'selected' : ''}" onclick="openProfile(${m.id})" id="scard-${m.id}">
      <div class="profile-avatar" style="background:${m.avatarColor}">${m.initials}</div>
      <div class="profile-info">
        <div class="profile-name">${m.name}</div>
        <div class="profile-meta">${m.committee}</div>
      </div>
      ${statusBadge(status)}
    </div>`;
  }).join('');
}

function filterSidebar() {
  const q = document.getElementById('sidebarSearch').value.toLowerCase();
  const filtered = members.filter(m => m.name.toLowerCase().includes(q) || m.committee.toLowerCase().includes(q));
  renderSidebar(filtered);
}

// ── PROFILE DETAIL ───────────────────────────────────────────
function openProfile(id) {
  selectedMemberId = id;
  const m = members.find(x => x.id === id);
  if (!m) return;

  // Open sidebar on mobile
  openSidebar();
  document.getElementById('sidebarMembers').style.display = 'none';
  document.getElementById('sidebarSearch').parentElement.style.display = 'none';

  const detail = document.getElementById('profileDetail');
  detail.style.display = 'block';

  document.getElementById('detailAvatar').style.cssText = `background:${m.avatarColor};width:72px;height:72px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.4rem;color:var(--royal-dark);margin:0 auto 10px`;
  document.getElementById('detailAvatar').textContent = m.initials;
  document.getElementById('detailName').textContent = m.name;
  document.getElementById('detailRole').textContent = m.committee + ' · ' + m.phone;

  const paidDays = m.history.slice(0, CYCLE_DAY).filter(h => h === 'paid').length;
  const missedDays = m.history.slice(0, CYCLE_DAY).filter(h => h === 'missed').length;
  const totalPaid = paidDays * Math.round(m.amount / TOTAL_DAYS);

  document.getElementById('detailStats').innerHTML = `
    <div class="stat-box"><strong>${paidDays}</strong><span>Paid Days</span></div>
    <div class="stat-box"><strong>${missedDays}</strong><span>Missed</span></div>
    <div class="stat-box"><strong>Rs. ${Math.round(totalPaid).toLocaleString('en-IN')}</strong><span>Collected</span></div>
    <div class="stat-box"><strong>${Math.round(paidDays/CYCLE_DAY*100)}%</strong><span>Rate</span></div>
  `;

  document.getElementById('detailHistory').innerHTML = m.history.map((state, i) => {
    const cls = state === 'paid' ? 'hist-paid' : state === 'missed' ? 'hist-miss' : 'hist-future';
    return `<div class="hist-day ${cls}" title="Day ${i+1}: ${state}">${i+1}</div>`;
  }).join('');

  renderSidebar(members);
  document.querySelectorAll('.member-card').forEach(c => c.classList.remove('selected'));
  const sc = document.getElementById('scard-' + id);
  if (sc) sc.classList.add('selected');
}

function closeProfile() {
  document.getElementById('profileDetail').style.display = 'none';
  document.getElementById('sidebarMembers').style.display = 'block';
  document.getElementById('sidebarSearch').parentElement.style.display = 'flex';
  selectedMemberId = null;
}

function quickMarkFromProfile() {
  if (selectedMemberId) openPayModal(selectedMemberId);
}

// ── SIDEBAR OPEN/CLOSE ───────────────────────────────────────
function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebarOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
  document.body.style.overflow = '';
  closeProfile();
}

// ── PAY MODAL ────────────────────────────────────────────────
function openPayModal(id) {
  payMemberId = id;
  payOption = 'full';
  const m = members.find(x => x.id === id);
  if (!m) return;
  document.getElementById('payAvatar').style.cssText = `background:${m.avatarColor};width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1rem;color:var(--royal-dark)`;
  document.getElementById('payAvatar').textContent = m.initials;
  document.getElementById('payName').textContent = m.name;
  document.getElementById('payCommittee').textContent = m.committee;
  document.getElementById('payAmountVal').textContent = 'Rs. ' + Math.round(m.amount).toLocaleString('en-IN');
  document.getElementById('partialInput').style.display = 'none';
  document.querySelectorAll('.pay-opt').forEach(b => b.classList.remove('active'));
  document.getElementById('optFull').classList.add('active');
  document.getElementById('payNote').value = '';
  document.getElementById('partialAmount').value = '';
  openModal('payModal');
}

function selectPayOpt(btn, opt) {
  payOption = opt;
  document.querySelectorAll('.pay-opt').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('partialInput').style.display = opt === 'partial' ? 'block' : 'none';
}

function confirmPayment() {
  const m = members.find(x => x.id === payMemberId);
  if (!m) return;
  const todayIdx = CYCLE_DAY - 1;
  const newState = payOption === 'waive' ? 'paid' : payOption === 'partial' ? 'partial' : 'paid';
  m.history[todayIdx] = newState;
  closeModal('payModal');
  showToast(`✅ ${m.name} marked as ${newState === 'paid' ? 'Paid' : 'Partial'} for Day ${CYCLE_DAY}`);
  const filtered = getFiltered();
  renderGrid(filtered);
  renderSidebar(members);
  if (selectedMemberId === payMemberId) openProfile(payMemberId);
}

// ── TOGGLE DAY (click on calendar dot) ───────────────────────
function toggleDay(e, day) {
  e.stopPropagation();
  // find which card this is in
  const card = e.target.closest('.member-row-card');
  if (!card) return;
  const id = parseInt(card.id.replace('card-', ''));
  const m = members.find(x => x.id === id);
  if (!m || day > CYCLE_DAY) return;
  const idx = day - 1;
  const cycle = ['paid', 'partial', 'missed'];
  const cur = m.history[idx];
  const next = cycle[(cycle.indexOf(cur) + 1) % 3];
  m.history[idx] = next;
  document.getElementById('dots-' + id).innerHTML = renderDots(m.history);
  showToast(`Day ${day} → ${next}`);
  updateSummary(getFiltered());
}

// ── FILTER & SEARCH ──────────────────────────────────────────
function getFiltered() {
  return members.filter(m => {
    const status = getMemberStatus(m.history);
    const matchFilter = activeFilter === 'all' || status === activeFilter;
    const q = searchQuery.toLowerCase();
    const matchSearch = !q || m.name.toLowerCase().includes(q) ||
      m.committee.toLowerCase().includes(q) || m.phone.includes(q);
    const matchCommittee = !committeeFilter || m.committee === committeeFilter;
    return matchFilter && matchSearch && matchCommittee;
  });
}

function filterGrid() {
  searchQuery = document.getElementById('mainSearch').value;
  committeeFilter = document.getElementById('committeeFilter').value;
  const clear = document.getElementById('searchClear');
  if (clear) clear.style.display = searchQuery ? 'block' : 'none';
  renderGrid(getFiltered());
}

function setFilter(f, btn) {
  activeFilter = f;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  renderGrid(getFiltered());
}

function clearSearch() {
  document.getElementById('mainSearch').value = '';
  searchQuery = '';
  document.getElementById('searchClear').style.display = 'none';
  renderGrid(getFiltered());
}

// ── ADD MEMBER ───────────────────────────────────────────────
function openAddModal() { openModal('addModal'); }

function addMember() {
  const name = document.getElementById('newName').value.trim();
  const committee = document.getElementById('newCommittee').value;
  const phone = document.getElementById('newPhone').value.trim();
  const amount = parseInt(document.getElementById('newAmount').value) || 5000;
  if (!name) { showToast('⚠ Please enter a name'); return; }
  const newId = members.length > 0 ? Math.max(...members.map(m => m.id)) + 1 : 1;
  const initials = name.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase();
  const history = genHistory(newId);
  members.push({
    id: newId, name, committee, phone: phone || 'N/A', amount,
    joinDate: new Date().toISOString().slice(0,10),
    avatarColor: AVATAR_COLORS[newId % AVATAR_COLORS.length],
    initials, history,
  });
  closeModal('addModal');
  showToast(`✅ ${name} added successfully!`);
  document.getElementById('newName').value = '';
  document.getElementById('newPhone').value = '';
  document.getElementById('newAmount').value = '';
  renderGrid(getFiltered());
  renderSidebar(members);
}

// ── FILTER TOGGLE ────────────────────────────────────────────
function toggleFilter() {
  const bar = document.getElementById('filterBar');
  bar.classList.toggle('open');
  document.getElementById('filterToggleBtn').style.color = bar.classList.contains('open') ? 'var(--gold)' : '';
}

// ── EXPORT ───────────────────────────────────────────────────
function exportData() {
  const rows = [['Name','Committee','Phone','Amount','Status','Paid Days','Missed Days']];
  members.forEach(m => {
    const status = getMemberStatus(m.history);
    const paid = m.history.slice(0, CYCLE_DAY).filter(h => h === 'paid').length;
    const missed = m.history.slice(0, CYCLE_DAY).filter(h => h === 'missed').length;
    rows.push([m.name, m.committee, m.phone, m.amount, status, paid, missed]);
  });
  const csv = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url;
  a.download = 'committee_data.csv'; a.click();
  URL.revokeObjectURL(url);
  showToast('📥 CSV exported!');
}

// ── MODALS ───────────────────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ── TOAST ─────────────────────────────────────────────────────
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

// ── INIT ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initCycle();
  renderGrid(members);
  renderSidebar(members);

  // On desktop sidebar is always open
  if (window.innerWidth >= 900) {
    document.getElementById('sidebar').classList.add('open');
  }

  // Close modal on Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      ['addModal','payModal'].forEach(id => closeModal(id));
      if (window.innerWidth < 900) closeSidebar();
    }
  });

  // Live pulse disabled — no demo data
  // setInterval(() => { ... }, 12000);
});
