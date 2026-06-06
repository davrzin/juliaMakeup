import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { auth } from '../../../utils/api';

interface LoginProps {
  onLogin: () => void;
}

type AdminLoginResponse = {
  access_token?: string;
  token_type?: string;
  requiresOtp?: boolean;
  requires_otp?: boolean;
  email?: string;
  expiresInMinutes?: number;
  expires_in_minutes?: number;
  expiresInSeconds?: number;
  expires_in_seconds?: number;
  devCode?: string | null;
  dev_code?: string | null;
  message?: string;
};

const SAVED_ADMIN_EMAIL_KEY = 'adminLastEmail';
const ADMIN_LOGIN_DRAFT_KEY = 'adminLoginDraft';
const LOGIN_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type LoginStep = 'credentials' | 'otp';

type AdminLoginDraft = {
  email: string;
  step: LoginStep;
  otpExpiresAt: number | null;
};

const readLoginDraft = (): AdminLoginDraft | null => {
  try {
    const rawDraft = sessionStorage.getItem(ADMIN_LOGIN_DRAFT_KEY);

    if (!rawDraft) return null;

    const draft = JSON.parse(rawDraft) as Partial<AdminLoginDraft>;
    const step = draft.step === 'otp' ? 'otp' : 'credentials';
    const otpExpiresAt = typeof draft.otpExpiresAt === 'number' ? draft.otpExpiresAt : null;

    if (step === 'otp' && otpExpiresAt && otpExpiresAt <= Date.now()) {
      sessionStorage.removeItem(ADMIN_LOGIN_DRAFT_KEY);
      return null;
    }

    return {
      email: typeof draft.email === 'string' ? draft.email : '',
      step,
      otpExpiresAt,
    };
  } catch {
    sessionStorage.removeItem(ADMIN_LOGIN_DRAFT_KEY);
    return null;
  }
};

const clearLoginDraft = () => {
  sessionStorage.removeItem(ADMIN_LOGIN_DRAFT_KEY);
};

const formatCountdown = (totalSeconds: number) => {
  const safeSeconds = Math.max(totalSeconds, 0);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};


const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const onlyDigits = (value: string) => value.replace(/\D/g, '').slice(0, 8);

const isCredentialError = (message: string) => {
  const normalized = message.toLowerCase();

  return (
    normalized.includes('credenciais') ||
    normalized.includes('usuário inativo') ||
    normalized.includes('usuario inativo') ||
    normalized.includes('acesso permitido apenas')
  );
};

