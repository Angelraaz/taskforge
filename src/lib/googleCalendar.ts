import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserSession } from '../types';
import { saveStoredGoogleSession, clearStoredGoogleSession } from './storage';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory caching ONLY (never localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedAccountEmail: string | null = null;
let redirectResultPromise: Promise<UserSession | null> | null = null;

type AuthListener = (account: GoogleCalendarAccount | null, hasToken: boolean) => void;
const authListeners = new Set<AuthListener>();

function notifyCalendarListeners() {
  const hasToken = Boolean(cachedAccessToken);
  const account = hasToken
    ? { email: cachedAccountEmail || auth.currentUser?.email || 'Cuenta de Google conectada' }
    : null;
  authListeners.forEach((cb) => cb(account, hasToken));
}

export interface GoogleCalendarAccount {
  email: string;
}

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  startDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  isAllDay: boolean;
}

export class UnauthorizedDomainError extends Error {
  hostname: string;
  projectId: string;
  constructor(hostname: string, projectId: string) {
    super(
      `El dominio "${hostname}" aún no está autorizado en Firebase Authentication (proyecto ${projectId}).`
    );
    this.name = 'UnauthorizedDomainError';
    this.hostname = hostname;
    this.projectId = projectId;
  }
}

export class PopupBlockedError extends Error {
  isInsideIframe: boolean;
  constructor(isInsideIframe: boolean) {
    super(
      isInsideIframe
        ? 'El navegador bloqueó la ventana emergente de Google dentro de la vista previa. Abre TaskForge en una pestaña nueva o habilita las ventanas emergentes.'
        : 'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes o inicia sesión por redirección.'
    );
    this.name = 'PopupBlockedError';
    this.isInsideIframe = isInsideIframe;
  }
}

export class IframeAuthRestrictedError extends Error {
  constructor() {
    super(
      'Tu navegador bloqueó las cookies o el almacenamiento de Google dentro de este marco de vista previa. Abre TaskForge en una pestaña nueva para iniciar sesión con Google.'
    );
    this.name = 'IframeAuthRestrictedError';
  }
}

export function isRunningInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

interface ChromeIdentityApi {
  getAuthToken: (
    details: { interactive: boolean },
    callback: (token?: string) => void
  ) => void;
  removeCachedAuthToken: (
    details: { token: string },
    callback?: () => void
  ) => void;
}

function getChromeIdentity(): ChromeIdentityApi | null {
  try {
    const win = window as unknown as {
      chrome?: {
        runtime?: { id?: string; lastError?: { message?: string } };
        identity?: ChromeIdentityApi;
      };
    };
    if (
      typeof window !== 'undefined' &&
      location.protocol === 'chrome-extension:' &&
      win.chrome?.identity?.getAuthToken
    ) {
      return win.chrome.identity;
    }
  } catch {
    // ignore
  }
  return null;
}

function getChromeLastErrorMessage(): string | undefined {
  const win = window as unknown as {
    chrome?: { runtime?: { lastError?: { message?: string } } };
  };
  return win.chrome?.runtime?.lastError?.message;
}

export function isChromeExtensionRuntime(): boolean {
  return Boolean(getChromeIdentity());
}

async function fetchGoogleUserProfile(
  accessToken: string
): Promise<{ id: string; email: string }> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      const email =
        typeof data.email === 'string' && data.email.length > 0
          ? data.email
          : 'usuario@google.com';
      const sub =
        typeof data.sub === 'string' && data.sub.length > 0
          ? data.sub
          : email.replace(/[^a-zA-Z0-9]/g, '_');
      return { id: `google_${sub}`, email };
    }
  } catch {
    // fallback below
  }
  return { id: 'google_extension_user', email: 'Cuenta de Google conectada' };
}

async function signInWithChromeExtension(): Promise<{
  session: UserSession;
  accessToken: string;
}> {
  const identity = getChromeIdentity();
  if (!identity) {
    throw new Error('La API chrome.identity no está disponible en este entorno.');
  }

  isSigningIn = true;
  try {
    const token = await new Promise<string>((resolve, reject) => {
      identity.getAuthToken({ interactive: true }, (receivedToken) => {
        const errMsg = getChromeLastErrorMessage();
        if (errMsg || !receivedToken) {
          reject(
            new Error(
              errMsg ||
                'No se pudo autorizar tu cuenta de Google desde la extensión de Chrome.'
            )
          );
          return;
        }
        resolve(receivedToken);
      });
    });

    // Strict in-memory caching ONLY (never localStorage or sessionStorage)
    cachedAccessToken = token;
    const profile = await fetchGoogleUserProfile(token);
    cachedAccountEmail = profile.email;

    const session: UserSession = {
      id: profile.id,
      email: profile.email,
      authProvider: 'google',
    };
    saveStoredGoogleSession(session);
    notifyCalendarListeners();

    return { session, accessToken: token };
  } finally {
    isSigningIn = false;
  }
}

