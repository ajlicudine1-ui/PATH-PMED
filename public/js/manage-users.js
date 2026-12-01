// P.A.T.H. Manage Users — uses the existing auth.js session and sidebar.
(() => {
  const $ = id => document.getElementById(id);
  let users = [], teams = [], editingId = null;
  const roleLabels = { admin: 'Admin', office_head: 'Office Head', viewer: 'Viewer' };
  const form = $('userForm');
  const modal = $('userModal');
  let feedbackTimer;

const feedback = (message, error = false) => {
    const element = $('usersFeedback');

    clearTimeout(feedbackTimer);

    element.textContent = message;
    element.classList.toggle('error', error);

    if (message) {
        feedbackTimer = setTimeout(() => {
            element.textContent = '';
            element.classList.remove('error');
        }, 3000);
    }
};
  async function request(url, options = {}) {
    const token = await getAdminAccessToken();
    const response = await fetch(url, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
      cache: 'no-store'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
  }
  function setOfficeVisibility() {
    const isHead = $('userRole').value === 'office_head';
    $('officeField').hidden = !isHead;
    $('userOffice').required = isHead;
    if (!isHead) $('userOffice').value = '';
  }
  function openModal(user = null) {
    editingId = user?.id || null;
    form.reset();
    $('userFormError').textContent = '';
    $('userModalTitle').textContent = user ? 'Edit User' : 'Add User';
    $('userModalHint').textContent = user ? 'Update this account’s role and assigned office.' : 'Create a new account for P.A.T.H.';
    $('userFullName').value = user?.full_name || '';
    $('userEmail').value = user?.email || '';
    $('userEmail').readOnly = !!user;
    $('passwordField').hidden = !!user;
    $('userPassword').required = !user;
    // Viewer is a legacy read-only role and cannot be assigned here.
    $('userRole').value = user?.role === 'admin' ? 'admin' : 'office_head';
    setOfficeVisibility();
    $('userOffice').value = user?.team_id == null ? '' : String(user.team_id);
    modal.hidden = false;
    $('userFullName').focus();
  }
  function closeModal() { modal.hidden = true; editingId = null; }
  function render() {
    const query = $('userSearch').value.trim().toLowerCase();
    const visible = users.filter(u => `${u.full_name || ''} ${u.email || ''} ${roleLabels[u.role] || ''}`.toLowerCase().includes(query));
    $('totalUsers').textContent = users.length;
    $('adminUsers').textContent = users.filter(u => u.role === 'admin').length;
    $('officeHeadUsers').textContent = users.filter(u => u.role === 'office_head').length;
    const tbody = $('usersTableBody');
    tbody.replaceChildren();
    if (!visible.length) {
      const row = tbody.insertRow(), cell = row.insertCell();
      cell.colSpan = 5; cell.className = 'users-empty'; cell.textContent = users.length ? 'No matching users found.' : 'No user accounts found.';
      return;
    }
    for (const user of visible) {
      const row = tbody.insertRow();
      const office = teams.find(t => String(t.id) === String(user.team_id));
      row.insertCell().textContent = user.full_name || '—';
      row.insertCell().textContent = user.email || '—';
      const roleCell = row.insertCell(), pill = document.createElement('span');
      pill.className = `users-pill ${user.role || ''}`;
      pill.textContent = roleLabels[user.role] || user.role || 'Unknown';
      roleCell.append(pill);
      row.insertCell().textContent = office ? `${office.code} — ${office.name}` : '—';
      const actionCell = row.insertCell(), button = document.createElement('button');
      button.type = 'button'; button.className = 'users-edit'; button.textContent = 'Edit';
      if (user.role === 'viewer') {
        button.disabled = true;
        button.title = 'Viewer accounts cannot be edited from this module.';
      } else {
        button.addEventListener('click', () => openModal(user));
      }
      actionCell.append(button);
      if (user.role === 'office_head') {
        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'users-delete';
        deleteButton.textContent = 'Delete';
        deleteButton.title = 'Permanently delete this Office Head account';
        deleteButton.addEventListener('click', () => deleteOfficeHead(user, deleteButton));
        actionCell.append(deleteButton);
      }
    }
  }
  async function deleteOfficeHead(user, button) {
    const name = user.full_name || user.email || 'this Office Head';
    if (!window.confirm(`Permanently delete ${name}'s account? This cannot be undone. Their office and assignment records will not be deleted.`)) return;
    button.disabled = true;
    button.textContent = 'Deleting...';
    feedback('');
    try {
      await request('/api/manage-users', { method: 'DELETE', body: JSON.stringify({ id: user.id }) });
      users = await request('/api/manage-users');
      render();
      feedback('Office Head account deleted successfully.');
    } catch (error) {
      button.disabled = false;
      button.textContent = 'Delete';
      feedback(error.message, true);
    }
  }
  async function initialize() {
    try {
      // Admin-only check is enforced here and again on the API.
      const me = await request('/api/me');
      if (String(me.role).toLowerCase() !== 'admin') {
        document.querySelector('.users-page').replaceChildren();
        feedback('');
        window.location.replace('/admin.html');
        return;
      }
      const [accounts, offices] = await Promise.all([request('/api/manage-users'), request('/api/teams')]);
      users = Array.isArray(accounts) ? accounts : [];
      teams = Array.isArray(offices) ? offices : [];
      const select = $('userOffice');
      for (const team of teams) {
        const option = document.createElement('option');
        option.value = String(team.id);
        option.textContent = `${team.code} — ${team.name}`;
        select.append(option);
      }
      render();
    } catch (error) {
      $('usersTableBody').innerHTML = '<tr><td colspan="5" class="users-empty">Unable to load users.</td></tr>';
      feedback(error.message, true);
    }
  }
  $('addUserBtn').addEventListener('click', () => openModal());
  $('userSearch').addEventListener('input', render);
  $('userRole').addEventListener('change', setOfficeVisibility);
  $('closeUserModal').addEventListener('click', closeModal);
  $('cancelUserModal').addEventListener('click', closeModal);
  modal.addEventListener('click', event => { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !modal.hidden) closeModal(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('saveUserBtn');
    button.disabled = true; button.textContent = 'Saving...';
    $('userFormError').textContent = '';
    try {
      const body = {
        full_name: $('userFullName').value.trim(),
        role: $('userRole').value,
        team_id: $('userRole').value === 'office_head' ? Number($('userOffice').value) : null
      };
      if (!editingId) { body.email = $('userEmail').value.trim(); body.password = $('userPassword').value; }
      await request('/api/manage-users', { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(editingId ? { id: editingId, ...body } : body) });
      const wasEditing = !!editingId;
      closeModal();
      users = await request('/api/manage-users');
      render();
      feedback(wasEditing ? 'User updated successfully.' : 'User created successfully.');
    } catch (error) { $('userFormError').textContent = error.message; }
    finally { button.disabled = false; button.textContent = 'Save User'; }
  });
  initialize();
})();
