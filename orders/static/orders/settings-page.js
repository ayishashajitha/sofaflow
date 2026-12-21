(() => {
  const $ = selector => document.querySelector(selector);
  const { api, toast, esc } = window.SofaFlow;
  let users = [], editingUser = null;

  async function loadProfile() {
    const response = await api("/api/account/");
    if (!response.ok) return;
    const account = await response.json();
    $("#profile-username").value = account.username || "";
    $("#profile-first-name").value = account.first_name || "";
    $("#profile-last-name").value = account.last_name || "";
    $("#profile-email").value = account.email || "";
    const userManagement = $("#settings-user-management");
    if (userManagement) userManagement.hidden = account.role !== "Admin";
    if (account.role === "Admin") loadUsers();
  }

  function renderUsers() {
    $("#user-count").textContent = `${users.length} account${users.length === 1 ? "" : "s"}`;
    if (!users.length) {
      $("#users-table").innerHTML = '<div class="empty-state">No user accounts found.</div>';
      return;
    }
    $("#users-table").innerHTML = `<table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>${users.map(user => {
      const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ");
      return `<tr><td><span class="customer-name">${esc(fullName || user.username)}</span><span class="cell-muted">${esc(user.username)}${user.email ? ` · ${esc(user.email)}` : ""}</span></td><td><span class="user-role-badge ${user.role === "Admin" ? "user-role-admin" : ""}">${esc(user.role)}</span></td><td><span class="user-status ${user.is_active ? "user-status-active" : "user-status-inactive"}">${user.is_active ? "Active" : "Inactive"}</span></td><td><div class="table-actions"><button class="row-edit" type="button" data-edit-user="${user.id}">Edit</button><button class="user-toggle" type="button" data-toggle-user="${user.id}" data-active="${user.is_active}">${user.is_active ? "Deactivate" : "Activate"}</button></div></td></tr>`;
    }).join("")}</tbody></table>`;
  }

  async function loadUsers() {
    const response = await api("/api/users/");
    if (!response.ok) {
      $("#users-table").innerHTML = '<div class="empty-state">Only Admin accounts can manage users.</div>';
      return;
    }
    users = await response.json();
    renderUsers();
  }

  $("#profile-form").addEventListener("submit", async event => {
    event.preventDefault();
    const message = $("#profile-message");
    const response = await api("/api/account/profile/", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ first_name: $("#profile-first-name").value.trim(), last_name: $("#profile-last-name").value.trim(), email: $("#profile-email").value.trim() })
    });
    if (!response.ok) { message.textContent = "Could not save these profile details."; return; }
    const account = await response.json();
    $("#sidebar-username").textContent = account.username;
    $("#top-username").textContent = account.username;
    message.textContent = "Profile details saved.";
    toast("Profile updated.");
  });

  $("#password-form").addEventListener("submit", async event => {
    event.preventDefault();
    const message = $("#password-message");
    const password = $("#new-password").value;
    if (password !== $("#confirm-password").value) { message.textContent = "The new passwords do not match."; return; }
    const response = await api("/api/account/password/", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current_password: $("#current-password").value, new_password: password })
    });
    if (!response.ok) {
      const detail = await response.json();
      message.textContent = Object.values(detail).flat().join(" ") || "Could not change the password.";
      return;
    }
    message.textContent = "Password updated. Signing out…";
    setTimeout(() => window.SofaFlow.signOut(), 700);
  });

  $("#logout-current").addEventListener("click", () => window.SofaFlow.signOut());

  $("#staff-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = $("#staff-message");
    const response = await api("/api/users/", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ first_name: $("#staff-first-name").value.trim(), last_name: $("#staff-last-name").value.trim(), username: $("#staff-username").value.trim(), email: $("#staff-email").value.trim(), role: $("#staff-role").value, password: $("#staff-password").value })
    });
    if (!response.ok) {
      const detail = await response.json();
      message.textContent = Object.values(detail).flat().join(" ") || "Could not create this account.";
      return;
    }
    form.reset();
    message.textContent = "Account created and active.";
    toast("Store account created.");
    loadUsers();
  });

  $("#users-table").addEventListener("click", async event => {
    const edit = event.target.closest("[data-edit-user]");
    if (edit) {
      editingUser = users.find(user => Number(user.id) === Number(edit.dataset.editUser));
      if (!editingUser) return;
      $("#record-modal-title").textContent = `Edit ${editingUser.username}`;
      $("#record-modal-description").textContent = "Update the user details, role and account status.";
      $("#record-modal-message").textContent = "";
      $("#record-modal-fields").innerHTML = `<label class="edit-label" for="edit-user-first">First name</label><input id="edit-user-first" value="${esc(editingUser.first_name)}"><label class="edit-label" for="edit-user-last">Last name</label><input id="edit-user-last" value="${esc(editingUser.last_name)}"><label class="edit-label" for="edit-user-email">Email</label><input id="edit-user-email" type="email" value="${esc(editingUser.email)}"><label class="edit-label" for="edit-user-role">Role</label><select id="edit-user-role"><option ${editingUser.role === "Staff" ? "selected" : ""}>Staff</option><option ${editingUser.role === "Admin" ? "selected" : ""}>Admin</option></select><label class="edit-label" for="edit-user-active">Account status</label><select id="edit-user-active"><option value="true" ${editingUser.is_active ? "selected" : ""}>Active</option><option value="false" ${!editingUser.is_active ? "selected" : ""}>Inactive</option></select>`;
      $("#record-modal").classList.add("open");
      $("#record-modal").setAttribute("aria-hidden", "false");
      return;
    }
    const toggle = event.target.closest("[data-toggle-user]");
    if (!toggle) return;
    const user = users.find(item => Number(item.id) === Number(toggle.dataset.toggleUser));
    if (!user) return;
    const response = await api(`/api/users/${user.id}/`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_active: !user.is_active, role: user.role }) });
    if (!response.ok) { const detail = await response.json(); toast(Object.values(detail).flat().join(" ") || "Could not update this account."); return; }
    toast(user.is_active ? "Account deactivated." : "Account activated.");
    loadUsers();
  });

  $("#record-modal-form").addEventListener("submit", async event => {
    if (!editingUser) return;
    event.preventDefault();
    const button = $("#record-modal-submit");
    button.disabled = true;
    const response = await api(`/api/users/${editingUser.id}/`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ first_name: $("#edit-user-first").value.trim(), last_name: $("#edit-user-last").value.trim(), email: $("#edit-user-email").value.trim(), role: $("#edit-user-role").value, is_active: $("#edit-user-active").value === "true" })
    });
    button.disabled = false;
    if (!response.ok) { const detail = await response.json(); $("#record-modal-message").textContent = Object.values(detail).flat().join(" ") || "Could not update this account."; return; }
    editingUser = null;
    $("#record-modal-close").click();
    toast("User account updated.");
    loadUsers();
  });

  loadProfile();
})();
