import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthContext } from '../context/AuthContext';
import { authApi } from '../services/api';

interface LoginFormData {
  operatorId: string;
  password: string;
  remember: boolean;
}

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuthContext();
  const onSwitchToRegister = () => navigate('/register');
  const onLoginSuccess = () => navigate('/dashboard', { replace: true });
  const [formData, setFormData] = useState<LoginFormData>({
    operatorId: '',
    password: '',
    remember: false,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const circuitBgRef = useRef<HTMLDivElement>(null);

  // Handle mouse movement for circuit background parallax effect
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = e.clientX / window.innerWidth;
      const y = e.clientY / window.innerHeight;
      if (circuitBgRef.current) {
        circuitBgRef.current.style.transform = `translate(${x * 10}px, ${y * 10}px)`;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, type, checked, value } = e.target;
    const fieldKey = id as keyof LoginFormData;
    
    setFormData(prev => ({
      ...prev,
      [fieldKey]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!buttonRef.current) return;

    setIsLoading(true);
    const originalContent = buttonRef.current.innerHTML;
    
    // Show loading state
    buttonRef.current.disabled = true;
    buttonRef.current.innerHTML = `
      <span class="material-symbols-outlined animate-spin" style="font-size: 20px;">sync</span>
      VALIDATING...
    `;

    // Real API login
    try {
      const { token, user } = await authApi.login({
        operatorId: formData.operatorId,
        password: formData.password,
        remember: formData.remember,
      });
      login(user as Parameters<typeof login>[0], token);
      buttonRef.current!.innerHTML = `
        <span class="material-symbols-outlined" style="font-size: 20px;">check_circle</span>
        ACCESO CONCEDIDO
      `;
      setTimeout(() => { onLoginSuccess(); }, 600);
    } catch {
      setIsLoading(false);
      buttonRef.current!.classList.add('bg-error-container', 'text-on-error-container');
      buttonRef.current!.innerHTML = `
        <span class="material-symbols-outlined" style="font-size: 20px;">error</span>
        ACCESS DENIED
      `;
      setTimeout(() => {
        buttonRef.current!.disabled = false;
        buttonRef.current!.classList.remove('bg-error-container', 'text-on-error-container');
        buttonRef.current!.innerHTML = originalContent;
      }, 2000);
    }
  };

  return (
    <div className="dark">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap');
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        html, body {
          width: 100%;
          height: 100%;
        }

        body {
          font-family: 'Inter', sans-serif;
        }

        .industrial-pattern {
          background-color: #0b1326;
          background-image: radial-gradient(#1e293b 0.5px, transparent 0.5px);
          background-size: 24px 24px;
        }

        .glow-border:focus-within {
          box-shadow: 0 0 0 2px rgba(96, 165, 250, 0.2);
        }

        .circuit-bg {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          opacity: 0.05;
          pointer-events: none;
          background-image: 
            linear-gradient(90deg, #60a5fa 1px, transparent 1px),
            linear-gradient(#60a5fa 1px, transparent 1px);
          background-size: 100px 100px;
          transition: transform 0.1s ease-out;
        }

        .material-symbols-outlined {
          font-family: 'Material Symbols Outlined';
          font-weight: normal;
          font-style: normal;
          font-size: 24px;
          display: inline-block;
          line-height: 1;
          text-transform: none;
          letter-spacing: normal;
          word-wrap: normal;
          white-space: nowrap;
          direction: ltr;
        }

        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        .animate-spin {
          animation: spin 1s linear infinite;
        }
      `}</style>

      <div className="bg-background text-on-background font-body-md industrial-pattern min-h-screen flex items-center justify-center px-4 py-6 sm:px-6 md:px-8 overflow-hidden relative">
        {/* Atmospheric Background Element */}
        <div ref={circuitBgRef} className="circuit-bg"></div>

        {/* Main Container */}
        <main className="relative z-10 w-full max-w-xs sm:max-w-sm md:max-w-md lg:max-w-[440px]">
          {/* Brand Identity Section */}
          <div className="text-center mb-6 sm:mb-8 md:mb-10">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-surface-container rounded-lg border border-outline-variant mb-4 sm:mb-5 md:mb-6">
              <span className="material-symbols-outlined text-primary" style={{ fontSize: 'clamp(24px, 5vw, 40px)' }}>
                factory
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-headline-lg text-on-surface tracking-tighter uppercase mb-1 sm:mb-2">
              WMS-Intelligent
            </h1>
            <p className="text-xs sm:text-sm md:text-base font-label-md text-outline uppercase tracking-widest">
              Industrial Logic Core v2.4.0
            </p>
          </div>

          {/* Login Card */}
          <div className="bg-surface-container border border-outline-variant rounded-lg p-5 sm:p-6 md:p-8 lg:p-10 shadow-2xl relative overflow-hidden">
            {/* Decorative Accent */}
            <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>

            <div className="mb-6 sm:mb-7 md:mb-8">
              <h2 className="text-lg sm:text-xl md:text-2xl font-headline-sm text-on-surface mb-1">
                Operator Authentication
              </h2>
              <p className="text-xs sm:text-sm md:text-base font-body-sm text-on-surface-variant">
                Secure access for designated logistics nodes.
              </p>
            </div>

            <form className="space-y-4 sm:space-y-5 md:space-y-6" onSubmit={handleSubmit}>
              {/* ID/Email Field */}
              <div className="space-y-1.5 sm:space-y-2">
                <label 
                  className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase" 
                  htmlFor="operatorId"
                >
                  Operator ID or Email
                </label>
                <div className="relative flex items-center glow-border group">
                  <span 
                    className="material-symbols-outlined absolute left-3 sm:left-4 text-outline group-focus-within:text-primary transition-colors"
                    style={{ fontSize: 'clamp(18px, 4vw, 24px)' }}
                  >
                    badge
                  </span>
                  <input
                    className="w-full bg-background border border-outline-variant text-on-surface py-2 sm:py-2.5 md:py-3 pl-10 sm:pl-12 pr-4 rounded-lg focus:border-primary focus:ring-0 transition-all text-xs sm:text-sm md:text-base placeholder:text-outline/50"
                    id="operatorId"
                    placeholder="NODE-XXXXX"
                    required
                    type="text"
                    value={formData.operatorId}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              {/* Password Field */}
              <div className="space-y-1.5 sm:space-y-2">
                <div className="flex justify-between items-center gap-2">
                  <label 
                    className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase" 
                    htmlFor="password"
                  >
                    Secure Password
                  </label>
                  <a 
                    className="text-xs sm:text-sm md:text-base font-label-md text-primary hover:underline transition-all" 
                    href="/forgot-password"
                  >
                    Forgot?
                  </a>
                </div>
                <div className="relative flex items-center glow-border group">
                  <span 
                    className="material-symbols-outlined absolute left-3 sm:left-4 text-outline group-focus-within:text-primary transition-colors"
                    style={{ fontSize: 'clamp(18px, 4vw, 24px)' }}
                  >
                    lock
                  </span>
                  <input
                    className="w-full bg-background border border-outline-variant text-on-surface py-2 sm:py-2.5 md:py-3 pl-10 sm:pl-12 pr-10 sm:pr-12 rounded-lg focus:border-primary focus:ring-0 transition-all text-xs sm:text-sm md:text-base placeholder:text-outline/50"
                    id="password"
                    placeholder="••••••••"
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={handleInputChange}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 sm:right-4 text-outline hover:text-primary transition-colors"
                    aria-label="Toggle password visibility"
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: 'clamp(16px, 4vw, 20px)' }}
                    >
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Remember Me */}
              <div className="flex items-center gap-2 sm:gap-3">
                <input
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 bg-background border border-outline-variant rounded cursor-pointer accent-primary"
                  id="remember"
                  type="checkbox"
                  checked={formData.remember}
                  onChange={handleInputChange}
                />
                <label 
                  className="text-xs sm:text-sm md:text-base font-body-sm text-on-surface-variant cursor-pointer select-none" 
                  htmlFor="remember"
                >
                  Maintain active session on this terminal
                </label>
              </div>

              {/* Action Button */}
              <button
                ref={buttonRef}
                className="w-full bg-primary text-on-primary py-2.5 sm:py-3 md:py-4 rounded-lg hover:bg-primary-container active:scale-[0.98] transition-all flex items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base md:text-lg font-headline-sm"
                type="submit"
                disabled={isLoading}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 'clamp(16px, 4vw, 20px)' }}>
                  login
                </span>
                LOG IN
              </button>
            </form>

            {/* Bottom Action */}
            <div className="mt-6 sm:mt-7 md:mt-8 pt-6 sm:pt-7 md:pt-8 border-t border-outline-variant text-center">
              <p className="text-xs sm:text-sm md:text-base font-body-sm text-on-surface-variant mb-3 sm:mb-4">
                Don't have an account?
              </p>
              <button 
                onClick={onSwitchToRegister}
                type="button"
                className="text-xs sm:text-sm md:text-base font-label-md text-primary hover:underline transition-all uppercase tracking-wider"
              >
                Create Account
              </button>
            </div>
          </div>

          {/* System Status Footer */}
          <footer className="mt-6 sm:mt-7 md:mt-8 flex flex-col sm:flex-row justify-between items-center gap-3 sm:gap-4 opacity-60 px-2 text-center sm:text-left">
            <div className="flex items-center gap-2 justify-center sm:justify-start">
              <span className="flex h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-green-500 animate-pulse"></span>
              <span className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase">
                Cloud Status: Stable
              </span>
            </div>
            <div className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase">
              AES-256 Encrypted
            </div>
          </footer>
        </main>

        {/* Background Decorative Elements (Non-Image) */}
        <div className="fixed top-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/5 blur-[120px] rounded-full pointer-events-none"></div>
        <div className="fixed bottom-[-10%] left-[-10%] w-[30%] h-[30%] bg-tertiary/5 blur-[100px] rounded-full pointer-events-none"></div>
      </div>
    </div>
  );
};

export default LoginPage;
