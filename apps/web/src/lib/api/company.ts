import { api } from './client';
import type { CompanyProfile } from '@/types';

export async function getCompanyProfile(): Promise<CompanyProfile> {
  const response = await api.get<{ profile?: Partial<CompanyProfile> }>('/company/profile');
  return { name: '', ...(response.profile ?? {}) } as CompanyProfile;
}

export async function updateCompanyProfile(profile: Partial<CompanyProfile>): Promise<CompanyProfile> {
  const response = await api.put<{ profile?: Partial<CompanyProfile> }>('/company/profile', { profile });
  return { name: '', ...(response.profile ?? {}) } as CompanyProfile;
}
