import { describe, it, expect } from 'vitest';
import {
  normalizeNexus,
  normalizeNexusMember,
  canManageEvents,
  canManageCommunity,
  resolveNexusSlug,
  type NexusRole,
} from '@/utils/nexusRepository';

describe('normalizeNexus', () => {
  it('maps snake_case columns to camelCase fields', () => {
    const nexus = normalizeNexus({
      id: 'n1',
      slug: 'my-club',
      name: 'My Club',
      description: 'A cool club',
      avatar_url: 'a.png',
      banner_url: 'b.png',
      owner_id: 'u1',
      membership_type: 'one_time',
      membership_fee: 500,
      membership_period: 'monthly',
      gate_email_domains: ['iitb.ac.in'],
      gate_audience: 'women',
      gate_members_only: true,
      status: 'hidden',
    });
    expect(nexus).toEqual({
      id: 'n1',
      slug: 'my-club',
      name: 'My Club',
      description: 'A cool club',
      avatarUrl: 'a.png',
      bannerUrl: 'b.png',
      ownerId: 'u1',
      membershipType: 'one_time',
      membershipFee: 500,
      membershipPeriod: 'monthly',
      gateEmailDomains: ['iitb.ac.in'],
      gateAudience: 'women',
      gateMembersOnly: true,
      status: 'hidden',
    });
  });

  it('applies defaults for a minimal row', () => {
    const nexus = normalizeNexus({ id: 'n1', slug: 's', name: 'N', owner_id: 'u1' });
    expect(nexus.description).toBeNull();
    expect(nexus.avatarUrl).toBeNull();
    expect(nexus.bannerUrl).toBeNull();
    expect(nexus.membershipType).toBe('free');
    expect(nexus.membershipFee).toBeNull();
    expect(nexus.membershipPeriod).toBeNull();
    expect(nexus.gateEmailDomains).toEqual([]);
    expect(nexus.gateAudience).toBe('all');
    expect(nexus.gateMembersOnly).toBe(false);
    expect(nexus.status).toBe('active');
  });

  it('coerces gate_members_only to a real boolean', () => {
    expect(normalizeNexus({ id: '1', gate_members_only: 'true' }).gateMembersOnly).toBe(true);
    expect(normalizeNexus({ id: '1', gate_members_only: null }).gateMembersOnly).toBe(false);
    expect(normalizeNexus({ id: '1' }).gateMembersOnly).toBe(false);
  });
});

describe('normalizeNexusMember', () => {
  it('maps a member row to camelCase', () => {
    const member = normalizeNexusMember({
      user_id: 'u1',
      role: 'organiser',
      status: 'active',
      joined_at: '2026-07-17T00:00:00Z',
    });
    expect(member).toEqual({
      userId: 'u1',
      role: 'organiser',
      status: 'active',
      joinedAt: '2026-07-17T00:00:00Z',
    });
  });

  it('defaults role to member and status to active', () => {
    const member = normalizeNexusMember({ user_id: 'u1' });
    expect(member.role).toBe('member');
    expect(member.status).toBe('active');
    expect(member.joinedAt).toBeNull();
  });
});

describe('canManageEvents', () => {
  it('owner, admin, and organiser can manage events', () => {
    expect(canManageEvents('owner')).toBe(true);
    expect(canManageEvents('admin')).toBe(true);
    expect(canManageEvents('organiser')).toBe(true);
  });

  it('a plain member cannot manage events', () => {
    expect(canManageEvents('member')).toBe(false);
  });

  it('null / undefined / unknown roles cannot manage events', () => {
    expect(canManageEvents(null)).toBe(false);
    expect(canManageEvents(undefined)).toBe(false);
    expect(canManageEvents('guest' as unknown as NexusRole)).toBe(false);
  });
});

describe('canManageCommunity', () => {
  it('owner and admin can manage the community', () => {
    expect(canManageCommunity('owner')).toBe(true);
    expect(canManageCommunity('admin')).toBe(true);
  });

  it('organiser and member cannot manage the community', () => {
    expect(canManageCommunity('organiser')).toBe(false);
    expect(canManageCommunity('member')).toBe(false);
  });

  it('null / undefined / unknown roles cannot manage the community', () => {
    expect(canManageCommunity(null)).toBe(false);
    expect(canManageCommunity(undefined)).toBe(false);
    expect(canManageCommunity('guest' as unknown as NexusRole)).toBe(false);
  });
});

describe('resolveNexusSlug', () => {
  it('accepts a clean slug', () => {
    expect(resolveNexusSlug('my-club')).toEqual({ valid: true });
  });

  it('rejects a slug that is too short', () => {
    const result = resolveNexusSlug('ab');
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/at least 3/i);
  });

  it('rejects a slug longer than 60 characters', () => {
    const result = resolveNexusSlug('a'.repeat(61));
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/60 characters/i);
  });

  it('accepts a slug with numbers and single hyphens', () => {
    expect(resolveNexusSlug('club-2026')).toEqual({ valid: true });
  });
});
