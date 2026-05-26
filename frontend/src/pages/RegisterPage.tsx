import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../services/api';

interface RegisterFormData {
  operatorId: string;
  email: string;
  password: string;
  confirmPassword: string;
  name: string;
  agree: boolean;
}

const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const onSwitchToLogin = () => navigate('/login');
  const [formData, setFormData] = useState<RegisterFormData>({
    operatorId: '',
    email: '',
    password: '',
    confirmPassword: '',
    name: '',
    agree: false,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
    const fieldKey = id as keyof RegisterFormData;
    
    setFormData(prev => ({
      ...prev,
      [fieldKey]: type === 'checkbox' ? checked : value
    }));
    
    // Limpiar error cuando el usuario comienza a escribir
    if (error) setError(null);
  };

  const validateForm = (): boolean => {
    if (!formData.operatorId.trim()) {
      setError('El ID del operador es requerido');
      return false;
    }
    if (!formData.name.trim()) {
      setError('El nombre es requerido');
      return false;
    }
    if (!formData.email.includes('@')) {
      setError('Email inválido');
      return false;
    }
    if (formData.password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Las contraseñas no coinciden');
      return false;
    }
    if (!formData.agree) {
      setError('Debes aceptar los términos y condiciones');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!validateForm() || !buttonRef.current) return;

    setIsLoading(true);
    const originalContent = buttonRef.current.innerHTML;
    
    // Show loading state
    buttonRef.current.disabled = true;
    buttonRef.current.innerHTML = `
      <span class="material-symbols-outlined animate-spin" style="font-size: 20px;">sync</span>
      CREATING ACCOUNT...
    `;

    // Real API register
    try {
      await authApi.register({
        operatorId: formData.operatorId,
        name: formData.name,
        email: formData.email,
        password: formData.password,
      });
      buttonRef.current!.classList.add('bg-primary-container');
      buttonRef.current!.innerHTML = `
        <span class="material-symbols-outlined" style="font-size: 20px;">check_circle</span>
        ACCOUNT CREATED
      `;
      setTimeout(() => {
        setIsLoading(false);
        buttonRef.current!.disabled = false;
        buttonRef.current!.classList.remove('bg-primary-container');
        buttonRef.current!.innerHTML = originalContent;
        onSwitchToLogin();
      }, 2000);
    } catch (err) {
      setIsLoading(false);
      setError(err instanceof Error ? err.message : 'Error al registrar');
      buttonRef.current!.disabled = false;
      buttonRef.current!.innerHTML = originalContent;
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
        <main className="relative z-10 w-full max-w-xs sm:max-w-sm md:max-w-md lg:max-w-[540px]">
          {/* Brand Identity Section */}
          <div className="text-center mb-6 sm:mb-8 md:mb-10">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-surface-container rounded-lg border border-outline-variant mb-4 sm:mb-5 md:mb-6">
              <span className="material-symbols-outlined text-primary" style={{ fontSize: 'clamp(24px, 5vw, 40px)' }}>
                person_add
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-headline-lg text-on-surface tracking-tighter uppercase mb-1 sm:mb-2">
              Create Account
            </h1>
            <p className="text-xs sm:text-sm md:text-base font-label-md text-outline uppercase tracking-widest">
              Join WMS-Intelligent v2.4.0
            </p>
          </div>

          {/* Register Card */}
          <div className="bg-surface-container border border-outline-variant rounded-lg p-5 sm:p-6 md:p-8 lg:p-10 shadow-2xl relative overflow-hidden">
            {/* Decorative Accent */}
            <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>

            <div className="mb-6 sm:mb-7 md:mb-8">
              <h2 className="text-lg sm:text-xl md:text-2xl font-headline-sm text-on-surface mb-1">
                Registration
              </h2>
              <p className="text-xs sm:text-sm md:text-base font-body-sm text-on-surface-variant">
                Create your logistics node account.
              </p>
            </div>

            {error && (
              <div className="mb-4 sm:mb-5 md:mb-6 p-2 sm:p-3 bg-error-container border border-error rounded-lg">
                <p className="text-xs sm:text-sm md:text-base font-body-sm text-on-error-container">{error}</p>
              </div>
            )}

            <form className="space-y-3 sm:space-y-3.5 md:space-y-4" onSubmit={handleSubmit}>
              {/* Name Field */}
              <div className="space-y-1.5 sm:space-y-2">
                <label 
                  className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase" 
                  htmlFor="name"
                >
                  Full Name
                </label>
                <div className="relative flex items-center glow-border group">
                  <span 
                    className="material-symbols-outlined absolute left-3 sm:left-4 text-outline group-focus-within:text-primary transition-colors"
                    style={{ fontSize: 'clamp(18px, 4vw, 24px)' }}
                  >
                    person
                  </span>
                  <input
                    className="w-full bg-background border border-outline-variant text-on-surface py-2 sm:py-2.5 md:py-3 pl-10 sm:pl-12 pr-4 rounded-lg focus:border-primary focus:ring-0 transition-all text-xs sm:text-sm md:text-base placeholder:text-outline/50"
                    id="name"
                    placeholder="John Doe"
                    required
                    type="text"
                    value={formData.name}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              {/* Operator ID Field */}
              <div className="space-y-1.5 sm:space-y-2">
                <label 
                  className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase" 
                  htmlFor="operatorId"
                >
                  Operator ID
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

              {/* Email Field */}
              <div className="space-y-1.5 sm:space-y-2">
                <label 
                  className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase" 
                  htmlFor="email"
                >
                  Email Address
                </label>
                <div className="relative flex items-center glow-border group">
                  <span 
                    className="material-symbols-outlined absolute left-3 sm:left-4 text-outline group-focus-within:text-primary transition-colors"
                    style={{ fontSize: 'clamp(18px, 4vw, 24px)' }}
                  >
                    mail
                  </span>
                  <input
                    className="w-full bg-background border border-outline-variant text-on-surface py-2 sm:py-2.5 md:py-3 pl-10 sm:pl-12 pr-4 rounded-lg focus:border-primary focus:ring-0 transition-all text-xs sm:text-sm md:text-base placeholder:text-outline/50"
                    id="email"
                    placeholder="operator@company.com"
                    required
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              {/* Password Field */}
              <div className="space-y-1.5 sm:space-y-2">
                <label 
                  className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase" 
                  htmlFor="password"
                >
                  Password
                </label>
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

              {/* Confirm Password Field */}
              <div className="space-y-1.5 sm:space-y-2">
                <label 
                  className="text-xs sm:text-sm md:text-base font-label-md text-on-surface-variant uppercase" 
                  htmlFor="confirmPassword"
                >
                  Confirm Password
                </label>
                <div className="relative flex items-center glow-border group">
                  <span 
                    className="material-symbols-outlined absolute left-3 sm:left-4 text-outline group-focus-within:text-primary transition-colors"
                    style={{ fontSize: 'clamp(18px, 4vw, 24px)' }}
                  >
                    lock
                  </span>
                  <input
                    className="w-full bg-background border border-outline-variant text-on-surface py-2 sm:py-2.5 md:py-3 pl-10 sm:pl-12 pr-10 sm:pr-12 rounded-lg focus:border-primary focus:ring-0 transition-all text-xs sm:text-sm md:text-base placeholder:text-outline/50"
                    id="confirmPassword"
                    placeholder="••••••••"
                    required
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={formData.confirmPassword}
                    onChange={handleInputChange}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 sm:right-4 text-outline hover:text-primary transition-colors"
                    aria-label="Toggle confirm password visibility"
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: 'clamp(16px, 4vw, 20px)' }}
                    >
                      {showConfirmPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Terms Agreement */}
              <div className="flex items-start gap-2 sm:gap-3">
                <input
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 bg-background border border-outline-variant rounded cursor-pointer accent-primary mt-0.5 sm:mt-1 flex-shrink-0"
                  id="agree"
                  type="checkbox"
                  checked={formData.agree}
                  onChange={handleInputChange}
                />
                <label 
                  className="text-xs sm:text-sm md:text-base font-body-sm text-on-surface-variant cursor-pointer select-none" 
                  htmlFor="agree"
                >
                  I agree to the Terms of Service and Privacy Policy
                </label>
              </div>

              {/* Action Button */}
              <button
                ref={buttonRef}
                className="w-full bg-primary text-on-primary py-2.5 sm:py-3 md:py-4 rounded-lg hover:bg-primary-container active:scale-[0.98] transition-all flex items-center justify-center gap-2 sm:gap-3 mt-4 sm:mt-5 md:mt-6 text-sm sm:text-base md:text-lg font-headline-sm"
                type="submit"
                disabled={isLoading}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 'clamp(16px, 4vw, 20px)' }}>
                  person_add
                </span>
                CREATE ACCOUNT
              </button>
            </form>

            {/* Bottom Action */}
            <div className="mt-6 sm:mt-7 md:mt-8 pt-6 sm:pt-7 md:pt-8 border-t border-outline-variant text-center">
              <p className="text-xs sm:text-sm md:text-base font-body-sm text-on-surface-variant mb-3 sm:mb-4">
                Already have an account?
              </p>
              <button 
                onClick={onSwitchToLogin}
                className="text-xs sm:text-sm md:text-base font-label-md text-primary hover:underline transition-all uppercase tracking-wider"
              >
                Sign In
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

export default RegisterPage;
