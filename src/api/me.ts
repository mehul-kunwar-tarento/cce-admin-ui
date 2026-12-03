import { apiGet } from './client';
import type { Me } from './types';

export function getMe(): Promise<Me> {
  return apiGet<Me>('/me');
}
