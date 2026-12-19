import { api } from './client';
import { toSystemHealth } from './normalize';
import type { SystemHealth } from '@/types';

export async function getSystemHealth(): Promise<SystemHealth> {
  return toSystemHealth(await api.get<unknown>('/system/health'));
}

export async function getMessagingTopology(): Promise<{
  queues: Array<{ name: string; messages: number; consumers: number }>;
  exchanges: Array<{ name: string; type: string }>;
}> {
  return api.get('/system/messaging/topology');
}