/**
 * Resolves any pending Firebase Auth redirect result (when user signed in via top-level tab redirect).
 */
export function resolveGoogleRedirectResult(): Promise<UserSession | null> {
  if (redirectResultPromise) return redirectResultPromise;

  redirectResultPromise = getRedirectResult(auth)
    .then((result) => {
      if (!result?.user) return null;
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedAccessToken = credential.accessToken;
      }
      const email = result.user.email || 'usuario@google.com';
      cachedAccountEmail = email;
      const session: UserSession = {
        id: result.user.uid,
        email,
        authProvider: 'google',
      };
      saveStoredGoogleSession(session);
      notifyCalendarListeners();
      return session;
    })
    .catch((err) => {
      console.warn('No se pudo completar el retorno de redirección de Google:', err);
      return null;
    });

  return redirectResultPromise;
}

export const initGoogleCalendarAuth = (
  onAuthChange: (account: GoogleCalendarAccount | null, hasToken: boolean) => void
) => {
  authListeners.add(onAuthChange);

  const unsubFirebase = onAuthStateChanged(auth, (user) => {
    if (cachedAccessToken) {
      const email = user?.email || cachedAccountEmail || 'Cuenta de Google conectada';
      onAuthChange({ email }, true);
      return;
    }

    if (!isSigningIn) {
      cachedAccessToken = null;
      cachedAccountEmail = null;
      onAuthChange(null, false);
    }
  });

  return () => {
    authListeners.delete(onAuthChange);
    unsubFirebase();
  };
};

export const subscribeFirebaseGoogleUser = (
  onUserChange: (user: User | null) => void
) => {
  return onAuthStateChanged(auth, (user) => {
    onUserChange(user);
  });
};

export const getCurrentFirebaseGoogleUser = (): User | null => auth.currentUser;

/**
 * Signs in with Google.
 * - Inside a Chrome Extension (Manifest V3): uses native chrome.identity.getAuthToken
 *   (no popup blocking, no origin_mismatch, grants Calendar scope in one step).
 * - On the web: uses Firebase Auth popup routed through authDomain.
 */
export const signInGoogleAccount = async (): Promise<{
  session: UserSession;
  accessToken: string;
}> => {
  if (isChromeExtensionRuntime()) {
    return signInWithChromeExtension();
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
    }
    const email = result.user.email || 'usuario@google.com';
    cachedAccountEmail = email;

    const session: UserSession = {
      id: result.user.uid,
      email,
      authProvider: 'google',
    };
    saveStoredGoogleSession(session);
    notifyCalendarListeners();

    return {
      session,
      accessToken: cachedAccessToken || '',
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const message = err instanceof Error ? err.message : '';
    const inIframe = isRunningInIframe();

    if (code === 'auth/popup-blocked') {
      throw new PopupBlockedError(inIframe);
    }
    if (
      code === 'auth/unauthorized-domain' ||
      message.includes('auth/unauthorized-domain')
    ) {
      throw new UnauthorizedDomainError(window.location.hostname, firebaseConfig.projectId);
    }
    if (code === 'auth/internal-error' && inIframe) {
      throw new IframeAuthRestrictedError();
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Cerraste la ventana de Google antes de completar el inicio de sesión.');
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'El proveedor de Google no está habilitado en Firebase Authentication para este proyecto.'
      );
    }

    throw err;
  } finally {
    isSigningIn = false;
  }
};

/**
 * Redirect-based sign-in for top-level browser tabs when popups are blocked.
 * Note: Google refuses X-Frame-Options inside iframes, so this only runs when not in an iframe.
 */
export const signInGoogleWithRedirect = async (): Promise<void> => {
  if (isRunningInIframe()) {
    throw new IframeAuthRestrictedError();
  }
  await signInWithRedirect(auth, provider);
};

export const signInGoogleCalendar = async (): Promise<{
  account: GoogleCalendarAccount;
  accessToken: string;
}> => {
  const res = await signInGoogleAccount();
  if (!res.accessToken) {
    throw new Error(
      'Google inició sesión pero no entregó permiso para Google Calendar. Vuelve a intentarlo aceptando el acceso al calendario.'
    );
  }
  return {
    account: { email: res.session.email },
    accessToken: res.accessToken,
  };
};

