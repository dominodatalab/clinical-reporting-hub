import { api } from '../client';
import type { User } from '../types/users';

/** Fetches the current user's information.
 *
 * @returns A promise that resolves to the current user's information.
 */
export function getCurrentUser(): Promise<User> {
  return api.get<User>('api/v1/users/self');
}

/** Lists all users in the system.
 *
 * @returns A promise that resolves to a list of users.
 */
export function listUsers(): Promise<User[]> {
  return api.get<User[]>('api/v1/users');
}
