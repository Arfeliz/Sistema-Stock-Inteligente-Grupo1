import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../services/api';

type Step = 'form' | 'sent';

const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const circuitBgRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState<Step>('form');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (circuitBgRef.current) {
        const x = e.clientX / window.innerWidth;
        const y = e.clientY / window.innerHeight;
        circuitBgRef.current.style.transform = `translate(${x * 10}px, ${y * 10}px)`;
      }
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Por favor ingresa tu email o ID de operador.');
      return;
    }
    setIsLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
      setIsLoading(false);
      setStep('sent');
    } catch {
      setIsLoading(false);
      setError('Error al procesar la solicitud. Inténtalo de nuevo.');
    }
  };

  return (
    <div className="dark">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap');
        * { margin:0; padding:0; box-sizing:border-box; }
        html,body { width:100%; height:100%; }
        body { font-family: 'Inter', sans-serif; }
        .industrial-pattern {
          background-color: #0b1326;
          background-image: radial-gradient(#1e293b 0.5px, transparent 0.5px);
          background-size: 24px 24px;
        }
        .glow-border:focus-within { box-shadow: 0 0 0 2px rgba(96,165,250,0.2); }
        .circuit-bg {
          position:absolute; top:0; left:0; width:100%; height:100%;
          opacity:0.05; pointer-events:none;
          background-image: linear-gradient(90deg,#60a5fa 1px,transparent 1px),
            linear-gradient(#60a5fa 1px,transparent 1px);
          background-size:100px 100px;
          transition: transform 0.1s ease-out;
        }
        .material-symbols-outlined {
          font-family:'Material Symbols Outlined'; font-weight:normal; font-style:normal;
          font-size:24px; display:inline-block; line-height:1;
          text-transform:none; letter-spacing:normal; word-wrap:normal;
          white-space:nowrap; direction:ltr;
        }
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes fadeInUp {
          from { opacity:0; transform:translateY(16px); }
          to   { opacity:1; transform:translateY(0); }
        }
        .fade-in-up { animation: fadeInUp 0.4s ease-out both; }
      `}</style>

      <div className="bg-background text-on-background font-body-md industrial-pattern min-h-screen flex items-center justify-center px-4 py-6 overflow-hidden relative">
        <div ref={circuitBgRef} className="circuit-bg" />

        <main className="relative z-10 w-full max-w-xs sm:max-w-sm md:max-w-md lg:max-w-[440px]">
          {/* Brand */}
          <div className="text-center mb-6 sm:mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 bg-surface-container rounded-lg border border-outline-variant mb-4">
              <span className="material-symbols-outlined text-primary" style={{ fontSize: 'clamp(24px,5vw,36px)' }}>
                factory
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-headline-lg text-on-surface tracking-tighter uppercase mb-1">
              WMS-Intelligent
            </h1>
            <p className="text-xs sm:text-sm font-label-md text-outline uppercase tracking-widest">
              Industrial Logic Core v2.4.0
            </p>
          </div>

          {/* Card */}
          <div className="bg-surface-container border border-outline-variant rounded-lg p-5 sm:p-7 md:p-9 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-primary" />

            {step === 'form' && (
              <div className="fade-in-up">
                {/* Icon */}
                <div className="flex justify-center mb-5">
                  <div className="w-12 h-12 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary" style={{ fontSize: '26px' }}>lock_reset</span>
                  </div>
                </div>

                <div className="mb-6 text-center">
                  <h2 className="text-lg sm:text-xl font-headline-sm text-on-surface mb-1">
                    Recuperar acceso
                  </h2>
                  <p className="text-xs sm:text-sm font-body-sm text-on-surface-variant">
                    Ingresa tu email o ID de operador y te enviaremos un enlace para restablecer tu contraseña.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-1.5">
                    <label className="text-xs sm:text-sm font-label-md text-on-surface-variant uppercase" htmlFor="fp-email">
                      Email o ID de Operador
                    </label>
                    <div className="relative flex items-center glow-border group">
                      <span className="material-symbols-outlined absolute left-3 text-outline group-focus-within:text-primary transition-colors" style={{ fontSize: '20px' }}>
                        alternate_email
                      </span>
                      <input
                        id="fp-email"
                        type="text"
                        value={email}
                        onChange={e => { setEmail(e.target.value); setError(''); }}
                        placeholder="operador@empresa.com"
                        className="w-full bg-background border border-outline-variant text-on-surface py-2.5 pl-11 pr-4 rounded-lg focus:border-primary focus:ring-0 transition-all text-sm placeholder:text-outline/50"
                      />
                    </div>
                    {error && (
                      <p className="text-xs text-rose-400 flex items-center gap-1 mt-1">
                        <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>error</span>
                        {error}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-primary text-on-primary py-2.5 sm:py-3 rounded-lg hover:bg-primary-container active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-sm sm:text-base font-headline-sm disabled:opacity-70"
                  >
                    {isLoading ? (
                      <>
                        <span className="material-symbols-outlined animate-spin" style={{ fontSize: '18px' }}>sync</span>
                        Enviando enlace...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>send</span>
                        ENVIAR ENLACE
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-outline-variant text-center">
                  <button
                    onClick={() => navigate('/login')}
                    className="text-xs sm:text-sm font-label-md text-primary hover:underline transition-all uppercase tracking-wider flex items-center gap-1.5 mx-auto"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>arrow_back</span>
                    Volver al inicio de sesión
                  </button>
                </div>
              </div>
            )}

            {step === 'sent' && (
              <div className="fade-in-up text-center py-2">
                {/* Success icon */}
                <div className="flex justify-center mb-5">
                  <div className="w-14 h-14 rounded-full bg-emerald-500/10 border-2 border-emerald-500/40 flex items-center justify-center">
                    <span className="material-symbols-outlined text-emerald-400" style={{ fontSize: '30px' }}>mark_email_read</span>
                  </div>
                </div>

                <h2 className="text-lg sm:text-xl font-headline-sm text-on-surface mb-2">
                  Enlace enviado
                </h2>
                <p className="text-xs sm:text-sm text-on-surface-variant mb-1">
                  Si el identificador <span className="font-mono text-primary font-semibold">{email}</span> existe en el sistema,
                  recibirás un email con instrucciones para restablecer tu contraseña.
                </p>
                <p className="text-xs text-on-surface-variant/60 mt-3 mb-6">
                  Revisa también tu carpeta de spam. El enlace expira en 30 minutos.
                </p>

                <div className="space-y-2.5">
                  <button
                    onClick={() => { setStep('form'); setEmail(''); }}
                    className="w-full bg-surface-container-high border border-outline-variant text-on-surface-variant py-2.5 rounded-lg hover:border-primary hover:text-on-surface transition-all text-sm flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>refresh</span>
                    Reenviar a otra dirección
                  </button>
                  <button
                    onClick={() => navigate('/login')}
                    className="w-full bg-primary text-on-primary py-2.5 rounded-lg hover:bg-primary-container active:scale-[0.98] transition-all text-sm flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>login</span>
                    Volver al inicio de sesión
                  </button>
                </div>
              </div>
            )}
          </div>

          <footer className="mt-6 flex justify-between items-center opacity-60 px-2">
            <div className="flex items-center gap-2">
              <span className="flex h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs font-label-md text-on-surface-variant uppercase">Cloud Status: Stable</span>
            </div>
            <div className="text-xs font-label-md text-on-surface-variant uppercase">AES-256 Encrypted</div>
          </footer>
        </main>

        <div className="fixed top-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/5 blur-[120px] rounded-full pointer-events-none" />
        <div className="fixed bottom-[-10%] left-[-10%] w-[30%] h-[30%] bg-tertiary/5 blur-[100px] rounded-full pointer-events-none" />
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
