import { useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Mail, Phone, Shield, UserPlus } from 'lucide-react';
import { clients, otp, type ClientRecord } from '../../../utils/api';

interface PhoneVerificationProps {
  onVerified: (client: ClientRecord) => void;
}

export function PhoneVerification({ onVerified }: PhoneVerificationProps) {
  const [step, setStep] = useState<'email' | 'code' | 'complete'>('email');
  const [email, setEmail] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [devCode, setDevCode] = useState('');

  const latestEmailRequestRef = useRef('');

  const getErrorMessage = (error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback;

  const isValidEmail = (value: string) => {
    return /\S+@\S+\.\S+/.test(value.trim());
  };

  const isInvalidClientName = (clientName?: string) => {
    if (!clientName) return true;

    const normalizedName = clientName.trim().toLowerCase();

    return normalizedName === '' || normalizedName === 'cliente';
  };

  const sendCodeToEmail = async (
    targetEmail: string,
    options?: { showSuccessMessage?: boolean },
  ) => {
    latestEmailRequestRef.current = targetEmail;
    setSendingCode(true);
    setError('');
    setInfoMessage('');
    setDevCode('');

    try {
      const response = await otp.send(targetEmail);

      if (latestEmailRequestRef.current !== targetEmail) {
        return;
      }

      setDevCode(response.devCode ?? '');

      if (options?.showSuccessMessage) {
        setInfoMessage('Novo código enviado. Confira seu e-mail.');
      }
    } catch (err: unknown) {
      if (latestEmailRequestRef.current !== targetEmail) {
        return;
      }

      setError(
        getErrorMessage(
          err,
          'Não foi possível enviar o código. Confira o e-mail e tente reenviar.',
        ),
      );
    } finally {
      if (latestEmailRequestRef.current === targetEmail) {
        setSendingCode(false);
      }
    }
  };

  const handleSendCode = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!isValidEmail(email)) {
      setError('Digite um e-mail válido');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    setVerifiedEmail(normalizedEmail);
    setCode('');
    setDevCode('');
    setStep('code');

    void sendCodeToEmail(normalizedEmail);
  };

  const handleResendCode = async () => {
    if (!verifiedEmail || resendingCode || loading) return;

    setResendingCode(true);

    try {
      await sendCodeToEmail(verifiedEmail, { showSuccessMessage: true });
    } finally {
      setResendingCode(false);
    }
  };

  const handleVerifyCode = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (code.length !== 6) {
      setError('Digite o código de 6 dígitos');
      return;
    }

    setLoading(true);

    try {
      const response = await otp.verify(verifiedEmail, code);

      if (response.clientExists && response.clientId) {
        const existingClient = await clients.get(String(response.clientId));

        if (isInvalidClientName(existingClient.name) || !existingClient.phone) {
          setName(existingClient.name || '');
          setPhone(existingClient.phone || '');
          setStep('complete');
          return;
        }

        onVerified(existingClient);
        return;
      }

      setName('');
      setPhone('');
      setStep('complete');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Código inválido ou expirado'));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRegistration = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (!name.trim() || name.trim().length < 2) {
      setError('Digite seu nome completo');
      return;
    }

    const cleanPhone = phone.replace(/\D/g, '');

    if (cleanPhone.length < 10) {
      setError('Digite um telefone válido com DDD');
      return;
    }

    setLoading(true);

    try {
      const client = await clients.create({
        name: name.trim(),
        phone: cleanPhone,
        phoneVerified: false,
        email: verifiedEmail,
        emailVerified: true,
      });

      onVerified(client);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Erro ao finalizar cadastro'));
    } finally {
      setLoading(false);
    }
  };

  const handleChangeEmail = () => {
    latestEmailRequestRef.current = '';
    setStep('email');
    setCode('');
    setError('');
    setInfoMessage('');
    setDevCode('');
    setSendingCode(false);
    setResendingCode(false);
  };

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[#F9F1F5] rounded-full mb-4 border border-[#E8D5C4]">
            <Shield className="text-[#9B4D6B]" size={30} />
          </div>

          <p className="text-[11px] tracking-[0.28em] uppercase text-[#C9A84C] font-medium mb-2">
            JuMakeup
          </p>

          <h2 className="text-2xl font-semibold text-[#2D1A1A] mb-2">
            Verificação de Segurança
          </h2>

          <p className="text-sm sm:text-base text-[#5C3A3A]/65 leading-relaxed">
            {step === 'email' && 'Digite seu e-mail para receber o código de verificação'}
            {step === 'code' && 'Digite o código enviado para seu e-mail'}
            {step === 'complete' && 'Agora informe seus dados para continuar'}
          </p>
        </div>

        {step === 'email' && (
          <form onSubmit={handleSendCode} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-2 text-[#2D1A1A]">
                E-mail
              </label>

              <div className="relative">
                <Mail
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55"
                  size={20}
                />

                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                    setInfoMessage('');
                  }}
                  placeholder="seuemail@exemplo.com"
                  className="w-full pl-11 sm:pl-12 pr-3 sm:pr-4 py-3 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/35 focus:border-[#9B4D6B] text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                  required
                />
              </div>

              <p className="text-xs text-[#5C3A3A]/55 mt-2">
                Você receberá um código para acessar sua área de agendamento.
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              Enviar Código
              <ArrowRight size={18} />
            </button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={handleVerifyCode} className="space-y-4">
            <div className="p-3 bg-[#F9F1F5] border border-[#E8D5C4] text-[#5C3A3A] rounded-xl text-sm">
              Código enviado para: <strong>{verifiedEmail}</strong>
            </div>

            {infoMessage && (
              <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] rounded-xl text-sm">
                {infoMessage}
              </div>
            )}

            {devCode && (
              <div className="p-3 sm:p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                <p className="text-sm font-medium text-yellow-800 mb-1">
                  MODO DESENVOLVIMENTO
                </p>
                <p className="text-xs text-yellow-700">
                  Código enviado: <strong>{devCode}</strong>
                </p>
              </div>
            )}

            <div>
              <label htmlFor="code" className="block text-sm font-medium mb-2 text-[#2D1A1A]">
                Código de Verificação
              </label>

              <input
                id="code"
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                  setInfoMessage('');
                }}
                placeholder="000000"
                className="w-full px-3 sm:px-4 py-3 text-center text-xl sm:text-2xl font-bold border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/35 focus:border-[#9B4D6B] tracking-widest text-[#2D1A1A]"
                maxLength={6}
                required
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] disabled:bg-[#9B4D6B]/45 transition-colors"
            >
              {loading ? 'Verificando...' : 'Verificar Código'}
            </button>

            <button
              type="button"
              onClick={handleResendCode}
              disabled={resendingCode || loading || sendingCode}
              className="w-full py-2 text-[#9B4D6B] hover:text-[#7C3254] disabled:text-[#5C3A3A]/40 text-sm font-medium"
            >
              {resendingCode || sendingCode ? 'Reenviando código...' : 'Reenviar código'}
            </button>

            <button
              type="button"
              onClick={handleChangeEmail}
              className="w-full py-2 text-[#5C3A3A]/70 hover:text-[#9B4D6B] text-sm"
            >
              Alterar e-mail
            </button>
          </form>
        )}

        {step === 'complete' && (
          <form onSubmit={handleCompleteRegistration} className="space-y-4">
            <div className="p-3 bg-[#F9F1F5] border border-[#E8D5C4] text-[#5C3A3A] rounded-xl text-sm">
              E-mail verificado: <strong>{verifiedEmail}</strong>
            </div>

            <div>
              <label htmlFor="name" className="block text-sm font-medium mb-2 text-[#2D1A1A]">
                Nome completo
              </label>

              <div className="relative">
                <UserPlus
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55"
                  size={20}
                />

                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Digite seu nome completo"
                  className="w-full pl-11 sm:pl-12 pr-3 sm:pr-4 py-3 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/35 focus:border-[#9B4D6B] text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-medium mb-2 text-[#2D1A1A]">
                Telefone / WhatsApp
              </label>

              <div className="relative">
                <Phone
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B4D6B]/55"
                  size={20}
                />

                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="83999999999"
                  className="w-full pl-11 sm:pl-12 pr-3 sm:pr-4 py-3 text-sm sm:text-base border border-[#E8D5C4] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9B4D6B]/35 focus:border-[#9B4D6B] text-[#2D1A1A] placeholder:text-[#5C3A3A]/35"
                  required
                />
              </div>

              <p className="text-xs text-[#5C3A3A]/55 mt-2">
                Após o agendamento, você será direcionado ao WhatsApp para confirmar o atendimento.
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#9B4D6B] text-white text-sm sm:text-base font-semibold rounded-xl hover:bg-[#7C3254] disabled:bg-[#9B4D6B]/45 transition-colors flex items-center justify-center gap-2"
            >
              {loading ? 'Salvando...' : 'Entrar'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
