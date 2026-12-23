import { api } from './client';

export type Workspace = {
  user: { id: string; email: string };
  tenant: { id: string; name: string };
  role: string;
  is_demo: boolean;
};

/** Who is signed in and which company workspace they belong to. */
export async function getMe(): Promise<Workspace> {
  return api.get<Workspace>('/me');
}
