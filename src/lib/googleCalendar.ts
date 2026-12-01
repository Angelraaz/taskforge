import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserSession } from '../types';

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

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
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

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Entorno de navegador no disponible.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      if (window.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('No se pudo cargar el servicio de acceso de Google.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('No se pudo cargar el servicio de acceso de Google.'));
    document.head.appendChild(script);
  });
}

async function resolveCalendarEmailFromToken(accessToken: string): Promise<string> {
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
        return data.summary;
      }
    }
  } catch {
    // ignore email lookup failure
  }
  return 'Cuenta de Google conectada';
}

async function signInWithGisFallback(): Promise<{
  account: GoogleCalendarAccount;
  accessToken: string;
}> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (!clientId) {
    throw new UnauthorizedDomainError(window.location.hostname, firebaseConfig.projectId);
  }

  await loadGoogleIdentityScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new UnauthorizedDomainError(window.location.hostname, firebaseConfig.projectId);
  }

  const token = await new Promise<string>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'No se obtuvo autorización de Google.'
            )
          );
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Cerraste la ventana de Google antes de completar el acceso.'));
        } else if (err?.type === 'popup_failed_to_open') {
          reject(
            new Error(
              'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes e intenta de nuevo.'
            )
          );
        } else {
          reject(new UnauthorizedDomainError(window.location.hostname, firebaseConfig.projectId));
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  });

  const email = await resolveCalendarEmailFromToken(token);
  cachedAccessToken = token;
  cachedAccountEmail = email;
  return { account: { email }, accessToken: token };
}

export const initGoogleCalendarAuth = (
  onAuthChange: (account: GoogleCalendarAccount | null, hasToken: boolean) => void
) => {
  return onAuthStateChanged(auth, (user) => {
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
};

export const subscribeFirebaseGoogleUser = (
  onUserChange: (user: User | null) => void
) => {
  return onAuthStateChanged(auth, (user) => {
    onUserChange(user);
  });
};

export const getCurrentFirebaseGoogleUser = (): User | null => auth.currentUser;

export const signInGoogleAccount = async (): Promise<{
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
    return {
      session: {
        id: result.user.uid,
        email,
        authProvider: 'google',
      },
      accessToken: cachedAccessToken || '',
    };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const message = err instanceof Error ? err.message : '';

    if (
      code === 'auth/unauthorized-domain' ||
      code === 'auth/operation-not-allowed' ||
      code === 'auth/internal-error' ||
      message.includes('auth/unauthorized-domain')
    ) {
      try {
        const gisResult = await signInWithGisFallback();
        return {
          session: {
            id: `google_${gisResult.account.email.replace(/[^a-zA-Z0-9]/g, '_')}`,
            email: gisResult.account.email,
            authProvider: 'google',
          },
          accessToken: gisResult.accessToken,
        };
      } catch (gisErr: unknown) {
        if (gisErr instanceof UnauthorizedDomainError) {
          throw gisErr;
        }
        const gisMsg = gisErr instanceof Error ? gisErr.message : '';
        if (
          gisMsg.includes('Cerraste la ventana') ||
          gisMsg.includes('bloqueó la ventana')
        ) {
          throw gisErr;
        }
        throw new UnauthorizedDomainError(window.location.hostname, firebaseConfig.projectId);
      }
    }

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Cerraste la ventana de Google antes de completar el inicio de sesión.');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'El navegador bloqueó la ventana emergente. Habilita las ventanas emergentes e intenta de nuevo.'
      );
    }

    throw err;
  } finally {
    isSigningIn = false;
  }
};

export const signInGoogleCalendar = async (): Promise<{
  account: GoogleCalendarAccount;
  accessToken: string;
}> => {
  const res = await signInGoogleAccount();
  if (!res.accessToken) {
    // User signed in via Firebase without granting Calendar scope token; request via GIS
    return await signInWithGisFallback();
  }
  return {
    account: { email: res.session.email },
    accessToken: res.accessToken,
  };
};

export const signOutGoogleCalendar = async (): Promise<void> => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedAccountEmail = null;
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
    throw new Error('Tu sesión de Google Calendar expiró. Vuelve a conectarte.');
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`No se pudo crear el evento en Google Calendar: ${errText}`);
  }

  const created = await res.json();
  return { id: created.id, htmlLink: created.htmlLink };
}
