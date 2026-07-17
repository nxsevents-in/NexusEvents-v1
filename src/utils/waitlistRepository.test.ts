import { describe, it, expect } from 'vitest';
import {
  normalizeWaitlistEntry,
  sortWaitlist,
  computePosition,
  isOfferExpired,
  offerSecondsRemaining,
  canJoinWaitlist,
  activeEntryFor,
  type WaitlistEntry,
} from '@/utils/waitlistRepository';

const entry = (over: Partial<WaitlistEntry> = {}): WaitlistEntry => ({
  id: 'w',
  eventId: 'e',
  userId: 'u',
  position: 0,
  status: 'waiting',
  customFieldResponses: null,
  paymentStatus: null,
  paymentRef: null,
  offeredAt: null,
  offerExpiresAt: null,
  createdAt: null,
  ...over,
});

const T0 = new Date('2026-07-17T12:00:00Z').getTime();

describe('normalizeWaitlistEntry', () => {
  it('maps snake_case columns to the normalized shape', () => {
    const e = normalizeWaitlistEntry({
      id: '1',
      event_id: 'e1',
      user_id: 'u1',
      position: '3',
      status: 'offered',
      custom_field_responses: { food: 'veg' },
      payment_status: 'captured',
      payment_ref: 'pay_123',
      offered_at: '2026-07-17T12:00:00Z',
      offer_expires_at: '2026-07-17T12:30:00Z',
      created_at: '2026-07-17T11:00:00Z',
    });
    expect(e).toMatchObject({
      id: '1',
      eventId: 'e1',
      userId: 'u1',
      position: 3,
      status: 'offered',
      customFieldResponses: { food: 'veg' },
      paymentStatus: 'captured',
      paymentRef: 'pay_123',
    });
  });

  it('falls back to waiting for an unknown status and 0 for a bad position', () => {
    const e = normalizeWaitlistEntry({ id: '1', status: 'bogus', position: 'x' });
    expect(e.status).toBe('waiting');
    expect(e.position).toBe(0);
  });
});

describe('sortWaitlist', () => {
  it('orders waiting (by position) before offered before terminal states', () => {
    const rows = [
      entry({ id: 'done', status: 'promoted' }),
      entry({ id: 'w2', status: 'waiting', position: 2 }),
      entry({ id: 'off', status: 'offered' }),
      entry({ id: 'w1', status: 'waiting', position: 1 }),
      entry({ id: 'gone', status: 'cancelled' }),
    ];
    expect(sortWaitlist(rows).map((e) => e.id)).toEqual([
      'w1', 'w2', 'off', 'done', 'gone',
    ]);
  });

  it('breaks position ties by arrival time', () => {
    const rows = [
      entry({ id: 'late', position: 0, createdAt: '2026-07-17T11:05:00Z' }),
      entry({ id: 'early', position: 0, createdAt: '2026-07-17T11:00:00Z' }),
    ];
    expect(sortWaitlist(rows).map((e) => e.id)).toEqual(['early', 'late']);
  });
});

describe('computePosition', () => {
  const rows = [
    entry({ id: 'a', userId: 'ua', status: 'waiting', position: 1 }),
    entry({ id: 'b', userId: 'ub', status: 'waiting', position: 2 }),
    entry({ id: 'c', userId: 'uc', status: 'waiting', position: 3 }),
    entry({ id: 'o', userId: 'uo', status: 'offered', position: 0 }),
  ];

  it('returns the 1-based rank among waiting entries', () => {
    expect(computePosition(rows, 'ua')).toBe(1);
    expect(computePosition(rows, 'ub')).toBe(2);
    expect(computePosition(rows, 'uc')).toBe(3);
  });

  it('ignores non-waiting entries when ranking', () => {
    // 'o' is offered, not waiting → no rank, and doesn't shift the others.
    expect(computePosition(rows, 'uo')).toBeNull();
  });

  it('returns null for a user not on the list', () => {
    expect(computePosition(rows, 'nobody')).toBeNull();
  });
});

describe('isOfferExpired', () => {
  it('is true only for an offered entry past its expiry', () => {
    const past = entry({ status: 'offered', offerExpiresAt: '2026-07-17T11:59:00Z' });
    const future = entry({ status: 'offered', offerExpiresAt: '2026-07-17T12:30:00Z' });
    expect(isOfferExpired(past, T0)).toBe(true);
    expect(isOfferExpired(future, T0)).toBe(false);
  });

  it('is false at the exact boundary minus, true at/after expiry', () => {
    const atExpiry = entry({ status: 'offered', offerExpiresAt: '2026-07-17T12:00:00Z' });
    expect(isOfferExpired(atExpiry, T0)).toBe(true); // <= now
  });

  it('is false for non-offer entries or offers with no expiry', () => {
    expect(isOfferExpired(entry({ status: 'waiting' }), T0)).toBe(false);
    expect(isOfferExpired(entry({ status: 'offered', offerExpiresAt: null }), T0)).toBe(false);
  });
});

describe('offerSecondsRemaining', () => {
  it('returns whole seconds left, clamped at 0', () => {
    const e = entry({ status: 'offered', offerExpiresAt: '2026-07-17T12:00:30Z' });
    expect(offerSecondsRemaining(e, T0)).toBe(30);
    const expired = entry({ status: 'offered', offerExpiresAt: '2026-07-17T11:59:00Z' });
    expect(offerSecondsRemaining(expired, T0)).toBe(0);
  });

  it('returns null when there is no live offer to count down', () => {
    expect(offerSecondsRemaining(entry({ status: 'waiting' }), T0)).toBeNull();
  });
});

describe('canJoinWaitlist', () => {
  it('blocks registered users', () => {
    expect(canJoinWaitlist(null, true)).toBe(false);
  });

  it('allows a user with no entry', () => {
    expect(canJoinWaitlist(null, false)).toBe(true);
  });

  it('blocks users already active (waiting/offered) or promoted', () => {
    expect(canJoinWaitlist(entry({ status: 'waiting' }), false)).toBe(false);
    expect(canJoinWaitlist(entry({ status: 'offered' }), false)).toBe(false);
    expect(canJoinWaitlist(entry({ status: 'promoted' }), false)).toBe(false);
  });

  it('allows re-joining from a terminal state', () => {
    expect(canJoinWaitlist(entry({ status: 'cancelled' }), false)).toBe(true);
    expect(canJoinWaitlist(entry({ status: 'declined' }), false)).toBe(true);
    expect(canJoinWaitlist(entry({ status: 'expired' }), false)).toBe(true);
  });
});

describe('activeEntryFor', () => {
  const rows = [
    entry({ id: 'old', userId: 'u', status: 'cancelled' }),
    entry({ id: 'live', userId: 'u', status: 'waiting' }),
    entry({ id: 'other', userId: 'x', status: 'offered' }),
  ];

  it('returns the active (waiting/offered) entry for the user', () => {
    expect(activeEntryFor(rows, 'u')?.id).toBe('live');
    expect(activeEntryFor(rows, 'x')?.id).toBe('other');
  });

  it('returns null when the user has only terminal entries', () => {
    expect(activeEntryFor([entry({ userId: 'u', status: 'expired' })], 'u')).toBeNull();
  });
});
