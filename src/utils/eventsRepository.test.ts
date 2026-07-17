import { describe, it, expect } from 'vitest';
import { normalizeEvent, assignRoles } from '@/utils/eventsRepository';

describe('normalizeEvent', () => {
  it('a paid event (ticket_price > 0) is not free', () => {
    const event = normalizeEvent({ id: '1', title: 'Paid Workshop', ticket_price: 200 });
    expect(event.isFree).toBe(false);
  });

  it('an online event is virtual', () => {
    const event = normalizeEvent({ id: '1', title: 'Webinar', is_online: true });
    expect(event.isVirtual).toBe(true);
  });

  it('resolves a storage path to a public URL via the injected resolver', () => {
    const event = normalizeEvent(
      { id: '1', title: 'X', image_url: 'covers/abc.png' },
      (path) => `https://cdn.test/${path}`,
    );
    expect(event.imageUrl).toBe('https://cdn.test/covers/abc.png');
  });

  it('passes through an image_url that is already a full URL', () => {
    const event = normalizeEvent(
      { id: '1', title: 'X', image_url: 'https://example.com/x.png' },
      () => 'SHOULD_NOT_BE_CALLED',
    );
    expect(event.imageUrl).toBe('https://example.com/x.png');
  });

  it('leaves imageUrl null when there is no image path', () => {
    const event = normalizeEvent({ id: '1', title: 'X' }, () => 'x');
    expect(event.imageUrl).toBeNull();
  });
});

describe('assignRoles', () => {
  const ev = (id: string) => normalizeEvent({ id, title: id });

  it('an event you created and also attend appears once, as creator', () => {
    const roled = assignRoles([ev('e1')], {
      creatorIds: ['e1'],
      hostIds: [],
      attendeeIds: ['e1'],
    });
    expect(roled).toHaveLength(1);
    expect(roled[0].role).toBe('creator');
  });

  it('an event you host and also attend is tagged host (host beats attendee)', () => {
    const roled = assignRoles([ev('e1')], {
      creatorIds: [],
      hostIds: ['e1'],
      attendeeIds: ['e1'],
    });
    expect(roled[0].role).toBe('host');
  });

  it('an event you only attend is tagged attendee', () => {
    const roled = assignRoles([ev('e1')], {
      creatorIds: [],
      hostIds: [],
      attendeeIds: ['e1'],
    });
    expect(roled[0].role).toBe('attendee');
  });
});
