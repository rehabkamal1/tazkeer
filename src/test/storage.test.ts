import { beforeEach, describe, expect, it } from 'vitest';
import {
  authSessionStorage,
  getRememberSessionPreference,
  setRememberSessionPreference,
} from '@/lib/supabase/storage';

describe('محول تخزين الجلسة (تذكر جلستي)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('يخزن الجلسة في localStorage عند تفعيل تذكر الجلسة', () => {
    setRememberSessionPreference(true);
    expect(getRememberSessionPreference()).toBe(true);

    authSessionStorage.setItem('tazkeer-auth-token', 'token-local');
    expect(window.localStorage.getItem('tazkeer-auth-token')).toBe('token-local');
    expect(window.sessionStorage.getItem('tazkeer-auth-token')).toBeNull();
    expect(authSessionStorage.getItem('tazkeer-auth-token')).toBe('token-local');
  });

  it('يخزن الجلسة في sessionStorage عند تعطيل تذكر الجلسة', () => {
    setRememberSessionPreference(false);
    expect(getRememberSessionPreference()).toBe(false);

    authSessionStorage.setItem('tazkeer-auth-token', 'token-session');
    expect(window.sessionStorage.getItem('tazkeer-auth-token')).toBe('token-session');
    expect(window.localStorage.getItem('tazkeer-auth-token')).toBeNull();
    expect(authSessionStorage.getItem('tazkeer-auth-token')).toBe('token-session');

    authSessionStorage.removeItem('tazkeer-auth-token');
    expect(authSessionStorage.getItem('tazkeer-auth-token')).toBeNull();
  });
});
