import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { FaPlus, FaTimes, FaEdit, FaTrash, FaPowerOff, FaUsers, FaUserShield, FaCrown } from 'react-icons/fa';
import { userAPI } from '../../features/users/userAPI';
import { getCurrentUser } from '../../utils/authHelper';
import { can, isOwner } from '../../utils/permissions';
import CardTable from '../common/CardTable';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

// 'price' = set the price of stock a branch user added without price (only on purchase pages)
// 'close' / 'approve' = Day Book: branch closes the day / manager approves it
const ACTIONS = ['view', 'create', 'update', 'delete', 'price', 'sell', 'close', 'approve', 'transfer'];
const ACTION_LABELS = {
  view: 'View', create: 'Add', update: 'Edit', delete: 'Delete', price: 'Set price', sell: 'Sell', close: 'Close day', approve: 'Approve', transfer: 'Transfer',
};

const emptyUser = { name: '', email: '', password: '', role_id: '', branch_id: '', status: true };
const emptyRole = { name: '', description: '', permission_ids: [] };

const Modal = ({ title, onClose, children, wide }) =>
  createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className={`relative my-auto w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <h3 className="text-xl font-bold">{title}</h3>
            <button onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <FaTimes />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );

const ModalButtons = ({ onCancel, saving, label }) => (
  <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
    <button type="button" onClick={onCancel}
      className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
      Cancel
    </button>
    <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
      {saving ? 'Saving...' : label}
    </button>
  </div>
);

/**
 * Staff logins and roles (what each role may do).
 * Data comes from /api/users and /api/roles.
 */
const Users = () => {
  const me = getCurrentUser();
  const { shops } = useSelector((state) => state.shops);

  const showUsers = can('users.view');
  const showRoles = can('roles.view');
  const [tab, setTab] = useState(showUsers ? 'users' : 'roles');

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [pages, setPages] = useState([]); // permissions grouped by page
  const [loading, setLoading] = useState(true);

  const [userModal, setUserModal] = useState(null); // null = closed, {} = new, user = edit
  const [userForm, setUserForm] = useState(emptyUser);
  const [roleModal, setRoleModal] = useState(null);
  const [roleForm, setRoleForm] = useState(emptyRole);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [u, r, p] = await Promise.all([
        showUsers ? userAPI.getAll() : Promise.resolve({ data: [] }),
        // Role list may be closed to someone who can only view users: then just show no roles
        userAPI.getRoles().catch(() => ({ data: [] })),
        showRoles ? userAPI.getPermissions() : Promise.resolve({ data: [] }),
      ]);
      setUsers(u.data);
      setRoles(r.data);
      setPages(p.data);
    } catch {
      // shown by interceptor
    } finally {
      setLoading(false);
    }
  }, [showUsers, showRoles]);

  useEffect(() => {
    load();
  }, [load]);

  // ---------- Users ----------
  // An owner login can only be changed by the owner; nobody changes their own role/branch/status
  const canEditUser = (u) => can('users.update') && (!u.is_super_admin || isOwner());
  const canDeleteUser = (u) => can('users.delete') && u.id !== me.id && (!u.is_super_admin || isOwner());

  const openUser = (user) => {
    setUserModal(user || {});
    setUserForm(user
      ? {
          name: user.name,
          email: user.email,
          password: '',
          role_id: user.role_id || '',
          branch_id: user.branch_id || '',
          status: Boolean(user.status),
        }
      : { ...emptyUser, role_id: roles.find((r) => !r.is_system)?.id || '' });
  };

  const saveUser = async (e) => {
    e.preventDefault();
    const isSelf = userModal.id === me.id;
    const data = {
      name: userForm.name.trim(),
      email: userForm.email.trim(),
      ...(userForm.password ? { password: userForm.password } : {}),
      // Your own role, branch and status are not sent (the server would refuse a change)
      ...(isSelf || userModal.is_super_admin
        ? {}
        : {
            role_id: Number(userForm.role_id),
            branch_id: userForm.branch_id ? Number(userForm.branch_id) : null,
            status: userForm.status,
          }),
    };
    setSaving(true);
    try {
      if (userModal.id) {
        await userAPI.update(userModal.id, data);
        toast.success('User updated.');
      } else {
        await userAPI.create(data);
        toast.success('User added.');
      }
      setUserModal(null);
      load();
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const toggleUser = async (u) => {
    try {
      await userAPI.update(u.id, { status: !u.status });
      toast.success(u.status ? 'User disabled. They are logged out.' : 'User enabled.');
      load();
    } catch {
      // shown by interceptor
    }
  };

  const deleteUser = async (u) => {
    if (!window.confirm(`Delete the login of "${u.name}"? They will not be able to log in again.`)) return;
    try {
      await userAPI.delete(u.id);
      toast.success('User deleted.');
      load();
    } catch {
      // shown by interceptor
    }
  };

  // ---------- Roles ----------
  const openRole = async (role) => {
    if (!role) {
      setRoleModal({});
      setRoleForm(emptyRole);
      return;
    }
    try {
      const res = await userAPI.getRole(role.id);
      setRoleModal(res.data);
      setRoleForm({ name: res.data.name, description: res.data.description || '', permission_ids: res.data.permission_ids || [] });
    } catch {
      // shown by interceptor
    }
  };

  const togglePermission = (id) =>
    setRoleForm((f) => ({
      ...f,
      permission_ids: f.permission_ids.includes(id) ? f.permission_ids.filter((x) => x !== id) : [...f.permission_ids, id],
    }));

  // Tick / untick a whole page row
  const togglePage = (page) => {
    const ids = page.actions.map((a) => a.id);
    setRoleForm((f) => {
      const allOn = ids.every((id) => f.permission_ids.includes(id));
      return {
        ...f,
        permission_ids: allOn ? f.permission_ids.filter((x) => !ids.includes(x)) : [...new Set([...f.permission_ids, ...ids])],
      };
    });
  };

  const saveRole = async (e) => {
    e.preventDefault();
    const data = { name: roleForm.name.trim(), description: roleForm.description || null, permission_ids: roleForm.permission_ids };
    setSaving(true);
    try {
      if (roleModal.id) {
        await userAPI.updateRole(roleModal.id, data);
        toast.success('Role updated. Its users get the change on their next page load.');
      } else {
        await userAPI.createRole(data);
        toast.success('Role added.');
      }
      setRoleModal(null);
      load();
    } catch {
      // e.g. "You cannot give permissions you do not have" — shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const deleteRole = async (r) => {
    if (!window.confirm(`Delete role "${r.name}"?`)) return;
    try {
      await userAPI.deleteRole(r.id);
      toast.success('Role deleted.');
      load();
    } catch {
      // e.g. "This role has 2 user(s)..." — shown by interceptor
    }
  };

  const editingSelf = userModal?.id === me.id;
  const editingOwner = Boolean(userModal?.is_super_admin);

  return (
    <div className="space-y-6 fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Users & Roles</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            Staff logins, and what each role is allowed to see and do
          </p>
        </div>
        {tab === 'users' && can('users.create') && (
          <button onClick={() => openUser(null)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer">
            <FaPlus size={12} /> Add User
          </button>
        )}
        {tab === 'roles' && can('roles.create') && (
          <button onClick={() => openRole(null)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer">
            <FaPlus size={12} /> Add Role
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {[
          showUsers && { key: 'users', label: `Users (${users.length})`, icon: FaUsers },
          showRoles && { key: 'roles', label: `Roles (${roles.length})`, icon: FaUserShield },
        ].filter(Boolean).map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer ${tab === key
                ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}>
            <Icon /> {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading...</div>
      ) : tab === 'users' ? (
        /* ---------- Users ---------- */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Name</th>
                <th className={thClass}>Role</th>
                <th className={thClass}>Branch</th>
                <th className={thClass}>Status</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id} onClick={canEditUser(u) ? () => openUser(u) : undefined} title={canEditUser(u) ? 'Open to edit' : undefined}
                  className={canEditUser(u) ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors' : ''}>
                  <td className={tdClass}>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {u.name} {u.id === me.id && <span className="text-xs font-normal text-slate-400">(you)</span>}
                    </div>
                    <div className="text-xs text-slate-400">{u.email}</div>
                  </td>
                  <td className={tdClass}>
                    {u.is_super_admin ? (
                      <span className="badge-premium badge-warning inline-flex items-center gap-1"><FaCrown size={10} /> Owner</span>
                    ) : (
                      <span className="badge-premium badge-info">{u.role?.name || 'No role'}</span>
                    )}
                  </td>
                  <td className={tdClass}>{u.branch?.name || <span className="text-slate-400">All branches</span>}</td>
                  <td className={tdClass}>
                    <span className={`badge-premium ${u.status ? 'badge-success' : 'badge-danger'}`}>{u.status ? 'Active' : 'Disabled'}</span>
                  </td>
                  <td className={tdClass}>
                    <div className="flex items-center justify-end gap-1.5">
                      {canEditUser(u) && (
                        <button onClick={(e) => { e.stopPropagation(); openUser(u); }} title="Edit"
                          className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                          <FaEdit size={12} />
                        </button>
                      )}
                      {canEditUser(u) && u.id !== me.id && !u.is_super_admin && (
                        <button onClick={(e) => { e.stopPropagation(); toggleUser(u); }} title={u.status ? 'Disable' : 'Enable'}
                          className={`${iconBtnClass} border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40`}>
                          <FaPowerOff size={12} />
                        </button>
                      )}
                      {canDeleteUser(u) && (
                        <button onClick={(e) => { e.stopPropagation(); deleteUser(u); }} title="Delete"
                          className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
                          <FaTrash size={12} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        </div>
      ) : (
        /* ---------- Roles ---------- */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Role</th>
                <th className={`${thClass} text-right`}>Users</th>
                <th className={`${thClass} text-right`}>Permissions</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {roles.map((r) => {
                const editable = !r.is_system && can('roles.update');
                return (
                  <tr key={r.id} onClick={editable ? () => openRole(r) : undefined} title={editable ? 'Open to edit' : undefined}
                    className={editable ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors' : ''}>
                    <td className={tdClass}>
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {r.is_system && <FaCrown className="text-amber-500" size={12} />} {r.name}
                      </div>
                      {r.description && <div className="text-xs text-slate-400 truncate max-w-[360px]">{r.description}</div>}
                    </td>
                    <td className={`${tdClass} text-right`}>{r.users_count}</td>
                    <td className={`${tdClass} text-right`}>{r.is_system ? 'Full access' : r.permissions_count}</td>
                    <td className={tdClass}>
                      <div className="flex items-center justify-end gap-1.5">
                        {editable && (
                          <button onClick={(e) => { e.stopPropagation(); openRole(r); }} title="Edit"
                            className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                            <FaEdit size={12} />
                          </button>
                        )}
                        {!r.is_system && can('roles.delete') && (
                          <button onClick={(e) => { e.stopPropagation(); deleteRole(r); }} title="Delete"
                            className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
                            <FaTrash size={12} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </CardTable>
        </div>
      )}

      {/* User form */}
      {userModal && (
        <Modal title={userModal.id ? 'Edit User' : 'Add User'} onClose={() => setUserModal(null)}>
          <form onSubmit={saveUser} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Name</label>
                <input required value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Email (login)</label>
                <input required type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Password</label>
              <input type="password" required={!userModal.id} minLength={8} autoComplete="new-password"
                placeholder={userModal.id ? 'Leave empty to keep the old password' : 'At least 8 characters'}
                value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} className={inputClass} />
            </div>

            {editingSelf || editingOwner ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 rounded-xl p-3">
                {editingOwner
                  ? 'This is the owner login: it always has full access to every branch.'
                  : 'You cannot change your own role, branch or status. Ask the owner.'}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Role</label>
                    <select required value={userForm.role_id} onChange={(e) => setUserForm({ ...userForm, role_id: e.target.value })} className={`${inputClass} cursor-pointer`}>
                      <option value="">Select role</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Branch</label>
                    <select value={userForm.branch_id} onChange={(e) => setUserForm({ ...userForm, branch_id: e.target.value })} className={`${inputClass} cursor-pointer`}>
                      <option value="">All branches</option>
                      {shops.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">
                  With a branch, this user only sees and works in that branch.
                </p>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={userForm.status} onChange={(e) => setUserForm({ ...userForm, status: e.target.checked })} className="w-4 h-4 accent-[#9B1C1C]" />
                  Active (can log in)
                </label>
              </>
            )}
            <ModalButtons onCancel={() => setUserModal(null)} saving={saving} label={userModal.id ? 'Save Changes' : 'Add User'} />
          </form>
        </Modal>
      )}

      {/* Role form with the permission table */}
      {roleModal && (
        <Modal wide title={roleModal.id ? `Edit Role: ${roleModal.name}` : 'Add Role'} onClose={() => setRoleModal(null)}>
          <form onSubmit={saveRole} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Role name</label>
                <input required value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} className={inputClass} placeholder="e.g. Cashier" />
              </div>
              <div>
                <label className={labelClass}>Description (optional)</label>
                <input value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} className={inputClass} />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className={labelClass}>What this role can do</label>
                <span className="text-xs text-slate-400">{roleForm.permission_ids.length} selected</span>
              </div>
              <div className="mt-2 max-h-[50vh] overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0 z-20">
                    <tr>
                      <th className={`${thClass} sticky left-0 z-10 bg-slate-50 dark:bg-slate-800`}>Page</th>
                      {ACTIONS.map((a) => (
                        <th key={a} className={`${thClass} text-center`}>{ACTION_LABELS[a]}</th>
                      ))}
                      <th className={`${thClass} text-center`}>All</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pages.map((page) => {
                      const allOn = page.actions.every((a) => roleForm.permission_ids.includes(a.id));
                      return (
                        <tr key={page.page} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className={`${tdClass} font-semibold sticky left-0 bg-white dark:bg-slate-900 !whitespace-normal`}>{page.label}</td>
                          {ACTIONS.map((action) => {
                            const perm = page.actions.find((a) => a.action === action);
                            return (
                              <td key={action} className="px-4 py-2 text-center">
                                {perm ? (
                                  <input type="checkbox" checked={roleForm.permission_ids.includes(perm.id)} onChange={() => togglePermission(perm.id)}
                                    className="w-4 h-4 accent-[#9B1C1C] cursor-pointer" aria-label={`${page.label} ${ACTION_LABELS[action]}`} />
                                ) : (
                                  <span className="text-slate-300 dark:text-slate-600">-</span>
                                )}
                              </td>
                            );
                          })}
                          <td className="px-4 py-2 text-center">
                            <input type="checkbox" checked={allOn} onChange={() => togglePage(page)}
                              className="w-4 h-4 accent-[#9B1C1C] cursor-pointer" aria-label={`${page.label} all`} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                A page shows in the menu only when "View" is ticked.
              </p>
            </div>
            <ModalButtons onCancel={() => setRoleModal(null)} saving={saving} label={roleModal.id ? 'Save Changes' : 'Add Role'} />
          </form>
        </Modal>
      )}
    </div>
  );
};

export default Users;
