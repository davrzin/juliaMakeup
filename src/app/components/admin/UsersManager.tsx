import { useEffect, useMemo, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from 'react';
import { CheckCircle, Edit, Plus, RefreshCw, Search, ShieldCheck, UserCheck, UserMinus, X } from 'lucide-react';
import { toast } from 'sonner';
import { auth, panelUsers, type PanelUserInput, type PanelUserRecord } from '../../../utils/api';
import { EmptyState } from './EmptyState';
import { ConfirmActionDialog } from '../ui/ConfirmActionDialog';
import { AdminModalOverlay } from '../ui/AdminModalOverlay';

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const normalizeText = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const createEmptyForm = (): PanelUserInput => ({
  name: '',
  email: '',
  password: '',
  phone: '',
  isAdmin: false,
  isEmployee: true,
  active: true,
});

export function UsersManager() {
  const currentUser = auth.getUser();
  const [users, setUsers] = useState<PanelUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<PanelUserRecord | null>(null);
  const [formData, setFormData] = useState<PanelUserInput>(createEmptyForm);
  const [saving, setSaving] = useState(false);
  const [userToToggle, setUserToToggle] = useState<PanelUserRecord | null>(null);

  const isAllowed = Boolean(currentUser?.isAdmin);

  useEffect(() => {
    if (isAllowed) {
      void loadUsers();
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAllowed]);

  const loadUsers = async (options?: { silent?: boolean; forceRefresh?: boolean }) => {
    const silent = options?.silent ?? false;

    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setLoadError('');

    try {
      const data = await panelUsers.list({ forceRefresh: options?.forceRefresh });
      setUsers(data);
    } catch (error: unknown) {
      console.error('Erro ao carregar usuários:', error);
      setLoadError(getErrorMessage(error, 'Erro ao carregar usuários.'));
      if (!silent) setUsers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const value = normalizeText(search.trim());

    if (!value) return users;

    return users.filter((user) => {
      const searchable = normalizeText(`${user.name} ${user.email} ${user.phone ?? ''}`);
      return searchable.includes(value);
    });
  }, [users, search]);

  const summary = useMemo(() => {
    return {
      total: users.length,
      admins: users.filter((user) => user.isAdmin && user.active).length,
      employees: users.filter((user) => user.isEmployee && user.active).length,
      inactive: users.filter((user) => !user.active).length,
    };
  }, [users]);

  const openCreate = () => {
    setEditingUser(null);
    setFormData(createEmptyForm());
    setShowForm(true);
  };

  const openEdit = (user: PanelUserRecord) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      password: '',
      phone: user.phone ?? '',
      isAdmin: user.isAdmin,
      isEmployee: user.isEmployee,
      active: user.active,
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingUser(null);
    setFormData(createEmptyForm());
    setSaving(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Informe o nome do usuário.');
      return;
    }

    if (!formData.email.trim()) {
      toast.error('Informe o e-mail do usuário.');
      return;
    }

    if (!editingUser && !formData.password?.trim()) {
      toast.error('Crie uma senha para o novo usuário.');
      return;
    }

    if (!formData.isAdmin && !formData.isEmployee) {
      toast.error('O usuário precisa ser admin, funcionário ou os dois.');
      return;
    }

    setSaving(true);

    try {
      const payload: PanelUserInput = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password?.trim() || undefined,
        phone: formData.phone?.trim() || null,
        isAdmin: formData.isAdmin,
        isEmployee: formData.isEmployee,
        active: formData.active,
      };

      if (editingUser) {
        await panelUsers.update(editingUser.id, payload);
        toast.success('Usuário atualizado com sucesso.');
      } else {
        await panelUsers.create(payload);
        toast.success('Usuário criado com sucesso.');
      }

      closeForm();
      await loadUsers({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao salvar usuário.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleUserStatus = async () => {
    if (!userToToggle) return;

    try {
      if (userToToggle.active) {
        await panelUsers.deactivate(userToToggle.id);
        toast.success('Usuário desligado.');
      } else {
        await panelUsers.activate(userToToggle.id);
        toast.success('Usuário reativado.');
      }

      setUserToToggle(null);
      await loadUsers({ silent: true, forceRefresh: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Erro ao alterar status do usuário.'));
    }
  };

  if (!isAllowed) {
    return (
      <div className="rounded-3xl border border-[#E8D5C4] bg-white p-8 text-center shadow-sm">
        <ShieldCheck className="mx-auto h-10 w-10 text-[#9B4D6B]" />
        <h1 className="mt-4 text-2xl font-bold text-[#2D1A1A]">Acesso restrito</h1>
        <p className="mt-2 text-[#5C3A3A]/70">Apenas administradores podem gerenciar usuários.</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-hidden">
      <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <div className="h-px w-8 bg-[#C9A84C]" />
            <span className="text-xs font-medium uppercase tracking-[0.22em] text-[#C9A84C]">Equipe e acessos</span>
          </div>
          <h1 className="mb-2 text-2xl font-bold text-[#2D1A1A] sm:text-3xl">Usuários do painel</h1>
          <p className="text-sm text-[#5C3A3A]/70 sm:text-base">
            Crie admins, funcionários e profissionais que aparecem no agendamento.
          </p>
          {refreshing && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#E8D5C4] bg-[#F9F1F5] px-3 py-1.5 text-xs font-semibold text-[#9B4D6B]">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Atualizando dados...
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#9B4D6B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#7C3254] sm:w-auto sm:px-6 sm:py-3 sm:text-base"
        >
          <Plus className="h-5 w-5" /> Novo usuário
        </button>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Total" value={summary.total} />
        <SummaryCard title="Administradores" value={summary.admins} />
        <SummaryCard title="Funcionários" value={summary.employees} />
        <SummaryCard title="Desligados" value={summary.inactive} />
      </div>

      {loadError && (
        <div className="mb-5 rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-4 text-[#BE123C]">
          <p className="text-sm font-semibold">{loadError}</p>
          <button type="button" onClick={() => loadUsers({ forceRefresh: true })} className="mt-2 text-sm font-semibold underline">
            Tentar novamente
          </button>
        </div>
      )}

      <div className="mb-5 rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B4D6B]/55" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nome, e-mail ou telefone..."
            className="w-full rounded-xl border border-[#E8D5C4] py-2.5 pl-10 pr-3 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30"
          />
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#E8D5C4] bg-white p-8 text-center text-[#5C3A3A]/70">Carregando usuários...</div>
      ) : users.length === 0 ? (
        <EmptyState
          title="Nenhum usuário cadastrado."
          description="Crie o primeiro usuário do painel para organizar admins e funcionários."
          actionLabel="Criar usuário"
          onAction={openCreate}
          icon={<UserCheck className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((user) => (
            <div key={user.id} className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-[#2D1A1A]">{user.name}</h3>
                    <Badge active={user.active} label={user.active ? 'Ativo' : 'Desligado'} />
                    {user.isAdmin && <Badge label="Admin" />}
                    {user.isEmployee && <Badge label="Funcionário" />}
                  </div>
                  <p className="mt-1 text-sm text-[#5C3A3A]/65">{user.email}</p>
                  {user.phone && <p className="text-sm text-[#5C3A3A]/50">{user.phone}</p>}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:w-72">
                  <button
                    type="button"
                    onClick={() => openEdit(user)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#F9F1F5] px-4 py-2.5 text-sm font-bold text-[#9B4D6B] hover:bg-[#F0DEE7]"
                  >
                    <Edit className="h-4 w-4" /> Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserToToggle(user)}
                    className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${
                      user.active
                        ? 'bg-[#FFF1F2] text-[#BE123C] hover:bg-[#FFE4E6]'
                        : 'bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]'
                    }`}
                  >
                    {user.active ? <UserMinus className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                    {user.active ? 'Desligar' : 'Reativar'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <UserFormModal
          editingUser={editingUser}
          formData={formData}
          setFormData={setFormData}
          saving={saving}
          onClose={closeForm}
          onSubmit={handleSubmit}
        />
      )}

      <ConfirmActionDialog
        open={Boolean(userToToggle)}
        title={userToToggle?.active ? 'Desligar usuário?' : 'Reativar usuário?'}
        description={
          <span>
            {userToToggle?.active
              ? 'Ele não conseguirá entrar no painel e deixará de aparecer para novos agendamentos.'
              : 'Ele voltará a acessar o painel conforme as permissões cadastradas.'}
          </span>
        }
        confirmLabel={userToToggle?.active ? 'Desligar' : 'Reativar'}
        cancelLabel="Voltar"
        tone={userToToggle?.active ? 'danger' : 'default'}
        onClose={() => setUserToToggle(null)}
        onConfirm={toggleUserStatus}
      />
    </div>
  );
}

function SummaryCard({ title, value }: { title: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[#E8D5C4] bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C9A84C]">{title}</p>
      <p className="mt-2 text-3xl font-extrabold text-[#2D1A1A]">{value}</p>
    </div>
  );
}

function Badge({ label, active = true }: { label: string; active?: boolean }) {
  return (
    <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${active ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]' : 'border-[#E5E7EB] bg-[#F3F4F6] text-[#4B5563]'}`}>
      {label}
    </span>
  );
}

interface UserFormModalProps {
  editingUser: PanelUserRecord | null;
  formData: PanelUserInput;
  setFormData: Dispatch<SetStateAction<PanelUserInput>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function UserFormModal({ editingUser, formData, setFormData, saving, onClose, onSubmit }: UserFormModalProps) {
  return (
    <AdminModalOverlay onClose={onClose} zIndex="z-[85]">
      {({ requestClose }) => (
        <div className="w-full max-w-3xl overflow-hidden rounded-[28px] border border-[#E8D5C4] bg-[#FFFDFC] shadow-2xl">
          <div className="border-b border-[#E8D5C4] bg-white px-5 py-4 sm:px-7 sm:py-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <div className="h-px w-6 bg-[#C9A84C]" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C9A84C]">
                    {editingUser ? 'Editar acesso' : 'Novo acesso'}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-[#2D1A1A] sm:text-2xl">
                  {editingUser ? 'Editar usuário do painel' : 'Criar usuário do painel'}
                </h3>
                <p className="mt-1 text-sm text-[#5C3A3A]/65">
                  Preencha os dados abaixo e escolha se essa pessoa será admin, profissional ou os dois.
                </p>
              </div>
              <button
                type="button"
                onClick={requestClose}
                disabled={saving}
                className="rounded-xl p-2 text-[#5C3A3A] transition hover:bg-[#F9F1F5] disabled:opacity-60"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <form onSubmit={onSubmit} className="max-h-[calc(100vh-8rem)] overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
            <div className="space-y-5">
              <section className="rounded-2xl border border-[#E8D5C4] bg-white p-4 sm:p-5">
                <SectionTitle
                  title="Dados principais"
                  description="Essas informações identificam o usuário e servem para o login no painel."
                />

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field label="Nome">
                    <input
                      value={formData.name}
                      onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                      className="w-full rounded-xl border border-[#E8D5C4] px-3 py-2.5 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 sm:px-4 sm:text-base"
                      placeholder="Ex: Júlia"
                    />
                  </Field>
                  <Field label="E-mail">
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(event) => setFormData({ ...formData, email: event.target.value })}
                      className="w-full rounded-xl border border-[#E8D5C4] px-3 py-2.5 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 sm:px-4 sm:text-base"
                      placeholder="email@gmail.com"
                    />
                  </Field>
                  <Field label={editingUser ? 'Nova senha (opcional)' : 'Senha'}>
                    <input
                      type="password"
                      value={formData.password ?? ''}
                      onChange={(event) => setFormData({ ...formData, password: event.target.value })}
                      className="w-full rounded-xl border border-[#E8D5C4] px-3 py-2.5 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 sm:px-4 sm:text-base"
                      placeholder={editingUser ? 'Deixe vazio para manter a senha atual' : 'Crie uma senha'}
                    />
                  </Field>
                  <Field label="Telefone (opcional)">
                    <input
                      value={formData.phone ?? ''}
                      onChange={(event) => setFormData({ ...formData, phone: event.target.value })}
                      className="w-full rounded-xl border border-[#E8D5C4] px-3 py-2.5 text-sm text-[#2D1A1A] placeholder:text-[#5C3A3A]/35 focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/30 sm:px-4 sm:text-base"
                      placeholder="83999999999"
                    />
                  </Field>
                </div>
              </section>

              <section className="rounded-2xl border border-[#E8D5C4] bg-white p-4 sm:p-5">
                <SectionTitle
                  title="Permissões e papel"
                  description="Escolha o que essa pessoa poderá fazer dentro do painel e se aparecerá como profissional para os agendamentos."
                />

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  <ToggleBox
                    checked={formData.isAdmin}
                    title="Administrador"
                    description="Vê e controla todo o painel, inclusive usuários, aparência, segurança e agenda."
                    onChange={(checked) => setFormData({ ...formData, isAdmin: checked })}
                  />
                  <ToggleBox
                    checked={formData.isEmployee}
                    title="Funcionário"
                    description="Aparece como profissional para serviços, horários e agendamentos do cliente."
                    onChange={(checked) => setFormData({ ...formData, isEmployee: checked })}
                  />
                  <ToggleBox
                    checked={formData.active}
                    title="Ativo"
                    description="Pode acessar o painel normalmente. Se desligado, perde o acesso."
                    onChange={(checked) => setFormData({ ...formData, active: checked })}
                  />
                </div>

                <div className="mt-4 rounded-2xl border border-[#E8D5C4] bg-[#FFF8F2] p-4 text-sm text-[#5C3A3A]/75">
                  <strong className="text-[#2D1A1A]">Regra importante:</strong> se a pessoa for admin, ela vê tudo.
                  Marcar como funcionário serve apenas para fazer esse usuário aparecer como profissional na agenda,
                  nos serviços e nos agendamentos.
                </div>
              </section>
            </div>

            <div className="sticky bottom-0 mt-6 border-t border-[#E8D5C4] bg-[#FFFDFC] pt-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={saving}
                  className="w-full rounded-xl border border-[#E8D5C4] py-3 text-sm font-semibold text-[#5C3A3A] transition hover:bg-[#F9F1F5] disabled:opacity-60 sm:flex-1 sm:text-base"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-[#9B4D6B] py-3 text-sm font-semibold text-white transition hover:bg-[#7C3254] disabled:opacity-60 sm:flex-1 sm:text-base"
                >
                  {saving ? 'Salvando...' : editingUser ? 'Salvar alterações' : 'Criar usuário'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </AdminModalOverlay>
  );
}

function SectionTitle({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h4 className="text-base font-bold text-[#2D1A1A] sm:text-lg">{title}</h4>
      <p className="mt-1 text-sm text-[#5C3A3A]/65">{description}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-[#2D1A1A]">{label}</span>
      {children}
    </label>
  );
}

function ToggleBox({ checked, title, description, onChange }: { checked: boolean; title: string; description: string; onChange: (checked: boolean) => void }) {
  return (
    <label className={`cursor-pointer rounded-2xl border p-4 transition ${checked ? 'border-[#9B4D6B] bg-[#F9F1F5]' : 'border-[#E8D5C4] bg-white hover:bg-[#FFFDFB]'}`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="sr-only" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold text-[#2D1A1A]">{title}</p>
          <p className="mt-1 text-xs leading-5 text-[#5C3A3A]/60">{description}</p>
        </div>
        <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${checked ? 'border-[#9B4D6B] bg-[#9B4D6B]' : 'border-[#E8D5C4]'}`}>
          {checked && <CheckCircle className="h-4 w-4 text-white" />}
        </div>
      </div>
    </label>
  );
}
