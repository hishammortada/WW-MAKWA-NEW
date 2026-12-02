import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type StaffRole = 'OWNER' | 'DEPUTY' | 'MANAGER' | 'EMPLOYEE';

export interface StaffMember {
  user_id: string;
  email: string;
  role: StaffRole;
  permissions: Record<string, boolean>;
  is_active: boolean;
  created_at: string;
}

export const ROLE_LABELS_AR: Record<StaffRole, string> = {
  OWNER: 'المالك',
  DEPUTY: 'نائب المالك',
  MANAGER: 'مدير',
  EMPLOYEE: 'موظف',
};

export const PERMISSION_LABELS_AR: Record<string, string> = {
  orders: 'الطلبات',
  services: 'الخدمات والأسعار',
  reviews: 'التقييمات',
  reports: 'التقارير',
  settings: 'الإعدادات',
};

export const ALL_PERMISSIONS = ['orders', 'services', 'reviews', 'reports', 'settings'] as const;

export function permissionsForCaller(role: StaffRole): string[] {
  switch (role) {
    case 'OWNER':
      return [...ALL_PERMISSIONS];
    case 'DEPUTY':
      return ['orders', 'services', 'reviews', 'reports'];
    case 'MANAGER':
      return ['orders', 'reports'];
    default:
      return [];
  }
}

export function canManage(role: StaffRole, targetRole: StaffRole): boolean {
  switch (role) {
    case 'OWNER':
      return targetRole !== 'OWNER';
    case 'DEPUTY':
      return targetRole === 'MANAGER' || targetRole === 'EMPLOYEE';
    case 'MANAGER':
      return targetRole === 'EMPLOYEE';
    default:
      return false;
  }
}

export function assignableRoles(role: StaffRole): StaffRole[] {
  switch (role) {
    case 'OWNER':
      return ['DEPUTY', 'MANAGER', 'EMPLOYEE'];
    case 'DEPUTY':
      return ['MANAGER', 'EMPLOYEE'];
    case 'MANAGER':
      return ['EMPLOYEE'];
    default:
      return [];
  }
}

interface MeResult {
  authenticated: boolean;
  user_id: string;
  email: string | null;
  role: StaffRole | null;
  permissions: Record<string, boolean>;
}

export function useStaffRole(session: unknown) {
  const [me, setMe] = useState<MeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      setMe(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    supabase.functions
      .invoke<MeResult>('manage-users', { body: { action: 'me' } })
      .then(({ data, error: fnError }) => {
        if (!active) return;
        if (fnError || !data?.authenticated || !data.role) {
          setMe(null);
          setError(
            fnError?.message ||
              'هذا الحساب لا يملك دوراً في لوحة الإدارة. تواصل مع المالك.'
          );
        } else {
          setMe(data);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setMe(null);
        setError('حدث خطأ أثناء التحقق من الصلاحيات.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session]);

  return { me, loading, error };
}
