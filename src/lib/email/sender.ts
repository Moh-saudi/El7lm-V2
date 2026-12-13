import { Resend } from 'resend';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { EmailType, EmailLog } from '@/types/email';

const DEFAULT_EMAIL_FROM = process.env.EMAIL_FROM || 'El7lm <noreply@el7lm.com>';

export type { EmailType, EmailLog }; // Re-export for convenience if needed

export interface SendEmailOptions {
    to: string;
    subject: string;
    html: string;
    text?: string;
    type: EmailType;
    userName?: string; // For logging/metadata
    userId?: string;   // For logging/metadata
    metadata?: Record<string, any>;
    headers?: Record<string, string>;
}

const SYNTHETIC_DOMAINS = new Set([
    'el7lm.com',
    'elhilm.com',
    'hagzz.com',
    'placeholder.com',
    'placeholder.local',
    'example.com',
    'example.org',
    'example.net',
    'test.com',
    'localhost',
    'invalid',
]);

/**
 * Checks whether an email address looks like a real user-owned mailbox
 * and not a platform-generated placeholder/synthetic email.
 */
export function isRealEmail(email?: string | null): boolean {
    if (!email || typeof email !== 'string') return false;
    const normalized = email.trim().toLowerCase();
    if (!normalized || normalized.length > 254) return false;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized)) return false;

    const atIdx = normalized.lastIndexOf('@');
    const local = normalized.slice(0, atIdx);
    const domain = normalized.slice(atIdx + 1);

    if (!local || !domain) return false;
    if (SYNTHETIC_DOMAINS.has(domain)) return false;
    if (domain.includes('placeholder') || domain.endsWith('.local') || domain.endsWith('.invalid')) {
        return false;
    }
    if (/^(guest|user|phone)_\d{6,}$/.test(local)) return false;

    return true;
}

/**
 * Sends an email using Resend and logs the activity.
 */
export async function sendEmail(
    options: SendEmailOptions,
): Promise<{ success: boolean; id?: string; logId?: string; error?: any }> {
    const { to, subject, html, text, type, userId, userName, metadata, headers } = options;

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
        const missingErr = 'RESEND_API_KEY is not configured';
        console.error('❌ [EmailService]', missingErr);
        const logId = await logEmail({
            to,
            subject,
            type,
            status: 'failed',
            error: missingErr,
            userId,
            userName,
            metadata
        });
        return { success: false, logId, error: { message: missingErr } };
    }

    const resend = new Resend(apiKey);
    console.log(`📧 [EmailService] Preparing to send '${type}' email to ${to}`);

    try {
        // 1. Send via Resend using verified domain
        const { data, error } = await resend.emails.send({
            from: DEFAULT_EMAIL_FROM,
            replyTo: 'info@el7lm.com',
            to,
            subject,
            html,
            text: text || '', // Resend likes having a text fallback
            ...(headers && Object.keys(headers).length > 0 ? { headers } : {}),
        });

        if (error) {
            console.error('❌ [EmailService] Resend API Error:', error);

            const logId = await logEmail({
                to,
                subject,
                type,
                status: 'failed',
                error: error.message,
                userId,
                userName,
                metadata
            });

            return { success: false, logId, error };
        }

        console.log('✅ [EmailService] Email sent successfully via Resend:', data?.id);

        const logId = await logEmail({
            to,
            subject,
            type,
            status: 'success',
            resendId: data?.id,
            userId,
            userName,
            metadata
        });

        return { success: true, id: data?.id, logId };

    } catch (err: any) {
        console.error('💥 [EmailService] Unexpected Error:', err);

        const logId = await logEmail({
            to,
            subject,
            type,
            status: 'failed',
            error: err.message || 'Unknown error',
            userId,
            userName,
            metadata
        });

        return { success: false, logId, error: err };
    }
}

/**
 * Fetches live delivery event status for an email from Resend API (`last_event`).
 */
export async function checkResendEmailStatus(resendId: string): Promise<{
    ok: boolean;
    lastEvent: string | null;
    to?: string[];
    createdAt?: string;
    error?: string;
}> {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
        return { ok: false, lastEvent: null, error: 'RESEND_API_KEY is not configured' };
    }
    if (!resendId) {
        return { ok: false, lastEvent: null, error: 'Missing resendId' };
    }

    try {
        const res = await fetch(`https://api.resend.com/emails/${encodeURIComponent(resendId)}`, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${apiKey}`,
            },
            cache: 'no-store',
        });

        const data = await res.json().catch(() => null);
        if (!res.ok) {
            return {
                ok: false,
                lastEvent: null,
                error: data?.message || `HTTP ${res.status}`,
            };
        }

        return {
            ok: true,
            lastEvent: data?.last_event ? String(data.last_event) : null,
            to: Array.isArray(data?.to) ? data.to : undefined,
            createdAt: data?.created_at ? String(data.created_at) : undefined,
        };
    } catch (err: any) {
        return {
            ok: false,
            lastEvent: null,
            error: err?.message || 'Failed to query Resend API',
        };
    }
}

/**
 * Internal function to log email activity to Supabase.
 */
async function logEmail(data: Omit<EmailLog, 'id' | 'sentAt'>): Promise<string | undefined> {
    try {
        const id = crypto.randomUUID();
        const logEntry: EmailLog = {
            id,
            ...data,
            sentAt: Date.now(),
        };

        const db = getSupabaseAdmin();
        await db.from('email_logs').insert(logEntry);
        console.log('📝 [EmailService] Logged to Supabase');
        return id;
    } catch (logErr) {
        console.warn('⚠️ [EmailService] Failed to log email to Supabase:', logErr);
        return undefined;
    }
}