export function Login({ onLogin }: LoginProps) {
  const [initialDraft] = useState(() => readLoginDraft());
  const [email, setEmail] = useState(() => initialDraft?.email || localStorage.getItem(SAVED_ADMIN_EMAIL_KEY) || '');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpDevCode, setOtpDevCode] = useState<string | null>(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(() => initialDraft?.otpExpiresAt ?? null);
  const [otpCountdownSeconds, setOtpCountdownSeconds] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(() => Boolean(localStorage.getItem(SAVED_ADMIN_EMAIL_KEY)));
  const [step, setStep] = useState<LoginStep>(() => initialDraft?.step ?? 'credentials');
  const [sendingCode, setSendingCode] = useState(false);
  const [validatingOtp, setValidatingOtp] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);

  const canSubmitCredentials =
    normalizedEmail.length > 0 &&
    password.length > 0 &&
    !sendingCode &&
    !validatingOtp;

  const canSubmitOtp =
    normalizedEmail.length > 0 &&
    otpCode.trim().length >= 4 &&
    !validatingOtp;

  const reduceMotion = useReducedMotion();

  const stepMotion = reduceMotion
    ? {
        initial: { opacity: 1, y: 0 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 1, y: 0 },
        transition: { duration: 0 },
      }
    : {
        initial: { opacity: 0, y: 10, filter: 'blur(3px)' },
        animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
        exit: { opacity: 0, y: -8, filter: 'blur(2px)' },
        transition: { duration: 0.22, ease: LOGIN_EASE },
      };

  const headerMotion = reduceMotion
    ? {
        initial: { opacity: 1, y: 0 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 1, y: 0 },
        transition: { duration: 0 },
      }
    : {
        initial: { opacity: 0, y: 6 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -6 },
        transition: { duration: 0.18, ease: LOGIN_EASE },
      };

  useEffect(() => {
    if (step !== 'otp' || !otpExpiresAt) {
      setOtpCountdownSeconds(0);
      return;
    }

    const updateCountdown = () => {
      const seconds = Math.max(Math.ceil((otpExpiresAt - Date.now()) / 1000), 0);
      setOtpCountdownSeconds(seconds);

      if (seconds <= 0) {
        setInfoMessage('O código expirou. Volte e solicite um novo código.');
      }
    };

    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(intervalId);
  }, [otpExpiresAt, step]);

  useEffect(() => {
    if (!normalizedEmail && step === 'credentials') {
      clearLoginDraft();
      return;
    }

    const draft: AdminLoginDraft = {
      email: normalizedEmail,
      step,
      otpExpiresAt: step === 'otp' ? otpExpiresAt : null,
    };

    sessionStorage.setItem(ADMIN_LOGIN_DRAFT_KEY, JSON.stringify(draft));
  }, [normalizedEmail, otpExpiresAt, step]);

  useEffect(() => {
    if (!error) return;

    const timeoutId = window.setTimeout(() => {
      setError('');
    }, 9000);

    return () => window.clearTimeout(timeoutId);
  }, [error]);

  const persistRememberedEmail = () => {
    if (rememberEmail) {
      localStorage.setItem(SAVED_ADMIN_EMAIL_KEY, normalizedEmail);
      return;
    }

    localStorage.removeItem(SAVED_ADMIN_EMAIL_KEY);
  };

  const handleSuccessfulToken = () => {
    persistRememberedEmail();
    setPassword('');
    setOtpCode('');
    setOtpDevCode(null);
    setOtpExpiresAt(null);
    setInfoMessage('');
    clearLoginDraft();
    onLogin();
  };

  const applyOtpResponse = (response: AdminLoginResponse, customMessage?: string) => {
    const expiresInSeconds =
      response.expiresInSeconds ??
      response.expires_in_seconds ??
      (response.expiresInMinutes ?? response.expires_in_minutes ?? 10) * 60;

    setOtpDevCode(response.devCode ?? response.dev_code ?? null);
    setOtpExpiresAt(Date.now() + expiresInSeconds * 1000);
    setInfoMessage(
      customMessage ??
        response.message ??
        'Digite o código enviado para o e-mail.',
    );
    setStep('otp');
  };

  const startLoginRequest = async (
    emailForLogin: string,
    passwordForLogin: string,
    options?: { resend?: boolean },
  ) => {
    if (options?.resend) {
      setResendingCode(true);
    } else {
      setSendingCode(true);
    }

    try {
      const response = (await auth.login(emailForLogin, passwordForLogin)) as AdminLoginResponse;

      if (response.requiresOtp || response.requires_otp) {
        applyOtpResponse(
          response,
          options?.resend
            ? 'Novo código solicitado. Digite assim que chegar no e-mail.'
            : 'Código enviado. Digite assim que chegar no e-mail.',
        );
        return;
      }

      if (response.access_token) {
        handleSuccessfulToken();
        return;
      }

      setError('Não foi possível iniciar o login. Tente novamente.');
    } catch (err: unknown) {
      const message = getErrorMessage(err, 'Erro ao fazer login. Verifique os dados e tente novamente.');

      if (isCredentialError(message)) {
        setStep('credentials');
        setPassword('');
        setOtpCode('');
        setOtpDevCode(null);
        setOtpExpiresAt(null);
      }

      setError(message);
    } finally {
      if (options?.resend) {
        setResendingCode(false);
      } else {
        setSendingCode(false);
      }
    }
  };

  const handleCredentialsSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!canSubmitCredentials) return;

    const emailForLogin = normalizedEmail;
    const passwordForLogin = password;

    setError('');
    setInfoMessage('');
    setOtpCode('');
    setOtpDevCode(null);
    setOtpExpiresAt(null);

    void startLoginRequest(emailForLogin, passwordForLogin);
  };

  const handleOtpSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!canSubmitOtp) return;

    setError('');
    setInfoMessage('');
    setValidatingOtp(true);

    try {
      const response = (await auth.verifyLoginOtp(
        normalizedEmail,
        password || undefined,
        otpCode.trim(),
      )) as AdminLoginResponse;

      if (response.access_token) {
        handleSuccessfulToken();
        return;
      }

      setError('Código validado, mas o token não foi retornado. Tente novamente.');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Código inválido ou expirado. Tente novamente.'));
      setOtpCode('');
    } finally {
      setValidatingOtp(false);
    }
  };

  const handleResendCode = () => {
    if (!normalizedEmail || !password || resendingCode || sendingCode) return;

    setError('');
    setInfoMessage('Novo código solicitado. Digite assim que chegar no e-mail.');
    setOtpDevCode(null);
    setOtpExpiresAt(null);

    void startLoginRequest(normalizedEmail, password, { resend: true });
  };

  const handleBackToCredentials = () => {
    setStep('credentials');
    setOtpCode('');
    setOtpDevCode(null);
    setOtpExpiresAt(null);
    setInfoMessage('');
    setError('');
  };

  return (
    <div className="min-h-[100svh] bg-[#1A0D12] flex items-center justify-center px-4 py-8 overflow-x-hidden relative">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#9B4D6B33,transparent_36%),radial-gradient(circle_at_bottom,#C9A84C22,transparent_34%)]" />
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/5 to-transparent" />

      <AnimatePresence>
        {error ? (
          <motion.div
            key="login-error-toast"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -12, scale: 0.98 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: LOGIN_EASE }}
            className="fixed right-4 top-4 z-50 max-w-[calc(100vw-2rem)] sm:max-w-sm rounded-2xl border border-[#FECACA] bg-[#FFF1F2] px-4 py-3 text-sm text-[#BE123C] shadow-2xl shadow-black/20 backdrop-blur-md"
            role="alert"
            aria-live="assertive"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Não foi possível continuar</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#BE123C]/85">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError('')}
                className="-mr-1 rounded-full px-2 py-0.5 text-base leading-none text-[#BE123C]/70 transition hover:bg-[#BE123C]/10 hover:text-[#BE123C]"
                aria-label="Fechar aviso"
              >
                ×
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="relative w-full max-w-md">
        <div className="text-center mb-7 sm:mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#F9F1F5] rounded-full mb-5 border border-[#E8D5C4] shadow-lg shadow-black/20">
            <Shield className="text-[#9B4D6B] w-8 h-8" />
          </div>

          <div className="font-serif italic text-3xl sm:text-4xl font-normal text-white tracking-wide">
            JuMakeup
          </div>

          <div className="text-[9px] sm:text-[10px] tracking-[0.35em] uppercase text-[#C9A84C] font-light mt-1 mb-6">
            Painel Admin
          </div>

          <div className="min-h-[68px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} {...headerMotion}>
                <h1 className="text-xl sm:text-2xl font-semibold text-white mb-2">
                  {step === 'credentials' ? 'Acesso Administrativo' : 'Verificação em duas etapas'}
                </h1>

                <p className="text-sm sm:text-base text-white/55">
                  {step === 'credentials'
                    ? 'Faça login para gerenciar agendamentos, clientes e conteúdos.'
                    : 'Digite o código enviado para o e-mail do administrador.'}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <motion.div
          layout
          transition={{ layout: { duration: reduceMotion ? 0 : 0.24, ease: LOGIN_EASE } }}
          className="bg-white rounded-3xl shadow-2xl p-5 sm:p-8 border border-[#E8D5C4] overflow-hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            {step === 'credentials' ? (
              <motion.form
                key="credentials"
                onSubmit={handleCredentialsSubmit}
                className="space-y-5 sm:space-y-6"
                {...stepMotion}
              >
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium mb-2 text-[#2D1A1A]"
                >
                  E-mail
                </label>

                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-5 h-5" />

                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                    placeholder="admin@jumakeup.com"
                    autoComplete="username"
                    inputMode="email"
                    className="w-full pl-11 sm:pl-12 pr-3 sm:pr-4 py-2.5 sm:py-3 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/35 focus:border-[#9B4D6B] text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-[#2D1A1A]"
                  >
                    Senha
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="text-xs font-semibold text-[#9B4D6B] hover:text-[#7C3254]"
                  >
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>

                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-5 h-5" />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full pl-11 sm:pl-12 pr-12 sm:pr-14 py-2.5 sm:py-3 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/35 focus:border-[#9B4D6B] text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                    required
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#9B4D6B]/65 hover:text-[#9B4D6B]"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-3 text-sm text-[#5C3A3A] cursor-pointer select-none">
                <input
                  name="rememberAdminEmail"
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#9B4D6B]"
                />

                <span>
                  Lembrar meu e-mail neste computador
                </span>
              </label>

              <button
                type="submit"
                disabled={!canSubmitCredentials}
                className="w-full py-2.5 sm:py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] disabled:bg-[#9B4D6B]/45 disabled:cursor-not-allowed transition-all shadow-sm disabled:shadow-none"
              >
                {sendingCode ? 'Verificando acesso...' : 'Continuar'}
              </button>

              </motion.form>
            ) : (
              <motion.form
                key="otp"
                onSubmit={handleOtpSubmit}
                className="space-y-5 sm:space-y-6"
                {...stepMotion}
              >
              <div className="rounded-2xl border border-[#E8D5C4] bg-[#FFFDFB] p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F9F1F5] text-[#9B4D6B] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#2D1A1A]">
                      Verifique seu e-mail
                    </p>

                    <p className="text-xs text-[#5C3A3A]/65 mt-1 leading-relaxed">
                      Digite o código recebido em <strong>{normalizedEmail}</strong>.
                      {otpCountdownSeconds > 0
                        ? ` Ele expira em ${formatCountdown(otpCountdownSeconds)}.`
                        : ' Se ele expirar, volte e solicite outro código.'}
                    </p>
                  </div>
                </div>
              </div>

              {infoMessage && (
                <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] rounded-xl text-xs sm:text-sm">
                  {infoMessage}
                </div>
              )}

              {!password && (
                <div className="p-3 bg-[#FFF8E6] border border-[#EFD991] text-[#8A6517] rounded-xl text-xs sm:text-sm">
                  Você pode validar o código sem digitar a senha de novo. Para reenviar, volte e informe a senha novamente.
                </div>
              )}

              {otpDevCode && (
                <div className="p-3 bg-[#FFF8E6] border border-[#EFD991] text-[#8A6517] rounded-xl text-xs sm:text-sm">
                  Código de teste: <strong className="tracking-[0.2em]">{otpDevCode}</strong>
                </div>
              )}

              <div>
                <label
                  htmlFor="otpCode"
                  className="block text-sm font-medium mb-2 text-[#2D1A1A]"
                >
                  Código de verificação
                </label>

                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55 w-5 h-5" />

                  <input
                    id="otpCode"
                    type="text"
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(onlyDigits(e.target.value));
                      setError('');
                    }}
                    placeholder="000000"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    className="w-full pl-11 sm:pl-12 pr-3 sm:pr-4 py-2.5 sm:py-3 text-center text-lg tracking-[0.35em] border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/35 focus:border-[#9B4D6B] text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!canSubmitOtp}
                className="w-full py-2.5 sm:py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] disabled:bg-[#9B4D6B]/45 disabled:cursor-not-allowed transition-colors shadow-sm"
              >
                {validatingOtp ? 'Validando...' : 'Entrar no painel'}
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleBackToCredentials}
                  disabled={validatingOtp}
                  className="w-full py-2.5 border border-[#E8D5C4] text-[#5C3A3A] text-sm font-semibold rounded-xl hover:bg-[#F9F1F5] disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Voltar
                </button>

                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={validatingOtp || sendingCode || resendingCode}
                  className="w-full py-2.5 border border-[#E8D5C4] text-[#9B4D6B] text-sm font-semibold rounded-xl hover:bg-[#F9F1F5] disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${resendingCode ? 'animate-spin' : ''}`} />
                  Reenviar
                </button>
              </div>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>

        <p className="text-center text-white/35 text-xs sm:text-sm mt-5 sm:mt-6">
          Acesso protegido por senha e confirmação por e-mail.
        </p>
      </div>
    </div>
  );
}
