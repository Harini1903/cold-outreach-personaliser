export type AuthProvider = 'email' | 'google';
export type AuthMode = 'login' | 'signup';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  picture?: string;
  provider: AuthProvider;
}
