import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

// Strict in-memory caching ONLY (never localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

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

export const initGoogleCalendarAuth = (
  onAuthChange: (user: User | null, hasToken: boolean) => void
) => {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthChange(user, true);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthChange(user, false);
      }
    } else {
      cachedAccessToken = null;
      onAuthChange(null, false);
    }
  });
};

export const signInGoogleCalendar = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('No se recibió token de acceso de Google Calendar.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const signOutGoogleCalendar = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

export const getGoogleCalendarToken = (): string | null => cachedAccessToken;
export const getCurrentGoogleUser = (): User | null => auth.currentUser;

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
    throw new Error('Tu sesión de Google Calendar expiró. Vuelve a conectarte.');
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error al leer Google Calendar (${res.status}): ${errText}`);
  }

  const data = await res.json();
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
    throw new Error('Tu sesión de Google Calendar expiró. Vuelve a conectarte.');
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`No se pudo crear el evento en Google Calendar: ${errText}`);
  }

  const created = await res.json();
  return { id: created.id, htmlLink: created.htmlLink };
}
