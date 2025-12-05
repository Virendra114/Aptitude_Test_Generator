/* admin.js - Enhanced with form reset and better UI */

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const jsonHeaders = { 'Content-Type': 'application/json' };

function show(el) { if (!el) return; el.style.display = ''; el.classList.add('active'); }
function hide(el) { if (!el) return; el.style.display = 'none'; el.classList.remove('active'); }

function escapeHtml(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatDateTime(iso) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleString(); } catch (e) { return iso; }
}

let cache = {
  questions: [],
  users: [],
  results: [],
  assignedTests: [],
  newlyCreatedUser: null
};

/* ====== Section handling ====== */
function showSection(sectionId, btnEl) {
  $$('.content-section').forEach(s => s.classList.remove('active'));
  const el = $(`#${sectionId}`);
  if (el) el.classList.add('active');

  $$('.nav-item').forEach(i => i.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  if (sectionId === 'overview') loadOverview();
  if (sectionId === 'questions') loadQuestions();
  if (sectionId === 'assign') loadAssignUsers();
  if (sectionId === 'results') loadResults();
  if (sectionId === 'users') loadUsers();
  if (sectionId === 'assignedtests') loadAssignedTests();
  if (sectionId === 'createuser') {
    loadCreateUserSection();
    handleCreateUserSectionView();
  }
}

/* ====== Overview ====== */
async function loadOverview() {
  try {
    const res = await fetch('/api/overview', { credentials: 'same-origin' });
    if (!res.ok) throw res;
    const data = await res.json();
    const qCount = (data.questions?.records || []).length;
    const uCount = (data.users?.records || []).length;
    const rCount = (data.results?.records || []).length;

    $('#totalQuestions').innerText = qCount;
    $('#totalUsers').innerText = uCount;
    $('#totalTests').innerText = rCount;

    let avg = 0;
    if (rCount > 0) {
      avg = (data.results.records.reduce((s, r) => s + (parseFloat(r.fields.Percentage || 0)), 0) / rCount);
      avg = Math.round(avg * 100) / 100;
    }
    $('#avgScore').innerText = (avg || 0) + '%';

    cache.questions = data.questions?.records || [];
    cache.users = data.users?.records || [];
    cache.results = data.results?.records || [];

    renderOverviewWidgets();
  } catch (err) {
    console.error('Overview load failed', err);
  }
}

function renderOverviewWidgets() {
  // 1. Recent Results
  const recentResults = [...cache.results]
    .sort((a, b) => new Date(b.fields.SubmittedAt || 0) - new Date(a.fields.SubmittedAt || 0))
    .slice(0, 5);

  if (recentResults.length === 0) {
    $('#overviewRecentResults').innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center; padding: 20px;">No recent activity</td></tr>';
  } else {
    $('#overviewRecentResults').innerHTML = recentResults.map(r => {
      const f = r.fields || {};
      const pct = f.Percentage || 0;
      const isPass = pct >= 50;
      return `
        <tr>
          <td style="font-weight: 500;">${escapeHtml(f.UserEmail || 'Unknown')}</td>
          <td>${escapeHtml(f.TestProfile || '-')}</td>
          <td>${pct.toFixed(1)}%</td>
          <td><span class="badge" style="background: ${isPass ? 'var(--success-bg)' : 'var(--danger-bg)'}; color: ${isPass ? 'var(--success-text)' : 'var(--danger-text)'}">${isPass ? 'PASS' : 'FAIL'}</span></td>
        </tr>
      `;
    }).join('');
  }

  // 2. New Users
  // Assuming users don't have a 'CreatedTime' field exposed easily, we'll just take the last 5 from the list (assuming append order)
  // If Airtable returns them in order, great.
  const newUsers = [...cache.users].slice(-5).reverse();

  if (newUsers.length === 0) {
    $('#overviewRecentUsers').innerHTML = '<div class="muted" style="text-align:center; padding: 20px;">No users found</div>';
  } else {
    $('#overviewRecentUsers').innerHTML = newUsers.map(u => {
      const f = u.fields || {};
      const name = f.Name || 'Unknown';
      const initial = name.charAt(0).toUpperCase();
      return `
        <div class="user-list-item">
          <div class="user-avatar">${initial}</div>
          <div class="user-details">
            <div class="user-name">${escapeHtml(name)}</div>
            <div class="user-role">${escapeHtml(f.Profile || 'User')}</div>
          </div>
        </div>
      `;
    }).join('');
  }
}

/* ====== Questions ====== */
async function loadQuestions() {
  const filter = $('#questionProfileFilter')?.value || 'all';
  $('#questionsTableBody').innerHTML = '<tr><td colspan="5" class="muted" style="text-align: center;">Loading...</td></tr>';

  try {
    const res = await fetch('/api/questions', { credentials: 'same-origin' });
    if (!res.ok) throw res;
    const data = await res.json();
    cache.questions = data.records || [];

    let rows = cache.questions;
    if (filter !== 'all') {
      rows = rows.filter(r => (r.fields.Profile || '').toString() === filter);
    }

    if (!rows.length) {
      $('#questionsTableBody').innerHTML = '<tr><td colspan="5" class="muted" style="text-align: center;">No questions found</td></tr>';
      return;
    }

    const html = rows.map(r => {
      const f = r.fields || {};
      return `
      <tr>
        <td style="max-width: 400px; word-wrap: break-word;">${escapeHtml(f.Question || '')}</td>
        <td>${escapeHtml(f.Profile || '')}</td>
        <td>${escapeHtml(f.Difficulty || '')}</td>
        <td><strong>${escapeHtml(f.CorrectOption || '')}</strong></td>
        <td>
          <button class="action-btn" onclick="openEditQuestion('${r.id}')">Edit</button>
          <button class="action-btn btn-danger" onclick="handleDeleteQuestion('${r.id}')">Delete</button>
        </td>
      </tr>`;
    }).join('');

    $('#questionsTableBody').innerHTML = html;
  } catch (err) {
    console.error('Failed loading questions', err);
    $('#questionsTableBody').innerHTML = '<tr><td colspan="5" class="muted" style="text-align: center;">Failed to load</td></tr>';
  }
}

function openNewQuestionModal() {
  $('#q_question').value = '';
  $('#q_a').value = '';
  $('#q_b').value = '';
  $('#q_c').value = '';
  $('#q_d').value = '';
  $('#q_correct').value = 'A';
  $('#q_profile').value = 'General';
  $('#q_difficulty').value = 'Medium';
  $('#questionModalBackdrop').dataset.editId = '';
  show($('#questionModalBackdrop'));
}

function openEditQuestion(id) {
  const rec = cache.questions.find(r => r.id === id);
  if (!rec) {
    loadQuestions().then(() => {
      const rec2 = cache.questions.find(r => r.id === id);
      if (!rec2) return alert('Question not found');
      openEditQuestion(id);
    });
    return;
  }
  const f = rec.fields || {};
  $('#q_question').value = f.Question || '';
  $('#q_a').value = f.OptionA || '';
  $('#q_b').value = f.OptionB || '';
  $('#q_c').value = f.OptionC || '';
  $('#q_d').value = f.OptionD || '';
  $('#q_correct').value = f.CorrectOption || 'A';
  $('#q_profile').value = f.Profile || 'General';
  $('#q_difficulty').value = f.Difficulty || 'Medium';
  $('#questionModalBackdrop').dataset.editId = id;
  show($('#questionModalBackdrop'));
}

function closeQuestionModal() {
  hide($('#questionModalBackdrop'));
  delete $('#questionModalBackdrop').dataset.editId;
}

async function submitQuestionForm(e) {
  e.preventDefault();
  const payload = {
    question: $('#q_question').value.trim(),
    optionA: $('#q_a').value.trim(),
    optionB: $('#q_b').value.trim(),
    optionC: $('#q_c').value.trim(),
    optionD: $('#q_d').value.trim(),
    correctOption: $('#q_correct').value.trim(),
    profile: $('#q_profile').value,
    difficulty: $('#q_difficulty').value
  };

  const editId = $('#questionModalBackdrop').dataset.editId;

  try {
    if (editId) {
      const putRes = await fetch(`/api/questions/${editId}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: jsonHeaders,
        body: JSON.stringify(payload)
      });
      if (putRes.ok) {
        closeQuestionModal();
        await loadQuestions();
        return;
      }
    }

    const createRes = await fetch('/api/questions', {
      method: 'POST',
      credentials: 'same-origin',
      headers: jsonHeaders,
      body: JSON.stringify(payload)
    });
    if (!createRes.ok) throw createRes;

    if (editId) {
      await fetch(`/api/questions/${editId}`, { method: 'DELETE', credentials: 'same-origin' });
    }

    closeQuestionModal();
    await loadQuestions();
  } catch (err) {
    console.error('Save question failed', err);
    alert('Failed to save question');
  }
}

async function handleDeleteQuestion(id) {
  if (!confirm('Delete this question?')) return;
  try {
    const res = await fetch(`/api/questions/${id}`, { method: 'DELETE', credentials: 'same-origin' });
    if (!res.ok) throw res;
    await loadQuestions();
  } catch (err) {
    console.error('Delete failed', err);
    alert('Delete failed');
  }
}

/* ====== Assign Test ====== */
async function loadAssignUsers() {
  try {
    const res = await fetch('/api/users', { credentials: 'same-origin' });
    if (!res.ok) throw res;
    const data = await res.json();
    cache.users = data.records || [];
    const sel = $('#assignEmail');
    sel.innerHTML = '<option value="">Select a user...</option>';
    cache.users.forEach(u => {
      const email = u.fields.Email || '';
      const name = u.fields.Name || '';
      const role = u.fields.Role || '';
      if (email && role !== 'admin') {
        const opt = document.createElement('option');
        opt.value = email;
        opt.textContent = `${name} (${email})`;
        sel.appendChild(opt);
      }
    });
  } catch (err) {
    console.error('Load users failed', err);
    $('#assignEmail').innerHTML = '<option value="">Failed to load users</option>';
  }
}
// When Test Profile changes → show/hide custom input
$('#assignProfile').addEventListener('change', () => {
  const val = $('#assignProfile').value;
  const group = $('#customAssignProfileGroup');

  if (val === 'Other') {
    group.style.display = 'block';
  } else {
    group.style.display = 'none';
    $('#customAssignProfile').value = '';
  }
});

async function handleAssignSubmit(e) {
  e.preventDefault();

  const assignedTo = $('#assignEmail').value;

  let testProfile = $('#assignProfile').value;
  if (testProfile === 'Other') {
    testProfile = $('#customAssignProfile').value.trim();
  }

  const numQuestions = parseInt($('#numQuestions').value, 10) || 5;
  const timeLimit = parseInt($('#timeLimit').value, 10) || 15;

  if (!assignedTo) { alert('Please select a user'); return; }
  if (!testProfile) { alert('Please enter profile name'); return; }

  const payload = { assignedTo, testProfile, numQuestions, timeLimit };

  try {
    const res = await fetch('/api/assign-test', {
      method: 'POST',
      credentials: 'same-origin',
      headers: jsonHeaders,
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (!res.ok) {
      // Handle validation error
      if (data.error) {
        const msg = $('#assignMsg');
        msg.innerHTML = `<span style="color: #ef4444; font-weight: 600;">❌ ${data.error}</span>`;
        setTimeout(() => { msg.innerHTML = ''; }, 5000);
        return;
      }
      throw new Error(data.error || 'Failed to assign test');
    }

    // Reset
    $('#assignTestForm').reset();
    $('#assignEmail').value = '';
    $('#assignProfile').value = 'Flutter-Developer';
    $('#customAssignProfileGroup').style.display = 'none';
    $('#customAssignProfile').value = '';

    $('#numQuestions').value = '20';
    $('#timeLimit').value = '15';

    const msg = $('#assignMsg');
    msg.innerHTML = `<span class="success-msg">✅ ${data.message || 'Test assigned successfully!'}</span>`;
    setTimeout(() => { msg.innerHTML = ''; }, 3000);

  } catch (err) {
    const msg = $('#assignMsg');
    msg.innerHTML = `<span style="color: #ef4444; font-weight: 600;">❌ ${err.message || 'Failed to assign test'}</span>`;
    setTimeout(() => { msg.innerHTML = ''; }, 5000);
    console.error('Assign failed', err);
  }
}


/* ====== Results ====== */
function dateFilterMatches(isoString, filter) {
  if (!isoString) return false;
  const d = new Date(isoString);
  const now = new Date();
  if (filter === 'all') return true;
  if (filter === 'today') return d.toDateString() === now.toDateString();
  if (filter === 'week') return d >= new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
  if (filter === 'month') return d >= new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
  return true;
}

async function loadResults() {
  const prof = $('#resultsProfileFilter')?.value || 'all';
  const dateFilter = $('#resultsDateFilter')?.value || 'all';
  $('#resultsGrid').innerHTML = '<div class="muted">Loading...</div>';

  try {
    const res = await fetch('/api/results', { credentials: 'same-origin' });
    if (!res.ok) throw res;
    const data = await res.json();
    cache.results = data.records || [];

    let rows = cache.results;
    if (prof !== 'all') rows = rows.filter(r => (r.fields.TestProfile || '') === prof);
    rows = rows.filter(r => dateFilterMatches(r.fields.SubmittedAt, dateFilter));

    rows.sort((a, b) => new Date(b.fields.SubmittedAt || 0) - new Date(a.fields.SubmittedAt || 0));

    if (!rows.length) {
      $('#resultsGrid').innerHTML = '<div class="muted">No results found</div>';
      return;
    }

    const html = rows.map(r => {
      const f = r.fields || {};
      const percentage = f.Percentage || 0;
      return `<div class="result-card" onclick="openResultDetail('${r.id}')">
        <div class="result-card-email">${escapeHtml(f.UserEmail || 'Unknown')}</div>
        <div class="result-card-info">${escapeHtml(f.TestProfile || '')} • ${formatDateTime(f.SubmittedAt)}</div>
        <div class="result-card-stats">
          <div>
            <div class="result-card-percentage">${escapeHtml(String(percentage.toFixed(1)))}%</div>
            <div class="result-card-score">${escapeHtml(String(f.Score || 0))}/${escapeHtml(String(f.TotalQuestions || 0))}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 13px; color: ${percentage >= 50 ? '#10b981' : '#ef4444'}; font-weight: 700;">
              ${percentage >= 50 ? '✅ PASS' : '❌ FAIL'}
            </div>
          </div>
        </div>
      </div>`;
    }).join('');
    $('#resultsGrid').innerHTML = html;
  } catch (err) {
    console.error('Load results failed', err);
    $('#resultsGrid').innerHTML = '<div class="muted">Failed to load results</div>';
  }
}

async function openResultDetail(recordId) {
  try {
    let rec = cache.results.find(r => r.id === recordId);
    if (!rec) {
      const resTry = await fetch('/api/results', { credentials: 'same-origin' });
      if (!resTry.ok) throw resTry;
      const dat = await resTry.json();
      cache.results = dat.records || [];
      rec = cache.results.find(r => r.id === recordId);
    }
    if (!rec) { alert('Result record not found'); return; }

    const f = rec.fields || {};
    let answersRaw = f.AnswersJSON;
    let answers = [];

    try {
      if (typeof answersRaw === 'string') {
        answersRaw = answersRaw.trim();
        answers = JSON.parse(answersRaw);
      } else {
        answers = answersRaw || [];
      }
    } catch (e) {
      try {
        answers = JSON.parse(String(answersRaw || '{}'));
      } catch (e2) {
        answers = answersRaw;
      }
    }

    if (!cache.questions || cache.questions.length === 0) {
      const qres = await fetch('/api/questions', { credentials: 'same-origin' });
      if (qres.ok) {
        const qdata = await qres.json();
        cache.questions = qdata.records || [];
      }
    }

    let html = `<div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 24px; border-radius: 12px; color: white; margin-bottom: 20px;">
      <div style="font-size: 20px; font-weight: 700; margin-bottom: 12px;">${escapeHtml(f.UserEmail || '')}</div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px;">
        <div><div style="font-size: 12px; opacity: 0.9;">Profile</div><div style="font-size: 16px; font-weight: 700;">${escapeHtml(f.TestProfile || '')}</div></div>
        <div><div style="font-size: 12px; opacity: 0.9;">Score</div><div style="font-size: 16px; font-weight: 700;">${escapeHtml(String(f.Score || 0))}/${escapeHtml(String(f.TotalQuestions || 0))}</div></div>
        <div><div style="font-size: 12px; opacity: 0.9;">Percentage</div><div style="font-size: 16px; font-weight: 700;">${escapeHtml(String((f.Percentage || 0).toFixed(1)))}%</div></div>
        <div><div style="font-size: 12px; opacity: 0.9;">Time</div><div style="font-size: 16px; font-weight: 700;">${escapeHtml(f.TimeTaken || 'N/A')}</div></div>
      </div>
    </div>
    <div style="margin-top: 20px;"><strong>Questions & Answers:</strong></div>
    <table style="width:100%;border-collapse:collapse;margin-top:12px;">
      <thead><tr><th style="text-align:left;padding:10px;border-bottom:2px solid #e2e8f0;">Question</th><th style="width:110px;padding:10px;border-bottom:2px solid #e2e8f0;">Your Answer</th><th style="width:110px;padding:10px;border-bottom:2px solid #e2e8f0;">Correct</th><th style="width:90px;padding:10px;border-bottom:2px solid #e2e8f0;">Status</th></tr></thead>
      <tbody>`;

    if (Array.isArray(answers) && answers.length > 0 && answers[0].question !== undefined) {
      for (const item of answers) {
        const qtxt = item.question || '[no text]';
        const userAns = (item.userAnswer || '').toString();
        const correctAns = (item.correctAnswer || '').toString();
        const isCorr = !!item.isCorrect || (userAns && correctAns && userAns.toUpperCase() === correctAns.toUpperCase());
        html += `<tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:10px;max-width:400px;word-wrap:break-word;">${escapeHtml(qtxt)}</td>
          <td style="padding:10px;">${escapeHtml(userAns)}</td>
          <td style="padding:10px;">${escapeHtml(correctAns)}</td>
          <td style="padding:10px;">${isCorr ? '<span style="color:#10b981;font-weight:700;">✅ Correct</span>' : '<span style="color:#ef4444;font-weight:700;">❌ Wrong</span>'}</td>
        </tr>`;
      }
    } else if (typeof answers === 'object' && answers !== null && !Array.isArray(answers)) {
      const qids = Object.keys(answers);
      if (qids.length === 0) {
        html += `<tr><td colspan="4" class="muted" style="padding:10px;text-align:center;">No answers recorded.</td></tr>`;
      } else {
        for (const qid of qids) {
          const userAns = (answers[qid] || '').toString().toUpperCase();
          const qrec = cache.questions.find(x => x.id === qid);
          const qtxt = qrec ? (qrec.fields.Question || '[text not found]') : '[question not found]';
          const correct = qrec ? (qrec.fields.CorrectOption || '') : '';
          const isCorr = userAns && correct && userAns.toUpperCase() === correct.toString().toUpperCase();
          html += `<tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:10px;max-width:400px;word-wrap:break-word;">${escapeHtml(qtxt)}</td>
            <td style="padding:10px;">${escapeHtml(userAns)}</td>
            <td style="padding:10px;">${escapeHtml(correct)}</td>
            <td style="padding:10px;">${isCorr ? '<span style="color:#10b981;font-weight:700;">✅ Correct</span>' : '<span style="color:#ef4444;font-weight:700;">❌ Wrong</span>'}</td>
          </tr>`;
        }
      }
    } else {
      html += `<tr><td colspan="4" style="padding:10px;">${escapeHtml(JSON.stringify(answers))}</td></tr>`;
    }

    html += `</tbody></table>`;

    $('#resultModalBody').innerHTML = html;
    show($('#resultModalBackdrop'));
  } catch (err) {
    console.error('Open result detail failed', err);
    alert('Failed to open result details');
  }
}

function closeResultModal() { hide($('#resultModalBackdrop')); }

/* ====== Users ====== */
async function loadUsers() {
  try {
    const res = await fetch('/api/users', { credentials: 'same-origin' });
    if (!res.ok) throw res;
    const data = await res.json();
    cache.users = data.records || [];
    renderUsers();
  } catch (err) {
    console.error('Load users failed', err);
    $('#usersTableBody').innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center;">Failed to load users</td></tr>';
  }
}

function renderUsers() {
  const q = ($('#userSearchBar')?.value || '').toLowerCase().trim();
  const profFilter = $('#userProfileFilter')?.value || 'all';
  const list = (cache.users || []).filter(u => {
    const name = (u.fields.Name || '').toLowerCase();
    const email = (u.fields.Email || '').toLowerCase();
    const profile = (u.fields.Profile || '');
    if (profFilter !== 'all' && profile !== profFilter) return false;
    if (!q) return true;
    return name.includes(q) || email.includes(q) || profile.toLowerCase().includes(q);
  });

  if (!list.length) {
    $('#usersTableBody').innerHTML = '<tr><td colspan="4" style="text-align:center;" class="muted">No users found</td></tr>';
    return;
  }

  const html = list.map(u => `<tr>
    <td>${escapeHtml(u.fields.Name || '')}</td>
    <td>${escapeHtml(u.fields.Email || '')}</td>
    <td>${escapeHtml(u.fields.Role || '')}</td>
    <td>${escapeHtml(u.fields.Profile || '')}</td>
  </tr>`).join('');
  $('#usersTableBody').innerHTML = html;
}



/* Add these functions to your existing admin.js file */

// Load users for PDF assignment when Create User section loads
async function loadCreateUserSection() {
  await loadUsersForPDFAssignment();
}

// Handle Create User section visibility
function handleCreateUserSectionView() {
  const createUserCard = $('section#createuser').querySelector('.card:first-of-type');
  const uploadPDFCard = $('section#createuser').querySelector('.card:nth-of-type(2)');
  const recentlyCreatedCard = $('section#createuser').querySelector('.card:nth-of-type(3)');

  // Show Create User card
  if (createUserCard) createUserCard.style.display = 'block';

  // Hide Upload PDF card by default (will be shown after user creation)
  if (uploadPDFCard) uploadPDFCard.style.display = 'none';

  // Show recently created card
  if (recentlyCreatedCard) recentlyCreatedCard.style.display = 'block';

  // If a user was just created, hide create user card and show PDF card
  if (cache.newlyCreatedUser) {
    if (createUserCard) createUserCard.style.display = 'none';
    if (uploadPDFCard) uploadPDFCard.style.display = 'block';
    // Scroll to Upload PDF section
    setTimeout(() => {
      uploadPDFCard?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 300);
  }
}

// Hide Upload PDF section initially on page load
function initializeCreateUserSection() {
  const uploadPDFCard = $('section#createuser')?.querySelector('.card:nth-of-type(2)');
  if (uploadPDFCard) {
    uploadPDFCard.style.display = 'none';
  }
}

// Load users for PDF assignment dropdown
async function loadUsersForPDFAssignment() {
  try {
    const res = await fetch('/api/users', { credentials: 'same-origin' });
    if (!res.ok) throw res;
    const data = await res.json();
    cache.users = data.records || [];

    const sel = $('#pdfUserEmail');
    sel.innerHTML = '<option value="">Select a user...</option>';
    cache.users.forEach(u => {
      const email = u.fields.Email || '';
      const name = u.fields.Name || '';
      const role = u.fields.Role || '';
      if (email && role !== 'admin') {
        const opt = document.createElement('option');
        opt.value = email;
        opt.textContent = `${name} (${email})`;
        sel.appendChild(opt);
      }
    });
  } catch (err) {
    console.error('Load users failed', err);
  }
}

// Handle custom profile for new user
$('#newUserProfile')?.addEventListener('change', () => {
  const val = $('#newUserProfile').value;
  const group = $('#newUserCustomProfileGroup');
  if (val === 'Other') {
    group.style.display = 'block';
  } else {
    group.style.display = 'none';
    $('#newUserCustomProfile').value = '';
  }
});

// Handle custom profile for PDF upload
$('#pdfProfile')?.addEventListener('change', () => {
  const val = $('#pdfProfile').value;
  const group = $('#pdfCustomProfileGroup');
  if (val === 'Other') {
    group.style.display = 'block';
  } else {
    group.style.display = 'none';
    $('#pdfCustomProfile').value = '';
  }
});

// Create User Form Submit
async function handleCreateUserSubmit(e) {
  e.preventDefault();

  const name = $('#newUserName').value.trim();
  const email = $('#newUserEmail').value.trim();
  const password = $('#newUserPassword').value;
  let profile = $('#newUserProfile').value;

  if (profile === 'Other') {
    profile = $('#newUserCustomProfile').value.trim();
    if (!profile) {
      alert('Please enter custom profile name');
      return;
    }
  }

  const payload = { name, email, password, profile };

  try {
    const res = await fetch('/api/create-user', {
      method: 'POST',
      credentials: 'same-origin',
      headers: jsonHeaders,
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create user');
    }

    const data = await res.json();

    // Store newly created user in cache
    cache.newlyCreatedUser = { name, email, profile };

    // Reset form
    $('#createUserForm').reset();
    $('#newUserProfile').value = 'Flutter-Developer';
    $('#newUserCustomProfileGroup').style.display = 'none';

    // Show success message
    const msg = $('#createUserMsg');
    msg.innerHTML = '<span class="success-msg">✅ User created successfully!</span>';
    setTimeout(() => { msg.innerHTML = ''; }, 5000);

    // Reload users for PDF assignment dropdown
    await loadUsersForPDFAssignment();
    await loadUsers();

    // Add to recently created table
    addToRecentlyCreated(name, email, profile);

    // Auto-select the newly created user in PDF dropdown
    const pdfUserSelect = $('#pdfUserEmail');
    if (pdfUserSelect) {
      // Find the option with the new user's email
      const options = pdfUserSelect.querySelectorAll('option');
      for (const opt of options) {
        if (opt.value === email) {
          pdfUserSelect.value = email;
          break;
        }
      }
    }

    // Auto-select the newly created user's profile in PDF profile dropdown
    const pdfProfileSelect = $('#pdfProfile');
    if (pdfProfileSelect && profile) {
      const profileOptions = pdfProfileSelect.querySelectorAll('option');
      let profileFound = false;
      for (const opt of profileOptions) {
        if (opt.value === profile) {
          pdfProfileSelect.value = profile;
          profileFound = true;
          break;
        }
      }
      // If profile not in default options, set to "Other" and populate custom field
      if (!profileFound && profile !== 'Other') {
        pdfProfileSelect.value = 'Other';
        $('#pdfCustomProfileGroup').style.display = 'block';
        $('#pdfCustomProfile').value = profile;
      }
    }

    // Show Upload PDF card and scroll to it
    const uploadPDFCard = $('section#createuser').querySelector('.card:nth-of-type(2)');

    if (uploadPDFCard) {
      uploadPDFCard.style.display = 'block';
      // Smooth scroll to Upload PDF section
      setTimeout(() => {
        uploadPDFCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    }

  } catch (err) {
    const msg = $('#createUserMsg');
    msg.innerHTML = `<span style="color: #ef4444; font-weight: 600;">❌ ${err.message}</span>`;
    setTimeout(() => { msg.innerHTML = ''; }, 3000);
    console.error('Create user failed', err);
  }
}

// Upload PDF and Assign Test
async function handleUploadPDFSubmit(e) {
  e.preventDefault();

  const userEmail = $('#pdfUserEmail').value;
  let profile = $('#pdfProfile').value;

  if (profile === 'Other') {
    profile = $('#pdfCustomProfile').value.trim();
    if (!profile) {
      alert('Please enter custom profile name');
      return;
    }
  }

  const numQuestions = $('#pdfNumQuestions').value;
  const timeLimit = $('#pdfTimeLimit').value;
  const pdfFile = $('#pdfFile').files[0];

  if (!userEmail || !profile || !pdfFile) {
    alert('Please fill all fields and select a PDF file');
    return;
  }

  const msg = $('#uploadPDFMsg');
  msg.innerHTML = '<span style="color: #2563eb; font-weight: 600;">⏳ Processing PDF...</span>';

  const formData = new FormData();
  formData.append('pdfFile', pdfFile);
  formData.append('userEmail', userEmail);
  formData.append('profile', profile);
  formData.append('numQuestions', numQuestions);
  formData.append('timeLimit', timeLimit);

  try {
    const res = await fetch('/api/upload-pdf-questions', {
      method: 'POST',
      credentials: 'same-origin',
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to upload PDF');
    }

    const data = await res.json();

    // Reset form
    $('#uploadPDFForm').reset();
    $('#pdfProfile').value = 'Flutter-Developer';
    $('#pdfCustomProfileGroup').style.display = 'none';

    // Clear cache of newly created user
    cache.newlyCreatedUser = null;

    // Show success popup modal
    showSuccessPopup('✅ Test Assigned Successfully!', 'The PDF questions have been uploaded and the test has been assigned to the user.');

    // Reload questions
    await loadQuestions();

    // Redirect to Overview after 3 seconds
    setTimeout(() => {
      showSection('overview');
    }, 3000);

  } catch (err) {
    msg.innerHTML = `<span style="color: #ef4444; font-weight: 600;">❌ ${err.message}</span>`;
    setTimeout(() => { msg.innerHTML = ''; }, 5000);
    console.error('Upload PDF failed', err);
  }
}

// Add to recently created users table
function addToRecentlyCreated(name, email, profile) {
  const tbody = $('#recentlyCreatedUsersTable');

  // Remove "no users" message if exists
  if (tbody.querySelector('.muted')) {
    tbody.innerHTML = '';
  }

  const row = document.createElement('tr');
  row.innerHTML = `
        <td>${escapeHtml(name)}</td>
        <td>${escapeHtml(email)}</td>
        <td><span class="badge">${escapeHtml(profile)}</span></td>
        <td>${new Date().toLocaleString()}</td>
    `;
  tbody.insertBefore(row, tbody.firstChild);
}

// Update the main DOMContentLoaded to include new event listeners
document.addEventListener('DOMContentLoaded', () => {
  // ... existing code ...

  $('#createUserForm')?.addEventListener('submit', handleCreateUserSubmit);
  $('#uploadPDFForm')?.addEventListener('submit', handleUploadPDFSubmit);

  // Also update showSection to load create user data
  const originalShowSection = window.showSection;
  window.showSection = function (sectionId, btnEl) {
    originalShowSection(sectionId, btnEl);
    if (sectionId === 'createuser') {
      loadCreateUserSection();
    }
  };
});







// Show success popup modal
function showSuccessPopup(title, message) {
  const modal = document.createElement('div');
  modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
    `;

  const card = document.createElement('div');
  card.style.cssText = `
        background: white;
        border-radius: 12px;
        padding: 40px;
        max-width: 400px;
        text-align: center;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
        animation: slideInScale 0.3s ease-out;
    `;

  card.innerHTML = `
        <div style="font-size: 48px; margin-bottom: 16px;">✅</div>
        <h2 style="color: #10b981; margin-bottom: 12px; font-size: 22px;">${title}</h2>
        <p style="color: #666; margin-bottom: 24px; line-height: 1.6;">${message}</p>
        <button onclick="this.closest('div').parentElement.remove()" style="
            background: #10b981;
            color: white;
            border: none;
            padding: 10px 24px;
            border-radius: 6px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.2s;
        " onmouseover="this.style.background='#059669'" onmouseout="this.style.background='#10b981'">
            Got it!
        </button>
    `;

  modal.appendChild(card);
  document.body.appendChild(modal);

  // Auto-remove after 3 seconds
  setTimeout(() => {
    if (modal.parentElement) modal.remove();
  }, 3000);
}

/* ====== Event hookups ====== */
document.addEventListener('DOMContentLoaded', () => {
  showSection('overview');

  $('#questionForm')?.addEventListener('submit', submitQuestionForm);
  $('#assignTestForm')?.addEventListener('submit', handleAssignSubmit);
  $('#createUserForm')?.addEventListener('submit', handleCreateUserSubmit);
  $('#uploadPDFForm')?.addEventListener('submit', handleUploadPDFSubmit);

  $('#questionModalBackdrop')?.addEventListener('click', e => {
    if (e.target === $('#questionModalBackdrop')) closeQuestionModal();
  });
  $('#resultModalBackdrop')?.addEventListener('click', e => {
    if (e.target === $('#resultModalBackdrop')) closeResultModal();
  });

  // Initialize Create User section (hide PDF card by default)
  initializeCreateUserSection();
});
/* ====== Assigned Tests ====== */
async function loadAssignedTests() {
  const tableBody = $('#assignedTestsTableBody');
  if (!tableBody) return;

  tableBody.innerHTML = '<tr><td colspan="7" class="muted" style="text-align: center;">Loading...</td></tr>';

  try {
    const res = await fetch('/api/assigned-tests', { credentials: 'same-origin' });
    if (!res.ok) throw res;
    const data = await res.json();
    cache.assignedTests = data.records || [];
    renderAssignedTests();
  } catch (err) {
    console.error('Load assigned tests failed', err);
    tableBody.innerHTML = '<tr><td colspan="7" class="muted" style="text-align: center;">Failed to load assigned tests</td></tr>';
  }
}

function renderAssignedTests() {
  const tableBody = $('#assignedTestsTableBody');
  if (!tableBody) return;

  const q = ($('#assignedTestsSearchBar')?.value || '').toLowerCase().trim();
  const profFilter = $('#assignedTestsProfileFilter')?.value || 'all';

  const list = (cache.assignedTests || []).filter(r => {
    const f = r.fields || {};
    const email = (f.AssignedTo || '').toLowerCase();
    const profile = (f.TestProfile || '');

    if (profFilter !== 'all' && profile !== profFilter) return false;
    if (!q) return true;
    return email.includes(q);
  });

  // Sort by AssignedAt (newest first)
  list.sort((a, b) => new Date(b.fields.AssignedAt || 0) - new Date(a.fields.AssignedAt || 0));

  if (!list.length) {
    tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center;" class="muted">No assigned tests found</td></tr>';
    return;
  }

  const html = list.map(r => {
    const f = r.fields || {};
    return `<tr>
      <td>${escapeHtml(f.AssignedTo || '')}</td>
      <td>${escapeHtml(f.TestProfile || '')}</td>
      <td>${escapeHtml(String(f.NumQuestions || 0))}</td>
      <td>${escapeHtml(String(f.TimeLimit || 0))}s</td>
      <td>${escapeHtml(f.AssignedBy || '')}</td>
      <td>${formatDateTime(f.AssignedAt)}</td>
      <td>
        <button class="action-btn btn-danger" onclick="handleDeleteAssignedTest('${r.id}')">Delete</button>
      </td>
    </tr>`;
  }).join('');

  tableBody.innerHTML = html;
}

async function handleDeleteAssignedTest(id) {
  if (!confirm('Delete this assigned test?')) return;
  try {
    const res = await fetch(`/api/assigned-tests/${id}`, { method: 'DELETE', credentials: 'same-origin' });
    if (!res.ok) throw res;
    await loadAssignedTests();
  } catch (err) {
    console.error('Delete failed', err);
    alert('Failed to delete assigned test');
  }
}
