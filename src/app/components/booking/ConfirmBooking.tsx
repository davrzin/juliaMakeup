import { useEffect, useState } from 'react';
import { Calendar, Clock, User, Check, X, Sparkles, AlertCircle, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { bookingConfirmation, type BookingConfirmView } from '../../../utils/api';

interface ConfirmBookingProps {
  token: string;
}

type Phase = 'loading' | 'ready' | 'confirmed' | 'cancelled' | 'error';

// Número do estúdio para a opção "preciso de ajuda" (mesmo do rodapé do site).
const STUDIO_WHATSAPP = '5583988308259';

export function ConfirmBooking({ token }: ConfirmBookingProps) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [booking, setBooking] = useState<BookingConfirmView | null>(null);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [askCancel, setAskCancel] = useState(false);

  useEffect(() => {
    let active = true;

    bookingConfirmation
      .get(token)
      .then((data) => {
        if (!active) return;
        setBooking(data);
        if (data.status === 'cancelled') {
          setPhase('cancelled');
        } else if (data.attendanceStatus === 'confirmed') {
          setPhase('confirmed');
        } else {
          setPhase('ready');
        }
      })
      .catch((error) => {
        if (!active) return;
        setMessage(error?.message || 'Não foi possível carregar este agendamento.');
        setPhase('error');
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const res = await bookingConfirmation.confirm(token);
      setMessage(res.message);
      setPhase('confirmed');
    } catch (error: any) {
      setMessage(error?.message || 'Não foi possível confirmar agora.');
      setPhase('error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    setSubmitting(true);
    try {
      const res = await bookingConfirmation.cancel(token);
      setMessage(res.message);
      setPhase('cancelled');
    } catch (error: any) {
      setMessage(error?.message || 'Não foi possível cancelar agora.');
      setPhase('error');
    } finally {
      setSubmitting(false);
      setAskCancel(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#F9F1F5] to-[#F3E4EC] flex items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-md"
      >
        {/* Marca */}
        <div className="text-center mb-7">
          <div className="font-serif italic text-3xl font-normal text-[#2D1A1A] tracking-wide">
            JuMakeup
          </div>
          <div className="text-[9px] tracking-[0.35em] uppercase text-[#C9A84C] font-light mt-0.5">
            Studio de Beleza
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-xl shadow-[#9B4D6B]/10 border border-[#E8D5C4]/60 overflow-hidden">
          {/* Loading */}
          {phase === 'loading' && (
            <div className="flex flex-col items-center justify-center gap-3 py-20 text-[#9B4D6B]">
              <Loader2 className="animate-spin" size={32} />
              <p className="text-sm text-[#5C3A3A]/70 font-light">Carregando seu agendamento...</p>
            </div>
          )}

          {/* Erro / link inválido */}
          {phase === 'error' && (
            <div className="flex flex-col items-center text-center gap-4 px-7 py-14">
              <div className="w-14 h-14 rounded-full bg-[#9B4D6B]/10 flex items-center justify-center">
                <AlertCircle className="text-[#9B4D6B]" size={28} />
              </div>
              <h1 className="font-serif text-2xl text-[#2D1A1A]">Ops!</h1>
              <p className="text-sm text-[#5C3A3A]/75 font-light leading-relaxed">{message}</p>
              <a
                href={`https://wa.me/${STUDIO_WHATSAPP}`}
                className="mt-2 text-sm font-medium text-[#9B4D6B] hover:text-[#7C3254] underline underline-offset-4"
              >
                Falar no WhatsApp
              </a>
            </div>
          )}

          {/* Detalhes + ações */}
          {(phase === 'ready' || phase === 'confirmed' || phase === 'cancelled') && booking && (
            <>
              {/* Cabeçalho de status */}
              <div
                className={`px-7 pt-8 pb-6 text-center ${
                  phase === 'confirmed'
                    ? 'bg-[#EAF6EE]'
                    : phase === 'cancelled'
                      ? 'bg-[#F7ECEF]'
                      : 'bg-[#FBF3F7]'
                }`}
              >
                {phase === 'confirmed' && (
                  <div className="w-14 h-14 rounded-full bg-[#1f9d57] flex items-center justify-center mx-auto mb-3">
                    <Check className="text-white" size={28} strokeWidth={2.5} />
                  </div>
                )}
                {phase === 'cancelled' && (
                  <div className="w-14 h-14 rounded-full bg-[#9B4D6B] flex items-center justify-center mx-auto mb-3">
                    <X className="text-white" size={28} strokeWidth={2.5} />
                  </div>
                )}
                {phase === 'ready' && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#C9A84C]/15 border border-[#C9A84C]/40 rounded-full text-[#9B7d2e] mb-3">
                    <Sparkles size={12} className="text-[#C9A84C]" fill="currentColor" />
                    <span className="text-[10px] font-light tracking-[0.18em] uppercase">Seu agendamento</span>
                  </div>
                )}

                <h1 className="font-serif text-2xl text-[#2D1A1A]">
                  {phase === 'confirmed' && 'Presença confirmada!'}
                  {phase === 'cancelled' && 'Agendamento cancelado'}
                  {phase === 'ready' && `Olá, ${booking.clientFirstName || 'tudo bem'}?`}
                </h1>

                <p className="text-sm text-[#5C3A3A]/75 font-light mt-2 leading-relaxed">
                  {phase === 'ready' && 'Confirme sua presença ou, se precisar, cancele o atendimento abaixo.'}
                  {phase === 'confirmed' && (message || 'Te esperamos no horário marcado.')}
                  {phase === 'cancelled' && (message || 'Este agendamento foi cancelado.')}
                </p>
              </div>

              {/* Detalhes do atendimento */}
              <div className="px-7 py-6">
                <div className="rounded-2xl border border-[#E8D5C4] bg-[#FCF8FA] p-5 space-y-3">
                  <p className="text-[11px] font-semibold text-[#9B4D6B] uppercase tracking-[0.12em]">
                    Detalhes do atendimento
                  </p>

                  <div className="flex items-center gap-3 text-[#2D1A1A]">
                    <Sparkles size={16} className="text-[#C9A84C] shrink-0" />
                    <span className="text-[15px]">{booking.serviceName}</span>
                  </div>

                  <div className="flex items-center gap-3 text-[#2D1A1A]">
                    <Calendar size={16} className="text-[#9B4D6B] shrink-0" />
                    <span className="text-[15px]">{booking.dateLabel}</span>
                  </div>

                  <div className="flex items-center gap-3 text-[#2D1A1A]">
                    <Clock size={16} className="text-[#9B4D6B] shrink-0" />
                    <span className="text-[15px]">
                      {booking.time} às {booking.endTime}
                    </span>
                  </div>

                  {booking.professionalName && (
                    <div className="flex items-center gap-3 text-[#2D1A1A]">
                      <User size={16} className="text-[#9B4D6B] shrink-0" />
                      <span className="text-[15px]">{booking.professionalName}</span>
                    </div>
                  )}
                </div>

                {/* Ações (só quando ainda dá pra agir) */}
                {phase === 'ready' && !askCancel && (
                  <div className="mt-6 space-y-3">
                    <button
                      onClick={handleConfirm}
                      disabled={submitting}
                      className="w-full py-3.5 rounded-full bg-[#1f9d57] hover:bg-[#178048] text-white text-sm font-semibold tracking-wide transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {submitting ? <Loader2 className="animate-spin" size={18} /> : <Check size={18} />}
                      Confirmar presença
                    </button>

                    <button
                      onClick={() => setAskCancel(true)}
                      disabled={submitting}
                      className="w-full py-3 rounded-full bg-white border border-[#E8D5C4] text-[#5C3A3A] text-sm font-light hover:bg-[#F9F1F5] transition-colors disabled:opacity-60"
                    >
                      Preciso cancelar
                    </button>
                  </div>
                )}

                {/* Confirmação do cancelamento */}
                {phase === 'ready' && askCancel && (
                  <div className="mt-6 rounded-2xl border border-[#9B4D6B]/25 bg-[#FBF3F7] p-5">
                    <p className="text-sm text-[#2D1A1A] font-medium mb-1">Cancelar este agendamento?</p>
                    <p className="text-xs text-[#5C3A3A]/70 font-light mb-4 leading-relaxed">
                      O horário ficará livre para outra pessoa. Essa ação não pode ser desfeita por aqui.
                    </p>
                    <div className="flex gap-3">
                      <button
                        onClick={handleCancel}
                        disabled={submitting}
                        className="flex-1 py-2.5 rounded-full bg-[#9B4D6B] hover:bg-[#7C3254] text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        {submitting ? <Loader2 className="animate-spin" size={16} /> : null}
                        Sim, cancelar
                      </button>
                      <button
                        onClick={() => setAskCancel(false)}
                        disabled={submitting}
                        className="flex-1 py-2.5 rounded-full bg-white border border-[#E8D5C4] text-[#5C3A3A] text-sm font-light hover:bg-white/70 transition-colors disabled:opacity-60"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                )}

                {/* Ajuda quando já confirmado/cancelado */}
                {(phase === 'confirmed' || phase === 'cancelled') && (
                  <a
                    href={`https://wa.me/${STUDIO_WHATSAPP}`}
                    className="mt-6 block text-center text-sm font-medium text-[#9B4D6B] hover:text-[#7C3254] underline underline-offset-4"
                  >
                    Falar no WhatsApp
                  </a>
                )}
              </div>
            </>
          )}
        </div>

        <p className="text-center text-[11px] text-[#5C3A3A]/45 font-light mt-6">
          © {new Date().getFullYear()} JuMakeup • Studio de Beleza
        </p>
      </motion.div>
    </div>
  );
}
