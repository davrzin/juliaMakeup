import { useEffect, useState, type ReactNode } from 'react';
import { CalendarClock, Info, ShieldCheck, UserCheck, X } from 'lucide-react';

type LegalModalType = 'privacy' | 'terms';

interface LegalModalProps {
  type: LegalModalType;
  onClose: () => void;
}

const CLOSE_ANIMATION_MS = 280;

export function LegalModal({ type, onClose }: LegalModalProps) {
  const isPrivacy = type === 'privacy';
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      setIsVisible(true);
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestClose = () => {
    if (!isVisible) return;

    setIsVisible(false);

    window.setTimeout(() => {
      onClose();
    }, CLOSE_ANIMATION_MS);
  };

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#1A0D12]/70 backdrop-blur-sm transition-opacity duration-[280ms] ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={requestClose}
      onWheel={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onTouchMove={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div
        className={`w-full max-w-3xl max-h-[88svh] bg-white rounded-3xl shadow-2xl border border-[#E8D5C4] overflow-hidden flex flex-col transform-gpu transition-all duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-[0.96] translate-y-4'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="shrink-0 px-5 sm:px-7 py-5 border-b border-[#E8D5C4] flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] tracking-[0.28em] uppercase text-[#C9A84C] font-semibold mb-2">
              JuMakeup
            </p>

            <h2 className="text-xl sm:text-2xl font-bold text-[#2D1A1A]">
              {isPrivacy ? 'Política de Privacidade' : 'Termos de Agendamento'}
            </h2>

            <p className="text-sm text-[#5C3A3A]/65 mt-1">
              {isPrivacy
                ? 'Como seus dados são usados no processo de agendamento.'
                : 'Informações importantes sobre confirmação, cancelamento e atraso.'}
            </p>
          </div>

          <button
            type="button"
            onClick={requestClose}
            className="p-2 rounded-xl text-[#5C3A3A] hover:bg-[#F9F1F5] transition-colors"
            aria-label="Fechar"
          >
            <X size={22} />
          </button>
        </div>

        <div
          className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 overscroll-contain"
          onWheel={(event) => event.stopPropagation()}
          onTouchMove={(event) => event.stopPropagation()}
        >
          {isPrivacy ? <PrivacyContent /> : <TermsContent />}
        </div>

        <div className="shrink-0 px-5 sm:px-7 py-4 border-t border-[#E8D5C4] bg-[#FFFDFB]">
          <button
            type="button"
            onClick={requestClose}
            className="w-full py-3 rounded-xl bg-[#9B4D6B] hover:bg-[#7C3254] text-white font-semibold transition-colors"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}

function PrivacyContent() {
  return (
    <div className="space-y-5 text-[#5C3A3A]">
      <InfoCard icon={<ShieldCheck className="w-5 h-5" />} title="Resumo simples">
        A JuMakeup utiliza seus dados apenas para identificar seu cadastro,
        confirmar seu agendamento, enviar códigos de acesso e entrar em contato
        sobre o atendimento.
      </InfoCard>

      <Section title="1. Dados que podemos coletar">
        <p>
          Podemos coletar nome, e-mail, telefone, data de nascimento, endereço
          opcional, observações informadas por você e informações dos seus
          agendamentos, como serviço escolhido, data e horário.
        </p>
      </Section>

      <Section title="2. Por que usamos esses dados">
        <p>
          Os dados são usados para criar sua conta de cliente, permitir o acesso
          por código enviado ao e-mail, registrar agendamentos, enviar lembretes
          e facilitar o contato pelo WhatsApp quando necessário.
        </p>
      </Section>

      <Section title="3. Código por e-mail e lembretes">
        <p>
          O e-mail informado pode receber códigos de verificação e lembretes de
          agendamento. Esses envios ajudam a proteger o acesso e reduzir
          esquecimentos de horário.
        </p>
      </Section>

      <Section title="4. Compartilhamento de dados">
        <p>
          Seus dados não são vendidos. Eles podem ser usados apenas dentro das
          ferramentas necessárias para funcionamento do agendamento, como banco
          de dados, envio de e-mail e contato pelo WhatsApp.
        </p>
      </Section>

      <Section title="5. Segurança">
        <p>
          O acesso administrativo é restrito e protegido por login. Mesmo assim,
          evite compartilhar códigos de acesso recebidos por e-mail com outras
          pessoas.
        </p>
      </Section>

      <Section title="6. Solicitação de alteração ou remoção">
        <p>
          Caso queira corrigir seus dados ou solicitar remoção do cadastro, entre
          em contato pelo WhatsApp ou e-mail da JuMakeup.
        </p>
      </Section>

      <p className="text-xs text-[#5C3A3A]/50 pt-2">
        Última atualização: maio de 2026.
      </p>
    </div>
  );
}

function TermsContent() {
  return (
    <div className="space-y-5 text-[#5C3A3A]">
      <InfoCard icon={<CalendarClock className="w-5 h-5" />} title="Resumo simples">
        O agendamento pelo site registra sua solicitação de horário. Para evitar
        desencontros, recomendamos confirmar pelo WhatsApp após finalizar.
      </InfoCard>

      <Section title="1. Confirmação do agendamento">
        <p>
          Após escolher serviço, data e horário, o sistema cria seu agendamento.
          Em seguida, uma conversa no WhatsApp pode ser aberta para confirmar o
          atendimento com a JuMakeup.
        </p>
      </Section>

      <Section title="2. Lembrete automático">
        <p>
          Quando possível, o sistema pode enviar um lembrete por e-mail próximo
          ao horário marcado. Mesmo com o lembrete, a cliente continua
          responsável por acompanhar seu horário.
        </p>
      </Section>

      <Section title="3. Cancelamento">
        <p>
          Caso não possa comparecer, avise com antecedência pelo WhatsApp. Isso
          ajuda a liberar o horário para outra cliente e evita marcações
          pendentes.
        </p>
      </Section>

      <Section title="4. Atrasos">
        <p>
          Em caso de atraso, entre em contato o quanto antes. Dependendo da
          agenda do dia, atrasos grandes podem exigir remarcação do atendimento.
        </p>
      </Section>

      <Section title="5. Não comparecimento">
        <p>
          Se o horário passar e a cliente não comparecer ou não responder, o
          agendamento poderá ser marcado como “não compareceu” no painel
          administrativo.
        </p>
      </Section>

      <Section title="6. Pagamento">
        <p>
          O pagamento é tratado após o serviço. No sistema, um agendamento só é
          considerado pago quando for concluído pela administração.
        </p>
      </Section>

      <InfoCard icon={<UserCheck className="w-5 h-5" />} title="Dica importante">
        Antes de finalizar, confira se seu nome, e-mail, telefone, serviço, data
        e horário estão corretos.
      </InfoCard>

      <p className="text-xs text-[#5C3A3A]/50 pt-2">
        Última atualização: maio de 2026.
      </p>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="text-base font-bold text-[#2D1A1A] mb-2">
        {title}
      </h3>

      <div className="text-sm leading-relaxed text-[#5C3A3A]/75">
        {children}
      </div>
    </section>
  );
}

function InfoCard({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#E8D5C4] bg-[#F9F1F5] p-4">
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-10 h-10 rounded-xl bg-white text-[#9B4D6B] border border-[#E8D5C4] flex items-center justify-center">
          {icon}
        </div>

        <div>
          <h3 className="font-bold text-[#2D1A1A] mb-1">
            {title}
          </h3>

          <p className="text-sm leading-relaxed text-[#5C3A3A]/75">
            {children}
          </p>
        </div>
      </div>
    </div>
  );
}
