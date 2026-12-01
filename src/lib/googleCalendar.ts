import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserSession } from '../types';
import { saveStoredGoogleSession, clearStoredGoogleSession } from './storage';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];
const ALL_GOOGLE_SCOPES = [
  'openid',
  'email',
  'profile',
  ...SCOPES,
];

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory caching ONLY (never localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedAccountEmail: string | null = null;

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
  constructor(
    message = 'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes para este sitio o abre TaskForge en una pestaña nueva.'
  ) {
    super(message);
    this.name = 'PopupBlockedError';
  }
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            callback: (response: {
              access_token?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
          };
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

// Eagerly ensure GIS script tag exists on module load so it is ready BEFORE any click
if (typeof document !== 'undefined') {
  const existing = document.querySelector<HTMLScriptElement>(
    'script[src="https://accounts.google.com/gsi/client"]'
  );
  if (!existing) {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }
}

async function resolveGoogleProfileFromToken(
  accessToken: string
): Promise<{ email: string; sub?: string }> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (res.ok) {
      const data = await res.json();
      if (typeof data.email === 'string' && data.email.length > 0) {
        return { email: data.email, sub: typeof data.sub === 'string' ? data.sub : undefined };
      }
    }
  } catch {
    // ignore userinfo failure and fallback to calendar primary summary
  }

  try {
    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=1',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (typeof data.summary === 'string' && data.summary.includes('@')) {
        return { email: data.summary };
      }
    }
  } catch {
    // ignore email lookup failure
  }

  return { email: auth.currentUser?.email || 'Cuenta de Google conectada' };
}

/**
 * Initiates Google OAuth via GIS Token Client SYNCHRONOUSLY inside the user click handler.
 * IMPORTANT: No `await` may precede `tokenClient.requestAccessToken(...)`, otherwise browsers
 * revoke transient user activation and block the popup (`popup_failed_to_open`).
 */
function requestGisTokenSync(options?: { prompt?: string }): Promise<{
  session: UserSession;
  accessToken: string;
}> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  const oauth2 = typeof window !== 'undefined' ? window.google?.accounts?.oauth2 : undefined;

  if (!clientId || !oauth2) {
    return Promise.reject(new Error('GIS_UNAVAILABLE'));
  }

  isSigningIn = true;

  return new Promise((resolve, reject) => {
    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: ALL_GOOGLE_SCOPES.join(' '),
        hint: auth.currentUser?.email || undefined,
        callback: async (response) => {
          try {
            if (response.error || !response.access_token) {
              if (response.error === 'access_denied') {
                reject(new Error('No otorgaste permiso para conectar tu cuenta de Google.'));
                return;
              }
              reject(
                new Error(
                  response.error_description ||
                    response.error ||
                    'No se obtuvo autorización de Google.'
                )
              );
              return;
            }

            const token = response.access_token;
            cachedAccessToken = token;

            const profile = await resolveGoogleProfileFromToken(token);
            let uid = `google_${(profile.sub || profile.email).replace(/[^a-zA-Z0-9]/g, '_')}`;
            let email = profile.email;

            // Link/sign into Firebase Auth using the Google OAuth access token (no extra popup)
            try {
              const cred = GoogleAuthProvider.credential(null, token);
              const fbResult = await signInWithCredential(auth, cred);
              uid = fbResult.user.uid;
              email = fbResult.user.email || email;
            } catch {
              // Keep GIS session even if Firebase Auth throws inside strict iframe profiles
            }

            cachedAccountEmail = email;
            const session: UserSession = {
              id: uid,
              email,
              authProvider: 'google',
            };
            saveStoredGoogleSession(session);
            notifyCalendarListeners();

            resolve({ session, accessToken: token });
          } finally {
            isSigningIn = false;
          }
        },
        error_callback: (err) => {
          isSigningIn = false;
          if (err?.type === 'popup_closed') {
            reject(new Error('Cerraste la ventana de Google antes de completar el acceso.'));
          } else if (err?.type === 'popup_failed_to_open') {
            reject(new PopupBlockedError());
          } else {
            reject(new Error(err?.message || 'No se pudo abrir la ventana de inicio de sesión de Google.'));
          }
        },
      });

      tokenClient.requestAccessToken({
        prompt: options?.prompt ?? 'select_account',
      });
    } catch (err) {
      isSigningIn = false;
      reject(err);
    }
  });
}

/**
 * Initiates Firebase signInWithPopup SYNCHRONOUSLY inside a user click handler.
 */
export const signInWithFirebasePopupOnly = async (): Promise<{
  session: UserSession;
  accessToken: string;
}> => {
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

    if (code === 'auth/popup-blocked') {
      throw new PopupBlockedError();
    }
    if (
      code === 'auth/unauthorized-domain' ||
      message.includes('auth/unauthorized-domain')
    ) {
      throw new UnauthorizedDomainError(window.location.hostname, firebaseConfig.projectId);
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Cerraste la ventana de Google antes de completar el inicio de sesión.');
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
};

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

export const signInGoogleAccount = (options?: {
  prompt?: string;
}): Promise<{
  session: UserSession;
  accessToken: string;
}> => {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  const oauth2 = typeof window !== 'undefined' ? window.google?.accounts?.oauth2 : undefined;

  // Prefer preloaded GIS Token Client synchronously on click (single popup, works inside iframes
  // without Firebase 3rd-party iframe cookie partitioning issues).
  if (clientId && oauth2) {
    return requestGisTokenSync(options);
  }

  // Fallback ONLY if GIS script was not loaded yet (called synchronously to preserve user gesture)
  return signInWithFirebasePopupOnly();
};

export const signInGoogleCalendar = async (): Promise<{
  account: GoogleCalendarAccount;
  accessToken: string;
}> => {
  const res = await signInGoogleAccount({ prompt: 'consent' });
  return {
    account: { email: res.session.email },
    accessToken: res.accessToken,
  };
};

export const signOutGoogleCalendar = async (): Promise<void> => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedAccountEmail = null;
  clearStoredGoogleSession();
  notifyCalendarListeners();

  if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(tokenToRevoke);
    } catch {
      // ignore revoke errors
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
