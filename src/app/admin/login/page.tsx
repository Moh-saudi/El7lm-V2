'use client';

import { supabase } from '@/lib/supabase/config';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';

const SUPER_ADMIN_EMAILS = ['admin@el7lm.com', 'admin@elhilm.com'];

interface SyncedUserInput {
  id: string;
  accountType: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  isActive?: boolean | null;
  employeeId?: string | null;
  employeeRole?: string | null;
  role?: string | null;
  roleId?: string | null;
  permissions?: string[] | null;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    try {
      const remembered = localStorage.getItem('adminRememberMe') === 'true';
      const savedEmail = localStorage.getItem('adminEmail');
      if (remembered && savedEmail) {
        setEmail(savedEmail);
        setRememberMe(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const logSecurityEvent = async (event: string, details: Record<string, unknown>) => {
    try {
      const eventData = {
        event,
        details,
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
      };

      await Promise.race([
        supabase.from('security_logs').insert(eventData),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Log timeout')), 2000)),
      ]);
    } catch {
      // Non-fatal logging failure
    }
  };

  const buildSyncedUserPayload = (payload: SyncedUserInput) => ({
    id: payload.id,
    uid: payload.id,
    accountType: payload.accountType,
    name: payload.name || '',
    full_name: payload.name || '',
    email: payload.email || '',
    phone: payload.phone || '',
    isActive: payload.isActive !== false,
    employeeId: payload.employeeId ?? null,
    employeeRole: payload.employeeRole ?? null,
    role: payload.role ?? null,
    roleId: payload.roleId ?? null,
    permissions: payload.permissions ?? [],
    updatedAt: new Date().toISOString(),
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setError('يرجى إدخال البريد الإلكتروني وكلمة المرور');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const authPromise = supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      const { data: authData, error: authError } = await Promise.race([
        authPromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('انتهت مهلة الاتصال، يرجى المحاولة مرة أخرى')), 8000)
        ),
      ]);

      if (authError || !authData.user) {
        throw new Error(authError?.message || 'بيانات الدخول غير صحيحة');
      }

      const authUser = authData.user;
      const isSuperAdmin = SUPER_ADMIN_EMAILS.includes(cleanEmail);

      let authorized = false;
      let resolvedRole = isSuperAdmin ? 'super_admin' : 'admin';
      let currentLoginCount = 0;

      // 1) Check users table (explicit column projection)
      const { data: existingUser } = await supabase
        .from('users')
        .select(
          'id, accountType, name, full_name, email, phone, isActive, employeeId, employeeRole, role, roleId, permissions, loginCount'
        )
        .eq('id', authUser.id)
        .maybeSingle();

      if (existingUser) {
        if (existingUser.isActive === false) {
          throw new Error('تم إيقاف هذا الحساب الإداري، يرجى التواصل مع الإدارة العليا');
        }
        if (existingUser.accountType === 'admin' || existingUser.employeeId || isSuperAdmin) {
          authorized = true;
          resolvedRole = existingUser.employeeRole || existingUser.role || resolvedRole;
          currentLoginCount = Number(existingUser.loginCount || 0);
        }
      }

      // 2) Fallback: check employees + roles tables
      if (!authorized) {
        const { data: employeeData } = await supabase
          .from('employees')
          .select('id, name, email, phone, isActive, roleId, role')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (employeeData) {
          if (employeeData.isActive === false) {
            throw new Error('حساب الموظف غير نشط حالياً');
          }

          let rolePermissions: string[] = [];
          if (employeeData.roleId) {
            const { data: roleRow } = await supabase
              .from('roles')
              .select('permissions')
              .eq('id', employeeData.roleId)
              .maybeSingle();
            if (Array.isArray(roleRow?.permissions)) {
              rolePermissions = roleRow.permissions;
            }
          }

          const synced = buildSyncedUserPayload({
            id: authUser.id,
            accountType: 'admin',
            name: employeeData.name,
            email: employeeData.email || cleanEmail,
            phone: employeeData.phone,
            isActive: true,
            employeeId: employeeData.id,
            employeeRole: employeeData.role,
            role: employeeData.role,
            roleId: employeeData.roleId,
            permissions: rolePermissions,
          });

          await supabase.from('users').upsert(synced, { onConflict: 'id' });
          authorized = true;
          resolvedRole = employeeData.role || 'employee';
        }
      }

      // 3) Fallback: check admins table
      if (!authorized) {
        const { data: adminRow } = await supabase
          .from('admins')
          .select('id, name, full_name, email, phone, isActive, role, permissions')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (adminRow) {
          if (adminRow.isActive === false) {
            throw new Error('تم إيقاف هذا الحساب الإداري');
          }

          const synced = buildSyncedUserPayload({
            id: authUser.id,
            accountType: 'admin',
            name: adminRow.full_name || adminRow.name,
            email: adminRow.email || cleanEmail,
            phone: adminRow.phone,
            isActive: true,
            role: adminRow.role || 'admin',
            permissions: Array.isArray(adminRow.permissions) ? adminRow.permissions : [],
          });

          await supabase.from('users').upsert(synced, { onConflict: 'id' });
          authorized = true;
          resolvedRole = adminRow.role || 'admin';
        }
      }

      // 4) Super Admin fast-path sync if still absent from tables
      if (!authorized && isSuperAdmin) {
        const synced = buildSyncedUserPayload({
          id: authUser.id,
          accountType: 'admin',
          name: 'Super Admin',
          email: cleanEmail,
          isActive: true,
          role: 'super_admin',
          permissions: ['*'],
        });
        await supabase.from('users').upsert(synced, { onConflict: 'id' });
        authorized = true;
      }

      if (!authorized) {
        await supabase.auth.signOut();
        throw new Error('عذراً، هذا الحساب لا يملك صلاحية الدخول إلى لوحة الإدارة');
      }

      // Update last login metrics safely
      await supabase
        .from('users')
        .update({
          lastLogin: new Date().toISOString(),
          loginCount: currentLoginCount + 1,
        })
        .eq('id', authUser.id);

      try {
        if (rememberMe) {
          localStorage.setItem('adminRememberMe', 'true');
          localStorage.setItem('adminEmail', cleanEmail);
        } else {
          localStorage.removeItem('adminRememberMe');
          localStorage.removeItem('adminEmail');
        }
        sessionStorage.setItem('adminLoginSuccess', 'true');
        sessionStorage.setItem('adminLoginTime', new Date().toISOString());
      } catch {
        // Ignore storage errors
      }

      void logSecurityEvent('admin_login_success', {
        email: cleanEmail,
        role: resolvedRole,
        userId: authUser.id,
      });

      setSuccess('تم التحقق بنجاح، جارٍ التوجيه إلى لوحة الإدارة...');
      router.replace('/dashboard/admin');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'تعذر إتمام تسجيل الدخول، يرجى التحقق من البيانات والمحاولة مجدداً';

      const friendly =
        msg.includes('Invalid login credentials') || msg.includes('INVALID_LOGIN_CREDENTIALS')
          ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
          : msg;

      setError(friendly);
      void logSecurityEvent('admin_login_failed', { email: cleanEmail, reason: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="auth-portal min-h-[100dvh] w-full bg-[#f4f6f9] flex flex-col items-center py-6 px-4 sm:py-10 sm:px-6 font-cairo overflow-y-auto"
      dir="rtl"
    >
      <div className="my-auto w-full max-w-[440px] bg-white rounded-2xl border border-slate-200/90 shadow-[0_12px_40px_-16px_rgba(11,20,38,0.12)] overflow-hidden">
        {/* Executive Navy Header Band */}
        <div className="bg-[#0b1426] text-white px-7 py-6 relative overflow-hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 440 120"
            className="absolute inset-0 w-full h-full opacity-[0.09] pointer-events-none"
            preserveAspectRatio="none"
          >
            <circle cx="380" cy="60" r="75" fill="none" stroke="#10b981" strokeWidth="1.5" />
            <line x1="0" y1="60" x2="440" y2="60" stroke="#10b981" strokeWidth="1" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white">بوابة الإدارة</h1>
                <p className="text-xs text-slate-300">منصة الحلم · El7lm Admin</p>
              </div>
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              <span>الرئيسية</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-7">
          {error && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-[13px] font-semibold text-slate-700 mb-1.5"
              >
                البريد الإلكتروني الإداري
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-email"
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@el7lm.com"
                  required
                  disabled={loading}
                  className="w-full h-11 rounded-xl border border-slate-200 hover:border-slate-300 bg-white pr-10 pl-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0b1426]/10 focus:border-[#0b1426] transition-all disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[13px] font-semibold text-slate-700 mb-1.5"
              >
                كلمة المرور
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  className="w-full h-11 rounded-xl border border-slate-200 hover:border-slate-300 bg-white pr-10 pl-11 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0b1426]/10 focus:border-[#0b1426] transition-all disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={loading}
                  className="w-4 h-4 rounded border-slate-300 text-[#0b1426] focus:ring-[#0b1426]"
                />
                <span className="text-xs sm:text-[13px] text-slate-600">تذكر البريد على هذا الجهاز</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ التحقق...</span>
                </>
              ) : (
                <span>دخول لوحة الإدارة</span>
              )}
            </button>
          </form>
        </div>

        <div className="px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 text-center text-[11px] text-slate-400">
          وصول مقتصر على مسؤولي وموظفي منصة الحلم المصرح لهم
        </div>
      </div>
    </div>
  );
}
