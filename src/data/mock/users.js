/**
 * Mock users for Echo Safety authentication system.
 *
 * SECURITY NOTE: Password hashes below are MOCK/DEMO ONLY.
 * They use a simple deterministic "hash" for development demonstration.
 * DO NOT USE IN PRODUCTION. Real authentication must use server-side
 * bcrypt/argon2 hashing with proper salt (handled by Supabase or similar backend).
 */

const mockHash = (password) => `mock-hash-${password}`;

export const mockUsers = [
  {
    id: 1,
    name: 'Ahmed',
    email: 'ahmed@example.com',
    passwordHash: mockHash('password123'),
    role: 'user',
    volunteerStatus: null,
    createdAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 2,
    name: 'Youssef',
    email: 'youssef@example.com',
    passwordHash: mockHash('password123'),
    role: 'user',
    volunteerStatus: null,
    createdAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 3,
    name: 'Admin',
    email: 'admin@example.com',
    passwordHash: mockHash('admin123'),
    role: 'admin',
    volunteerStatus: null,
    createdAt: '2026-11-01T00:00:00Z',
  },
];