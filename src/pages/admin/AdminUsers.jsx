import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, Pencil, Plus, Shield, Trash2, Unlock, Users } from 'lucide-react';
import Alert from '../../components/common/Alert';
import AnimatedNumber from '../../components/common/AnimatedNumber';
import Avatar from '../../components/common/Avatar';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import Spinner from '../../components/common/Spinner';
import Select from '../../components/common/Select';
import Textarea from '../../components/common/Textarea';
import { useVolunteers } from '../../context/volunteersContext';
import { useAuth } from '../../hooks/useAuth';

const PAGE_SIZE = 8;

const roleLabelKey = (role) => {
  if (role === 'admin') return 'superAdmin';
  if (role === 'operations_manager') return 'operationsManager';
  return 'regularUser';
};

const dateLabel = (value, locale, fallback) => {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? fallback
    : date.toLocaleString(locale);
};

const AdminUsers = () => {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const {
    user: currentUser,
    users,
    isUsersLoading,
    refreshUsers,
    createManagedUser,
    updateManagedUser,
    blockManagedUser,
    unblockManagedUser,
    deleteManagedUser,
  } = useAuth();
  const { refresh: refreshVolunteerWorkspace } = useVolunteers({
    loadOnMount: false,
  });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [volunteerFilter, setVolunteerFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [sortDirection, setSortDirection] = useState('asc');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState(null);
  const [details, setDetails] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockDuration, setBlockDuration] = useState('24');
  const [customHours, setCustomHours] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const actionInProgress = useRef(false);

  useEffect(() => {
    void refreshUsers();
  }, [refreshUsers]);

  const locale = i18n.resolvedLanguage;
  const fallback = t('admin:userManagement.unknown');

  const statistics = useMemo(() => ({
    total: users.length,
    active: users.filter((item) => item.accountStatus !== 'blocked').length,
    blocked: users.filter((item) => item.accountStatus === 'blocked').length,
    superAdmins: users.filter((item) => item.role === 'admin').length,
    operationsManagers: users.filter((item) => item.role === 'operations_manager').length,
    volunteers: users.filter((item) => item.volunteerStatus === 'approved').length,
  }), [users]);

  const visibleUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = users.filter((item) => {
      const matchesSearch = !query ||
        `${item.name ?? ''} ${item.email ?? ''}`.toLowerCase().includes(query);
      const matchesRole = roleFilter === 'all' || item.role === roleFilter;
      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'blocked'
          ? item.accountStatus === 'blocked'
          : item.accountStatus !== 'blocked');
      const matchesVolunteer = volunteerFilter === 'all' ||
        (volunteerFilter === 'none'
          ? !item.volunteerStatus
          : item.volunteerStatus === volunteerFilter);
      return matchesSearch && matchesRole && matchesStatus && matchesVolunteer;
    });
    return [...filtered].sort((a, b) => {
      let left = a[sortBy];
      let right = b[sortBy];
      if (sortBy === 'createdAt' || sortBy === 'lastActivityAt') {
        left = new Date(left ?? 0).getTime();
        right = new Date(right ?? 0).getTime();
      } else {
        left = String(left ?? '').toLocaleLowerCase();
        right = String(right ?? '').toLocaleLowerCase();
      }
      if (left === right) return 0;
      const comparison = left > right ? 1 : -1;
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [users, search, roleFilter, statusFilter, volunteerFilter, sortBy, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(visibleUsers.length / PAGE_SIZE));
  const pagedUsers = visibleUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const runAction = async (action, successKey) => {
    if (actionInProgress.current) return false;
    actionInProgress.current = true;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await action();
      setSuccess(t(`admin:userManagement.${successKey}`));
      return true;
    } catch (actionError) {
      setError(actionError.message ?? t('common:state.error'));
      return false;
    } finally {
      actionInProgress.current = false;
      setBusy(false);
    }
  };

  const openCreate = () => {
    setError('');
    setFieldErrors({});
    setEditor({
      mode: 'create',
      id: null,
      name: '',
      email: '',
      password: '',
      role: 'user',
      volunteerStatus: null,
      originalRole: 'user',
      originalVolunteerStatus: null,
      rejectionReason: '',
    });
  };

  const openEdit = (account) => {
    if (account.role === 'admin') return;
    setError('');
    setFieldErrors({});
    setEditor({
      mode: 'edit',
      id: account.id,
      name: account.name ?? '',
      email: account.email ?? '',
      password: '',
      role: account.role,
      volunteerStatus: account.volunteerStatus ?? null,
      originalRole: account.role,
      originalVolunteerStatus: account.volunteerStatus ?? null,
      rejectionReason: '',
    });
  };

  const saveEditorHandler = async (event) => {
    event.preventDefault();
    if (!editor || busy || actionInProgress.current) return;
    const nextFieldErrors = {};
    if (!editor.name.trim()) {
      nextFieldErrors.name = t('admin:userManagement.nameRequired');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editor.email.trim())) {
      nextFieldErrors.email = t('admin:userManagement.emailRequired');
    }
    if (
      (editor.mode === 'create' || editor.password.length > 0) &&
      editor.password.length < 6
    ) {
      nextFieldErrors.password = t('admin:userManagement.passwordLength');
    }
    const rejectingVolunteer =
      editor.mode === 'edit' &&
      editor.role === 'user' &&
      editor.volunteerStatus === 'rejected' &&
      editor.originalVolunteerStatus !== 'rejected';
    if (rejectingVolunteer && !editor.rejectionReason.trim()) {
      nextFieldErrors.rejectionReason = t(
        'admin:userManagement.rejectionReasonRequired',
      );
    }
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      return;
    }
    setError('');
    await runAction(async () => {
      if (editor.mode === 'create') {
        await createManagedUser({
          name: editor.name,
          email: editor.email,
          password: editor.password,
          role: editor.role,
          volunteerStatus: editor.volunteerStatus,
        });
      } else {
        await updateManagedUser(editor.id, {
          name: editor.name,
          email: editor.email,
          role: editor.role,
          volunteerStatus: editor.role === 'user' ? editor.volunteerStatus : null,
          ...(rejectingVolunteer
            ? { rejectionReason: editor.rejectionReason.trim() }
            : {}),
          ...(editor.password ? { password: editor.password } : {}),
        });
        await refreshUsers();
        if (
          editor.role !== editor.originalRole ||
          editor.volunteerStatus !== editor.originalVolunteerStatus ||
          editor.volunteerStatus === 'rejected'
        ) {
          await refreshVolunteerWorkspace();
        }
      }
      setEditor(null);
    }, editor.mode === 'create' ? 'createSuccess' : 'updateSuccess');
  };

  const confirmBlock = async () => {
    if (!blockTarget) return;
    const durationHours = blockDuration === 'custom'
      ? Number(customHours)
      : Number(blockDuration);
    await runAction(async () => {
      await blockManagedUser(blockTarget.id, {
        durationHours,
        blockReason,
      });
      setBlockTarget(null);
      setBlockReason('');
      setCustomHours('');
    }, 'blockSuccess');
  };

  const unblock = async (account) => {
    await runAction(
      () => unblockManagedUser(account.id),
      'unblockSuccess',
    );
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await runAction(async () => {
      await deleteManagedUser(deleteTarget.id);
      setDeleteTarget(null);
    }, 'deleteSuccess');
  };

  const toggleSort = (key) => {
    if (sortBy === key) {
      setSortDirection((current) => current === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(key);
      setSortDirection('asc');
    }
  };

  const statCards = [
    ['total', 'totalUsers', Users, 'border-sky-300/25 bg-sky-400/10 text-sky-300'],
    ['active', 'activeUsers', Shield, 'border-emerald-300/25 bg-emerald-400/10 text-emerald-300'],
    ['blocked', 'blockedUsers', Ban, 'border-rose-300/25 bg-rose-400/10 text-rose-300'],
    ['superAdmins', 'superAdmins', Shield, 'border-violet-300/25 bg-violet-400/10 text-violet-300'],
    ['operationsManagers', 'operationsManagers', Users, 'border-cyan-300/25 bg-cyan-400/10 text-cyan-300'],
    ['volunteers', 'volunteers', Users, 'border-amber-300/25 bg-amber-400/10 text-amber-300'],
  ];

  if (isUsersLoading && users.length === 0) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Spinner size="lg" label={t('common:state.loading')} />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 pt-14 lg:pt-0">
      <header className="rounded-[24px] border border-rain-mist/25 bg-[#142c42]/90 px-5 py-6 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-rain-mist">{t('admin:operationsDesk')}</p>
            <h1 className="mt-2 text-3xl font-semibold text-fog-silver">
              {t('admin:userManagement.title')}
            </h1>
            <p className="mt-2 text-sm text-cloud-grey">
              {t('admin:userManagement.description')}
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 text-sky-300 dashboard-icon-glow" />
            {t('admin:userManagement.createUser')}
          </Button>
        </div>
      </header>

      {error && <Alert type="error" title={t('common:actions.error')}>{error}</Alert>}
      {success && <Alert type="success" title={t('common:actions.success')}>{success}</Alert>}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map(([key, labelKey, Icon, iconClass], index) => (
          <Card key={key} className="border border-rain-mist/20 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-cloud-grey">{t(`admin:userManagement.${labelKey}`)}</p>
                <AnimatedNumber
                  value={statistics[key]}
                  locale={locale}
                  duration={0.55}
                  delay={index * 45}
                  once
                  className="mt-2 block text-2xl font-semibold text-fog-silver"
                />
              </div>
              <div className={`rounded-xl border p-3 ${iconClass}`}>
                <Icon className="h-6 w-6 dashboard-icon-glow" />
              </div>
            </div>
          </Card>
        ))}
      </section>

      <section className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <Input
            label={t('common:actions.search')}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={t('admin:userManagement.searchPlaceholder')}
            className="xl:col-span-2"
          />
          <label>
            <span className="mb-2 block text-sm text-fog-silver">{t('admin:userManagement.role')}</span>
            <select value={roleFilter} onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }} className="input">
              <option value="all">{t('admin:userManagement.allRoles')}</option>
              <option value="user">{t('admin:userManagement.regularUser')}</option>
              <option value="operations_manager">{t('admin:userManagement.operationsManager')}</option>
              <option value="admin">{t('admin:userManagement.superAdmin')}</option>
            </select>
          </label>
          <label>
            <span className="mb-2 block text-sm text-fog-silver">{t('admin:userManagement.accountStatus')}</span>
            <select value={statusFilter} onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }} className="input">
              <option value="all">{t('admin:userManagement.allStatuses')}</option>
              <option value="active">{t('admin:userManagement.active')}</option>
              <option value="blocked">{t('admin:userManagement.blocked')}</option>
            </select>
          </label>
          <label>
            <span className="mb-2 block text-sm text-fog-silver">{t('admin:userManagement.volunteerStatus')}</span>
            <select value={volunteerFilter} onChange={(event) => {
              setVolunteerFilter(event.target.value);
              setPage(1);
            }} className="input">
              <option value="all">{t('admin:userManagement.allVolunteerStatuses')}</option>
              <option value="none">{t('admin:userManagement.none')}</option>
              <option value="pending">{t('admin:userManagement.pending')}</option>
              <option value="approved">{t('admin:userManagement.approved')}</option>
              <option value="rejected">{t('admin:userManagement.rejected')}</option>
            </select>
          </label>
        </div>

        {visibleUsers.length === 0 ? (
          <EmptyState
            icon={<Users className="h-7 w-7 text-sky-300 dashboard-icon-glow" />}
            title={t('admin:userManagement.noUsers')}
            description={t('admin:userManagement.noUsersDescription')}
          />
        ) : (
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="border-b border-rain-mist/20 text-start text-cloud-grey">
                  <tr>
                    <th className="px-4 py-3 text-start">
                      <button onClick={() => toggleSort('name')}>{t('admin:userManagement.name')}</button>
                    </th>
                    <th className="px-4 py-3 text-start">{t('admin:userManagement.email')}</th>
                    <th className="px-4 py-3 text-start">{t('admin:userManagement.role')}</th>
                    <th className="px-4 py-3 text-start">{t('admin:userManagement.volunteerStatus')}</th>
                    <th className="px-4 py-3 text-start">{t('admin:userManagement.accountStatus')}</th>
                    <th className="px-4 py-3 text-start">
                      <button onClick={() => toggleSort('createdAt')}>{t('admin:userManagement.registrationDate')}</button>
                    </th>
                    <th className="px-4 py-3 text-start">
                      <button onClick={() => toggleSort('lastActivityAt')}>{t('admin:userManagement.lastActivity')}</button>
                    </th>
                    <th className="px-4 py-3 text-start">{t('admin:userManagement.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedUsers.map((account) => (
                    <tr key={account.id} className="border-b border-rain-mist/10 text-fog-silver">
                      <td className="px-4 py-3">
                        <button className="flex items-center gap-3" onClick={() => setDetails(account)}>
                          <Avatar src={account.avatar} name={account.name} size="sm" />
                          <span>{account.name}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-cloud-grey">{account.email}</td>
                      <td className="px-4 py-3">{t(`admin:userManagement.${roleLabelKey(account.role)}`)}</td>
                      <td className="px-4 py-3 capitalize">
                        {account.volunteerStatus
                          ? t(`admin:userManagement.${account.volunteerStatus}`)
                          : t('admin:userManagement.none')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={account.accountStatus === 'blocked'
                          ? 'rounded-full border border-red-300/30 bg-red-400/10 px-2 py-1 text-red-200'
                          : 'rounded-full border border-sky-300/30 bg-sky-300/10 px-2 py-1 text-sky-100'}>
                          {account.accountStatus === 'blocked'
                            ? t('admin:userManagement.blocked')
                            : t('admin:userManagement.active')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-cloud-grey">{dateLabel(account.createdAt, locale, fallback)}</td>
                      <td className="px-4 py-3 text-cloud-grey">{dateLabel(account.lastActivityAt, locale, fallback)}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Button variant="ghost" onClick={() => setDetails(account)} title={t('admin:userManagement.viewDetails')}>
                            <Users className="h-4 w-4 text-sky-300 dashboard-icon-glow" />
                          </Button>
                          {account.role !== 'admin' && (
                            <Button variant="ghost" onClick={() => openEdit(account)} title={t('admin:userManagement.editUser')}>
                              <Pencil className="h-4 w-4 text-amber-300 dashboard-icon-glow" />
                            </Button>
                          )}
                          {account.role === 'user' && account.accountStatus === 'blocked' && (
                            <Button variant="ghost" onClick={() => void unblock(account)} title={t('admin:userManagement.unblockUser')}>
                              <Unlock className="h-4 w-4 text-emerald-300 dashboard-icon-glow" />
                            </Button>
                          )}
                          {account.role === 'user' && account.accountStatus !== 'blocked' && (
                            <Button variant="ghost" onClick={() => setBlockTarget(account)} title={t('admin:userManagement.blockUser')}>
                              <Ban className="h-4 w-4 text-rose-300 dashboard-icon-glow" />
                            </Button>
                          )}
                          {account.id !== currentUser?.id && account.role !== 'admin' && (
                            <Button variant="ghost" onClick={() => setDeleteTarget(account)} title={t('admin:userManagement.deleteUser')}>
                              <Trash2 className="h-4 w-4 text-red-300 dashboard-icon-glow" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
              className="py-4"
            />
          </Card>
        )}
      </section>

      <Modal
        isOpen={Boolean(editor)}
        onClose={() => {
          if (!busy) setEditor(null);
        }}
        className="!max-w-2xl user-management-dialog"
        footer={editor && (
          <div className="user-management-dialog__footer grid grid-cols-2 gap-3 px-4 py-4 sm:px-6 sm:flex sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditor(null)}
              disabled={busy}
              className="min-h-11 w-full min-w-32 sm:w-auto"
            >
              {t('common:actions.cancel')}
            </Button>
            <Button
              type="submit"
              form="user-editor-form"
              disabled={busy}
              className="min-h-11 w-full min-w-32 sm:w-auto"
            >
              {busy ? t('common:actions.loading') : t('common:actions.save')}
            </Button>
          </div>
        )}
        title={editor?.mode === 'edit'
          ? t('admin:userManagement.editUser')
          : t('admin:userManagement.createUser')}
      >
        {editor && (
          <form
            id="user-editor-form"
            className="user-editor-form space-y-5"
            onSubmit={saveEditorHandler}
            noValidate
          >
            {error && (
              <Alert type="error" title={t('common:actions.error')}>
                {error}
              </Alert>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                id="managed-user-name"
                name="name"
                label={t('admin:userManagement.name')}
                value={editor.name}
                onChange={(event) => {
                  setEditor((current) => ({ ...current, name: event.target.value }));
                  setFieldErrors((current) => ({ ...current, name: '' }));
                }}
                error={fieldErrors.name}
                placeholder={t('admin:userManagement.namePlaceholder')}
                autoComplete="name"
                required
                disabled={busy}
                inputClassName="min-h-12"
              />
              <Input
                id="managed-user-email"
                name="email"
                label={t('admin:userManagement.email')}
                type="email"
                value={editor.email}
                onChange={(event) => {
                  setEditor((current) => ({ ...current, email: event.target.value }));
                  setFieldErrors((current) => ({ ...current, email: '' }));
                }}
                error={fieldErrors.email}
                placeholder={t('admin:userManagement.emailPlaceholder')}
                autoComplete="email"
                required
                disabled={busy}
                inputClassName="min-h-12"
              />
            </div>
            <section className="space-y-4 rounded-2xl border border-rain-mist/25 bg-[#14283b]/75 p-4 sm:p-5">
              <div>
                <h3 className="text-sm font-semibold text-fog-silver">
                  {t('admin:userManagement.accountSettings')}
                </h3>
                <p className="mt-1 text-xs leading-5 text-cloud-grey">
                  {t('admin:userManagement.roleDescription')}
                </p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Select
                  id="managed-user-role"
                  name="role"
                  label={t('admin:userManagement.role')}
                  value={editor.role}
                  onChange={(event) => setEditor((current) => ({
                    ...current,
                    role: event.target.value,
                    volunteerStatus: event.target.value === 'user'
                      ? current.volunteerStatus
                      : null,
                  }))}
                  options={[
                    { value: 'user', label: t('admin:userManagement.regularUser') },
                    { value: 'operations_manager', label: t('admin:userManagement.operationsManager') },
                  ]}
                  disabled={busy || (editor.mode === 'edit' && editor.id === currentUser?.id)}
                  className="min-w-0"
                  selectClassName="min-h-12 cursor-pointer"
                />
                {editor.role === 'user' ? (
                  <Select
                    id="managed-user-volunteer-status"
                    name="volunteerStatus"
                    label={t('admin:userManagement.volunteerStatus')}
                    value={editor.volunteerStatus ?? 'none'}
                    onChange={(event) => setEditor((current) => ({
                      ...current,
                      volunteerStatus: event.target.value === 'none'
                        ? null
                        : event.target.value,
                    }))}
                    options={[
                      { value: 'none', label: t('admin:userManagement.none') },
                      { value: 'pending', label: t('admin:userManagement.pending') },
                      { value: 'approved', label: t('admin:userManagement.approved') },
                      { value: 'rejected', label: t('admin:userManagement.rejected') },
                    ]}
                    disabled={busy}
                    className="min-w-0"
                    selectClassName="min-h-12 cursor-pointer"
                  />
                ) : (
                  <div className="hidden sm:block" aria-hidden="true" />
                )}
              </div>
              {editor.mode === 'edit' &&
                editor.role === 'user' &&
                editor.volunteerStatus === 'rejected' &&
                editor.originalVolunteerStatus !== 'rejected' && (
                  <Textarea
                    id="managed-user-rejection-reason"
                    name="rejectionReason"
                    label={t('admin:userManagement.volunteerRejectionReason')}
                    value={editor.rejectionReason}
                    onChange={(event) => {
                      setEditor((current) => ({
                        ...current,
                        rejectionReason: event.target.value,
                      }));
                      setFieldErrors((current) => ({
                        ...current,
                        rejectionReason: '',
                      }));
                    }}
                    error={fieldErrors.rejectionReason}
                    placeholder={t(
                      'admin:userManagement.volunteerRejectionReasonPlaceholder',
                    )}
                    maxLength={1000}
                    rows={3}
                    required
                    disabled={busy}
                    className="mt-4"
                  />
                )}
            </section>
            <section className="space-y-2">
              <Input
                id="managed-user-password"
                name="password"
                label={editor.mode === 'create'
                  ? t('admin:userManagement.password')
                  : t('admin:userManagement.passwordOptional')}
                type="password"
                value={editor.password}
                onChange={(event) => {
                  setEditor((current) => ({ ...current, password: event.target.value }));
                  setFieldErrors((current) => ({ ...current, password: '' }));
                }}
                error={fieldErrors.password}
                placeholder={editor.mode === 'create'
                  ? t('admin:userManagement.createPasswordPlaceholder')
                  : t('admin:userManagement.editPasswordPlaceholder')}
                autoComplete="new-password"
                required={editor.mode === 'create'}
                minLength={editor.mode === 'create' || editor.password ? 6 : undefined}
                disabled={busy}
                inputClassName="min-h-12"
              />
              {editor.mode === 'edit' && (
                <p className="text-xs leading-5 text-cloud-grey">
                  {t('admin:userManagement.passwordUnchangedHint')}
                </p>
              )}
            </section>
          </form>
        )}
      </Modal>

      <Modal isOpen={Boolean(details)} onClose={() => setDetails(null)} title={t('admin:userManagement.viewDetails')}>
        {details && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar src={details.avatar} name={details.name} size="lg" />
              <div>
                <h3 className="text-lg font-semibold text-fog-silver">{details.name}</h3>
                <p className="text-sm text-cloud-grey">{details.email}</p>
              </div>
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-cloud-grey">{t('admin:userManagement.role')}</dt><dd className="text-fog-silver">{t(`admin:userManagement.${roleLabelKey(details.role)}`)}</dd></div>
              <div><dt className="text-cloud-grey">{t('admin:userManagement.accountStatus')}</dt><dd className="text-fog-silver">{details.accountStatus === 'blocked' ? t('admin:userManagement.blocked') : t('admin:userManagement.active')}</dd></div>
              <div><dt className="text-cloud-grey">{t('admin:userManagement.registrationDate')}</dt><dd className="text-fog-silver">{dateLabel(details.createdAt, locale, fallback)}</dd></div>
              <div><dt className="text-cloud-grey">{t('admin:userManagement.lastActivity')}</dt><dd className="text-fog-silver">{dateLabel(details.lastActivityAt, locale, fallback)}</dd></div>
              <div><dt className="text-cloud-grey">{t('admin:userManagement.blockedAt')}</dt><dd className="text-fog-silver">{dateLabel(details.blockedAt, locale, fallback)}</dd></div>
              <div><dt className="text-cloud-grey">{t('admin:userManagement.blockedUntil')}</dt><dd className="text-fog-silver">{dateLabel(details.blockedUntil, locale, fallback)}</dd></div>
            </dl>
            {details.accountStatus === 'blocked' && (
              <Alert type="error" title={t('admin:userManagement.reason')}>
                {details.blockReason || t('admin:userManagement.noBlockInfo')}
              </Alert>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        title={blockTarget ? t('admin:userManagement.blockConfirm', { name: blockTarget.name }) : ''}
      >
        {blockTarget && (
          <div className="space-y-4">
            <label>
              <span className="mb-2 block text-sm text-fog-silver">{t('admin:userManagement.duration')}</span>
              <select value={blockDuration} onChange={(event) => setBlockDuration(event.target.value)} className="input">
                <option value="24">{t('admin:userManagement.hours24')}</option>
                <option value="72">{t('admin:userManagement.days3')}</option>
                <option value="168">{t('admin:userManagement.days7')}</option>
                <option value="360">{t('admin:userManagement.days15')}</option>
                <option value="720">{t('admin:userManagement.days30')}</option>
                <option value="custom">{t('admin:userManagement.custom')}</option>
              </select>
            </label>
            {blockDuration === 'custom' && (
              <Input
                label={t('admin:userManagement.customHours')}
                type="number"
                min="1"
                value={customHours}
                onChange={(event) => setCustomHours(event.target.value)}
              />
            )}
            <Input
              label={t('admin:userManagement.reason')}
              value={blockReason}
              onChange={(event) => setBlockReason(event.target.value)}
              placeholder={t('admin:userManagement.reasonPlaceholder')}
            />
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setBlockTarget(null)}>{t('common:actions.cancel')}</Button>
              <Button onClick={() => void confirmBlock()} disabled={busy}>{t('admin:userManagement.blockUser')}</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        title={deleteTarget ? t('admin:userManagement.deleteConfirm', { name: deleteTarget.name }) : ''}
        message={t('admin:userManagement.deleteDescription')}
        confirmText={t('admin:userManagement.deleteUser')}
        isLoading={busy}
      />
    </main>
  );
};

export default AdminUsers;
