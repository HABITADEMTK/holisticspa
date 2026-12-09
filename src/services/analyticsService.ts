import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { isValidPageIdFormat } from '../data/defaultPages';
import {
  ClickCounterRecord,
  ClickTrackEvent,
  PAGE_FIELD_LIMITS,
  PageId,
  TrackedButtonKey,
} from '../types/pages';

const VALID_BUTTON_KEY_REGEX = /^(primary_cta|phone_cta|secondary_link|social_[0-7])$/;
const COUNTERS_COLLECTION = 'clickCounters';

function clampString(value: unknown, maxLength: number, fallback = ''): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  return str.slice(0, maxLength);
}

export function makeCounterId(pageId: PageId, buttonKey: TrackedButtonKey): string {
  return `${pageId}__${buttonKey}`;
}

function toEpochMs(value: unknown): number | null {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(value);
  }
  return null;
}

/**
 * Records a +1 click for a page CTA or social button.
 * Uses updateDoc(increment(1)) first (zero reads) and creates with count=1 if missing.
 * Never throws to callers so visitor navigation is never blocked.
 */
export async function trackButtonClick(event: ClickTrackEvent): Promise<void> {
  if (!isValidPageIdFormat(event.pageId)) return;
  if (!VALID_BUTTON_KEY_REGEX.test(event.buttonKey)) return;

  const counterId = makeCounterId(event.pageId, event.buttonKey);
  const docRef = doc(db, COUNTERS_COLLECTION, counterId);
  const cleanLabel = clampString(event.label, PAGE_FIELD_LIMITS.counterLabel, 'Enlace');
  const cleanPlatform = clampString(event.platform, PAGE_FIELD_LIMITS.counterPlatform, 'web');
  const cleanUrl = clampString(event.url, PAGE_FIELD_LIMITS.counterUrl, '');

  const updatePayload = {
    count: increment(1),
    label: cleanLabel,
    platform: cleanPlatform,
    url: cleanUrl,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(docRef, updatePayload);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'not-found' || String(err).includes('No document to update')) {
      try {
        await setDoc(docRef, {
          counterId,
          pageId: event.pageId,
          buttonKey: event.buttonKey,
          label: cleanLabel,
          platform: cleanPlatform,
          url: cleanUrl,
          count: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Handle rare first-click race condition by retrying increment once
        try {
          await updateDoc(docRef, updatePayload);
        } catch {
          // Silently ignore tracking failures for public visitors
        }
      }
    }
  }
}

/**
 * Admin-only: fetches all click counters across the site (bounded query).
 */
export async function fetchAllClickCounters(): Promise<ClickCounterRecord[]> {
  try {
    const q = query(collection(db, COUNTERS_COLLECTION), limit(200));
    const snapshot = await getDocs(q);

    return snapshot.docs
      .map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const buttonKey = String(data.buttonKey || 'primary_cta') as TrackedButtonKey;
        const pageId = String(data.pageId || 'home');
        return {
          counterId: docSnap.id,
          pageId,
          buttonKey,
          label: typeof data.label === 'string' ? data.label : 'Enlace',
          platform: typeof data.platform === 'string' ? data.platform : 'web',
          url: typeof data.url === 'string' ? data.url : '',
          count: typeof data.count === 'number' && Number.isFinite(data.count) ? data.count : 0,
          updatedAtMs: toEpochMs(data.updatedAt),
          lastResetAtMs: toEpochMs(data.lastResetAt),
        };
      })
      .sort((a, b) => b.count - a.count);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COUNTERS_COLLECTION);
  }
}

/**
 * Admin-only: manually resets a single button click counter back to 0.
 */
export async function resetClickCounter(counterId: string): Promise<void> {
  const docPath = `${COUNTERS_COLLECTION}/${counterId}`;
  try {
    await updateDoc(doc(db, COUNTERS_COLLECTION, counterId), {
      count: 0,
      updatedAt: serverTimestamp(),
      lastResetAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

/**
 * Admin-only: manually resets multiple click counters back to 0.
 */
export async function resetClickCountersBatch(counterIds: string[]): Promise<void> {
  if (counterIds.length === 0) return;
  await Promise.all(counterIds.map((id) => resetClickCounter(id)));
}
