
const seen = new Map<string, number>();
const recentText = new Map<string, number>();

const TTL_MS = 10 * 60 * 1000;
const BURST_MS = 2000;

function cleanExpiredEntries(
  map: Map<string, number>,
  ttl: number,
  now: number,
): void {
  for (const [id, timestamp] of map) {
    if (now - timestamp > ttl) {
      map.delete(id);
    }
  }
}

export function isDuplicateEvent(key: string): boolean {
  const now = Date.now();

  cleanExpiredEntries(seen, TTL_MS, now);

  if (seen.has(key)) {
    return true;
  }

  seen.set(key, now);
  return false;
}

export function isDuplicateBurst(from: string, text: string): boolean {
  const key = `${from}:${text.toLowerCase().trim()}`;
  const now = Date.now();

  cleanExpiredEntries(recentText, BURST_MS, now);

  const last = recentText.get(key);

  if (last !== undefined && now - last < BURST_MS) {
    return true;
  }

  recentText.set(key, now);
  return false;
}

export function eventKey(
  idempotencyHeader: string | undefined,
  deliveryId: string | undefined,
  messageId: string | undefined,
  from: string,
  text: string,
): string {
  if (deliveryId) {
    return deliveryId;
  }

  if (idempotencyHeader && !isWeakIdempotencyKey(idempotencyHeader)) {
    return idempotencyHeader;
  }

  if (messageId && messageId !== "unknown") {
    return `msg_${messageId}`;
  }

  return `fallback_${from}_${text}_${Date.now()}`;
}

function isWeakIdempotencyKey(key: string): boolean {
  return (
    key === "msg_unknown" ||
    key.endsWith("_unknown") ||
    key === "unknown"
  );
}
