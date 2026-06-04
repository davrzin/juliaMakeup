import { useEffect, useRef, useState } from 'react';
import { LogOut, X } from 'lucide-react';
import { PhoneVerification } from './PhoneVerification';
import { ClientArea } from './ClientArea';
import { clients, type ClientRecord } from '../../../utils/api';

interface BookingWizardProps {
  onClose: () => void;
  preSelectedServiceId?: string;
}

const CLIENT_SESSION_KEY = 'verifiedClientId';
const CLOSE_ANIMATION_MS = 280;

export function BookingWizard({ onClose, preSelectedServiceId }: BookingWizardProps) {
  const [client, setClient] = useState<ClientRecord | null>(null);
  const [loadingClient, setLoadingClient] = useState(true);
  const [isVisible, setIsVisible] = useState(false);
  const closeStartedRef = useRef(false);

  useEffect(() => {
    loadSavedClient();
  }, []);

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
    if (closeStartedRef.current) return;

    closeStartedRef.current = true;
    setIsVisible(false);

    window.setTimeout(() => {
      onClose();
    }, CLOSE_ANIMATION_MS);
  };

  const loadSavedClient = async () => {
    const savedClientId = localStorage.getItem(CLIENT_SESSION_KEY);

    if (!savedClientId) {
      setLoadingClient(false);
      return;
    }

    try {
      const savedClient = await clients.get(savedClientId);
      setClient(savedClient);
    } catch (error: unknown) {
      console.error('Erro ao carregar cliente salvo:', error);
      localStorage.removeItem(CLIENT_SESSION_KEY);
      setClient(null);
    } finally {
      setLoadingClient(false);
    }
  };

  const handleVerified = (verifiedClient: ClientRecord) => {
    localStorage.setItem(CLIENT_SESSION_KEY, verifiedClient.id);
    setClient(verifiedClient);
  };

  const handleClientUpdated = (updatedClient: ClientRecord) => {
    localStorage.setItem(CLIENT_SESSION_KEY, updatedClient.id);
    setClient(updatedClient);
  };

  const handleLogoutClient = () => {
    localStorage.removeItem(CLIENT_SESSION_KEY);
    setClient(null);
  };

  return (
    <div
      className={`fixed inset-0 bg-[#1A0D12]/65 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-hidden overscroll-none transition-opacity duration-[280ms] ease-out ${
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
        className={`bg-white rounded-2xl shadow-2xl w-full max-w-[760px] lg:max-w-[1060px] xl:max-w-[1120px] h-[92svh] max-h-[860px] overflow-hidden flex flex-col border border-[#E8D5C4] transform-gpu transition-all duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-[0.965] translate-y-5'
        }`}
        onClick={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
        onTouchMove={(event) => event.stopPropagation()}
      >
        <div className="shrink-0 bg-white border-b border-[#E8D5C4]/70 px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-3 z-10">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-[#2D1A1A]">
              {client ? 'Área da Cliente' : 'Agendar Horário'}
            </h2>

            <p className="text-xs sm:text-sm text-[#5C3A3A]/60 mt-0.5">
              JuMakeup
            </p>
          </div>

          <div className="flex items-center gap-2">
            {client && (
              <button
                onClick={handleLogoutClient}
                className="px-3 py-2 text-xs sm:text-sm text-[#5C3A3A] hover:text-[#9B4D6B] hover:bg-[#F9F1F5] rounded-lg transition-colors flex items-center gap-1"
                title="Trocar cliente"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">Trocar cliente</span>
              </button>
            )}

            <button
              onClick={requestClose}
              className="p-2 text-[#2D1A1A] hover:bg-[#F9F1F5] rounded-lg transition-colors"
              aria-label="Fechar"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden px-5 sm:px-6 lg:px-8 py-6">
          {loadingClient ? (
            <div className="h-full flex items-center justify-center text-center text-[#5C3A3A]/60">
              Carregando dados da cliente...
            </div>
          ) : !client ? (
            <PhoneVerification onVerified={handleVerified} />
          ) : (
            <ClientArea
              client={client}
              preSelectedServiceId={preSelectedServiceId}
              onClientUpdated={handleClientUpdated}
            />
          )}
        </div>
      </div>
    </div>
  );
}
