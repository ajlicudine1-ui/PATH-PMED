// P.A.T.H. Manage Users — uses the existing auth.js session and sidebar.
(() => {
  const $ = id => document.getElementById(id);
  let users = [], teams = [], editingId = null;
  const roleLabels = { admin: 'Admin', section_editor: 'Section Editor', office_head: 'Section Editor', viewer: 'Viewer' };
  const isEditor = role => ['section_editor', 'office_head'].includes(role);
  const form = $('userForm');
  const modal = $('userModal');
  let feedbackTimer;
  let ready = false;
  const canManage = () => ready && pathCanManageUsers();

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
    if (!canManage()) throw new Error('Administrator access required.');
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
    const editor = isEditor($('userRole').value);
    $('officeField').hidden = !editor;
    $('userOffice').required = editor;
    if (!editor) $('userOffice').value = '';
  }
  function openModal(user = null) {
    if (!canManage() || user?.role === 'viewer') return;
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
    $('userRole').value = user?.role === 'admin' ? 'admin' : 'section_editor';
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
    $('officeHeadUsers').textContent = users.filter(u => isEditor(u.role)).length;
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
      // Keep the existing CSS class for the Section Editor badge.
      pill.className = `users-pill ${isEditor(user.role) ? 'office_head' : user.role || ''}`;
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
      if (isEditor(user.role)) {
        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'users-delete';
        deleteButton.textContent = 'Delete';
        deleteButton.title = 'Permanently delete this Section Editor account';
        deleteButton.addEventListener('click', () => deleteOfficeHead(user, deleteButton));
        actionCell.append(deleteButton);
      }
    }
  }
  async function deleteOfficeHead(user, button) {
    if (!canManage() || !isEditor(user.role)) return;
    const name = user.full_name || user.email || 'this Section Editor';
    if (!window.confirm(`Permanently delete ${name}'s account? This cannot be undone. Their office and assignment records will not be deleted.`)) return;
    button.disabled = true;
    button.textContent = 'Deleting...';
    feedback('');
    try {
      await request('/api/manage-users', { method: 'DELETE', body: JSON.stringify({ id: user.id }) });
      users = await request('/api/manage-users');
      render();
      feedback('Section Editor account deleted successfully.');
    } catch (error) {
      button.disabled = false;
      button.textContent = 'Delete';
      feedback(error.message, true);
    }
  }
  async function initialize() {
    $('addUserBtn').disabled = true;
    try {
      // Admin-only check is enforced here and again on the API.
      if (!await pathAuthReady) return;
      if (!pathCanManageUsers()) {
        window.location.replace('/admin.html');
        return;
      }
      ready = true;
      // Support the existing HTML role option until the markup is updated.
      for (const option of $('userRole').options) {
        if (isEditor(option.value)) {
          option.value = 'section_editor';
          option.textContent = 'Section Editor';
        }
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
      $('addUserBtn').disabled = false;
    } catch (error) {
      ready = false;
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
    if (!canManage()) return;
    const button = $('saveUserBtn');
    button.disabled = true; button.textContent = 'Saving...';
    $('userFormError').textContent = '';
    try {
      const role = isEditor($('userRole').value) ? 'section_editor' : $('userRole').value;
      const teamId = Number($('userOffice').value);
      if (!['admin', 'section_editor'].includes(role)) throw new Error('Invalid account role.');
      if (role === 'section_editor' && (!Number.isSafeInteger(teamId) || teamId <= 0 || !teams.some(t => String(t.id) === String(teamId)))) {
        throw new Error('Please select a valid assigned section.');
      }
      const body = {
        full_name: $('userFullName').value.trim(),
        role,
        team_id: role === 'section_editor' ? teamId : null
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