export const signOutGoogleCalendar = async (): Promise<void> => {
  const tokenToClear = cachedAccessToken;
  cachedAccessToken = null;
  cachedAccountEmail = null;
  clearStoredGoogleSession();
  notifyCalendarListeners();

  const identity = getChromeIdentity();
  if (identity && tokenToClear) {
    try {
      await new Promise<void>((resolve) => {
        identity.removeCachedAuthToken({ token: tokenToClear }, () => resolve());
      });
    } catch {
      // ignore token cleanup errors
    }
  }

  try {
    await auth.signOut();
  } catch {
    // ignore signout errors
  }
};

export const getGoogleCalendarToken = (): string | null => cachedAccessToken;
export const getGoogleCalendarAccount = (): GoogleCalendarAccount | null =>
  cachedAccessToken
    ? { email: cachedAccountEmail || auth.currentUser?.email || 'Cuenta de Google conectada' }
    : null;
export const getFirebaseProjectId = (): string => firebaseConfig.projectId;

/**
 * Fetch primary calendar events for a given month range (YYYY-MM-DD bounds).
 */
export async function listGoogleCalendarEvents(
  timeMinIso: string,
  timeMaxIso: string
): Promise<GoogleCalendarEvent[]> {
  if (!cachedAccessToken) {
    throw new Error('Debes conectar tu cuenta de Google Calendar primero.');
  }

  const params = new URLSearchParams({
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '100',
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${cachedAccessToken}`,
      },
    }
  );

  if (res.status === 401) {
    cachedAccessToken = null;
    cachedAccountEmail = null;
    notifyCalendarListeners();
    throw new Error('Tu sesión de Google Calendar expiró. Vuelve a conectarte.');
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error al leer Google Calendar (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (typeof data.summary === 'string' && data.summary.includes('@') && !cachedAccountEmail) {
    cachedAccountEmail = data.summary;
  }

  const items: any[] = Array.isArray(data.items) ? data.items : [];

  return items
    .map((ev): GoogleCalendarEvent | null => {
      const rawDateTime: string | undefined = ev.start?.dateTime;
      const rawDate: string | undefined = ev.start?.date;

      if (rawDate) {
        return {
          id: ev.id,
          summary: ev.summary || '(Sin título)',
          description: ev.description || '',
          location: ev.location || '',
          htmlLink: ev.htmlLink,
          startDate: rawDate.slice(0, 10),
          isAllDay: true,
        };
      }

      if (rawDateTime) {
        const dt = new Date(rawDateTime);
        const yyyy = dt.getFullYear();
        const mm = String(dt.getMonth() + 1).padStart(2, '0');
        const dd = String(dt.getDate()).padStart(2, '0');
        const hh = String(dt.getHours()).padStart(2, '0');
        const min = String(dt.getMinutes()).padStart(2, '0');
        return {
          id: ev.id,
          summary: ev.summary || '(Sin título)',
          description: ev.description || '',
          location: ev.location || '',
          htmlLink: ev.htmlLink,
          startDate: `${yyyy}-${mm}-${dd}`,
          startTime: `${hh}:${min}`,
          isAllDay: false,
        };
      }

      return null;
    })
    .filter((ev): ev is GoogleCalendarEvent => ev !== null);
}

/**
 * Creates a Google Calendar event on the user's primary calendar.
 * MUST ONLY be called after explicit user confirmation in the UI.
 */
export async function createGoogleCalendarEvent(params: {
  summary: string;
  description?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
}): Promise<{ id: string; htmlLink?: string }> {
  if (!cachedAccessToken) {
    throw new Error('Debes conectar tu cuenta de Google Calendar primero.');
  }

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let eventBody: Record<string, unknown>;

  if (params.time) {
    const startDt = new Date(`${params.date}T${params.time}:00`);
    const endDt = new Date(startDt.getTime() + 60 * 60 * 1000); // +1 hour default
    eventBody = {
      summary: params.summary,
      description: params.description || 'Tarea sincronizada desde TaskForge',
      start: {
        dateTime: startDt.toISOString(),
        timeZone,
      },
      end: {
        dateTime: endDt.toISOString(),
        timeZone,
      },
    };
  } else {
    eventBody = {
      summary: params.summary,
      description: params.description || 'Tarea sincronizada desde TaskForge',
      start: { date: params.date },
      end: { date: params.date },
    };
  }

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(eventBody),
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    cachedAccountEmail = null;
    notifyCalendarListeners();
    throw new Error('Tu sesión de Google Calendar expiró. Vuelve a conectarte.');
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`No se pudo crear el evento en Google Calendar: ${errText}`);
  }

  const created = await res.json();
  return { id: created.id, htmlLink: created.htmlLink };
}
