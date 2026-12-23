import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  LogIn,
  UserPlus,
  LogOut,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Loader2,
  UserCheck,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  signInGoogleAccount,
  signInGoogleWithRedirect,
  signOutGoogleCalendar,
  UnauthorizedDomainError,
  PopupBlockedError,
  IframeAuthRestrictedError,
  isRunningInIframe,
} from '../lib/googleCalendar';
import { UserSession } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserSession | null;
  onUserChange: (user: UserSession | null) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onUserChange,
}) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [unauthorizedDomainInfo, setUnauthorizedDomainInfo] = useState<{
    hostname: string;
    projectId: string;
  } | null>(null);
  const [isPopupBlocked, setIsPopupBlocked] = useState(false);
  const [isIframeRestricted, setIsIframeRestricted] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsLoading(true);

    try {
      if (isLogin) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          throw new Error(
            error.message.includes('Invalid login')
              ? 'Correo o contraseña incorrectos.'
              : error.message
          );
        }

        if (data.user) {
          onUserChange({
            id: data.user.id,
            email: data.user.email || email.trim(),
            authProvider: 'supabase',
          });
          setSuccessMsg('¡Sesión iniciada correctamente!');
          setTimeout(() => {
            onClose();
          }, 900);
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) {
          throw new Error(error.message);
        }

        if (data.user) {
          if (data.session) {
            onUserChange({
              id: data.user.id,
              email: data.user.email || email.trim(),
              authProvider: 'supabase',
            });
            setSuccessMsg('¡Cuenta registrada y conectada!');
            setTimeout(() => {
              onClose();
            }, 900);
          } else {
            setSuccessMsg(
              'Cuenta creada. Revisa tu bandeja de entrada para confirmar tu correo o inicia sesión.'
            );
            setIsLogin(true);
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error de autenticación';
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async (useRedirect = false) => {
    setErrorMsg('');
    setSuccessMsg('');
    setUnauthorizedDomainInfo(null);
    setIsPopupBlocked(false);
    setIsIframeRestricted(false);
    setIsGoogleLoading(true);
    try {
      if (useRedirect) {
        await signInGoogleWithRedirect();
        return;
      }
      const { session } = await signInGoogleAccount();
      onUserChange(session);
      setSuccessMsg('¡Sesión con Google iniciada correctamente!');
      setTimeout(() => {
        onClose();
      }, 800);
    } catch (err: unknown) {
      if (err instanceof PopupBlockedError) {
        setIsPopupBlocked(true);
        setErrorMsg(err.message);
      } else if (err instanceof IframeAuthRestrictedError) {
        setIsIframeRestricted(true);
        setErrorMsg(err.message);
      } else if (err instanceof UnauthorizedDomainError) {
        setUnauthorizedDomainInfo({
          hostname: err.hostname,
          projectId: err.projectId,
        });
        setErrorMsg(err.message);
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo iniciar sesión con Google.';
        setErrorMsg(msg);
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await signOutGoogleCalendar();
    } catch (err: unknown) {
      console.error('Error al cerrar sesión de Google:', err);
    }
    try {
      await supabase.auth.signOut();
    } catch (err: unknown) {
      console.error('Error al cerrar sesión:', err);
    }
    onUserChange(null);
    onClose();
    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0079bf] text-white flex items-center justify-center font-bold shadow-sm">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Mi Cuenta
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sincronización privada protegida por usuario (RLS)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {currentUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                    {currentUser.authProvider === 'google'
                      ? 'Sesión Activa con Google'
                      : 'Sesión Activa'}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {currentUser.email}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                    ID: {currentUser.id}
                  </p>
                </div>
              </div>

              {currentUser.authProvider === 'google' ? (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-[#0079bf] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      Cuenta de Google Conectada
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Conectado con tu cuenta de Google. Tus tableros y Google Calendar están listos para usar.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-[#0079bf] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      Seguridad Row Level Security (RLS) Activa
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Tus tableros y tareas están protegidos por la política{' '}
                      <code className="font-mono text-[10px] bg-slate-200/70 dark:bg-slate-700 px-1 rounded">
                        auth.uid() = user_id
                      </code>{' '}
                      para tu cuenta.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoading}
                className="w-full py-2.5 px-4 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 font-semibold rounded-xl border border-rose-200 dark:border-rose-800/60 transition-colors flex items-center justify-center gap-2 text-sm disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogOut className="w-4 h-4" />
                )}
                <span>Cerrar Sesión</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Google Sign-In Button */}
              <button
                type="button"
                onClick={() => handleGoogleAuth(false)}
                disabled={isLoading || isGoogleLoading}
                className="w-full py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-white border border-slate-300 dark:border-slate-700 rounded-xl font-semibold text-xs flex items-center justify-center gap-2.5 shadow-xs transition-all active:scale-[0.99] disabled:opacity-60"
              >
                {isGoogleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0079bf]" />
                ) : (
                  <svg
                    className="w-4 h-4 flex-shrink-0"
                    viewBox="0 0 48 48"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>{isGoogleLoading ? 'Conectando con Google...' : 'Continuar con Google'}</span>
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="flex-shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  o con tu correo
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Toggle Tabs */}
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(true);
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      isLogin
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    Iniciar Sesión
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(false);
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      !isLogin
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    Crear Cuenta
                  </button>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      disabled={isLoading}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu@correo.com"
                      className="w-full text-sm pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-[#0079bf] focus:ring-2 focus:ring-sky-500/20 outline-none transition-all disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      disabled={isLoading}
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full text-sm pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-[#0079bf] focus:ring-2 focus:ring-sky-500/20 outline-none transition-all disabled:opacity-50"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs space-y-2 border border-rose-200 dark:border-rose-900/50">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                    {(isPopupBlocked || isIframeRestricted) && (
                      <div className="pl-6 space-y-2 text-[11px] text-rose-800 dark:text-rose-200">
                        <p>
                          {isRunningInIframe()
                            ? 'Para evitar restricciones de la vista previa, abre TaskForge en una pestaña nueva e inicia sesión allí:'
                            : 'Puedes habilitar ventanas emergentes o continuar mediante redirección segura:'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={typeof window !== 'undefined' ? window.location.href : '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0079bf] hover:bg-[#026aa7] text-white font-semibold"
                          >
                            <span>Abrir en pestaña nueva</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {!isRunningInIframe() && (
                            <button
                              type="button"
                              onClick={() => handleGoogleAuth(true)}
                              disabled={isGoogleLoading}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-100/60"
                            >
                              <span>Continuar por redirección</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {unauthorizedDomainInfo && (
                      <div className="pl-6 space-y-2 text-[11px] text-rose-800 dark:text-rose-200">
                        <p>
                          Agrega este dominio en Firebase Console → Authentication → Settings → Authorized domains:
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <code className="px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900 border border-rose-200 dark:border-rose-800 font-mono text-[10px] select-all">
                            {unauthorizedDomainInfo.hostname}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(unauthorizedDomainInfo.hostname);
                              setCopiedDomain(true);
                              setTimeout(() => setCopiedDomain(false), 2000);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                          >
                            {copiedDomain ? (
                              <>
                                <Check className="w-3 h-3" /> Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> Copiar
                              </>
                            )}
                          </button>
                          <a
                            href={`https://console.firebase.google.com/project/${unauthorizedDomainInfo.projectId}/authentication/settings`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 font-semibold"
                          >
                            <span>Firebase Console</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {successMsg && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2 border border-emerald-200 dark:border-emerald-900/50">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || isGoogleLoading}
                  className="w-full py-2.5 px-4 bg-[#0079bf] hover:bg-[#026aa7] text-white font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-60"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isLogin ? (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>Iniciar Sesión</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Crear Cuenta</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
          <div className="mt-5 pt-3 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <a
              href="./privacidad.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#0079bf] dark:hover:text-sky-400 underline underline-offset-2 transition-colors"
            >
              Política de Privacidad
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="./terminos.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#0079bf] dark:hover:text-sky-400 underline underline-offset-2 transition-colors"
            >
              Condiciones del Servicio
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
