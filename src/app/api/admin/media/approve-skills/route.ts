/**
 * /api/admin/media/approve-skills
 * اعتماد تقييم محلل الأداء الرياضي ومزامنة المهارات الست مباشرة مع جدول اللاعبين وإرسال إشعار فوري
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { authorizeAdmin } from '@/lib/api/admin-auth';
import { invalidateMediaCache } from '@/lib/media/media-cache';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clampStat(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  return Math.min(99, Math.max(1, Math.round(v)));
}

export async function POST(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const {
      r2Key,
      userId,
      skills,
      overallScore,
      dominantFoot,
      analystNotes,
      analysisText,
      mediaTitle,
    } = body;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'معرف اللاعب (userId) مطلوب' },
        { status: 400 },
      );
    }

    const db = getSupabaseAdmin();
    const now = new Date().toISOString();
    const adminId = auth.user.id || 'admin';

    // 1. تحديث حالة الميديا في جدول media_moderation (إذا توفر r2Key)
    if (r2Key) {
      const moderationData: Record<string, any> = {
        r2_key: r2Key,
        status: 'approved',
        reviewed_by: adminId,
        reviewed_at: now,
        notes: analystNotes || null,
        updated_at: now,
      };

      if (analysisText) moderationData.ai_analysis = analysisText;
      if (typeof overallScore === 'number' && Number.isFinite(overallScore)) {
        moderationData.ai_rating = Number((overallScore / 10).toFixed(1));
      }
      moderationData.ai_analyzed_at = now;

      const { error: modErr } = await db
        .from('media_moderation')
        .upsert(moderationData, { onConflict: 'r2_key' });

      if (modErr) {
        console.warn('[approve-skills] media_moderation error (non-fatal):', modErr.message);
      }
    }

    // 2. تحديث جدول اللاعبين (players) باستخدام الأعمدة الموجودة فعلياً فقط
    const playerUpdates: Record<string, any> = {
      updated_at: now,
      updatedAt: now,
    };

    if (skills && typeof skills === 'object') {
      const pace = clampStat(skills.pace);
      const shooting = clampStat(skills.shooting);
      const passing = clampStat(skills.passing);
      const dribbling = clampStat(skills.dribbling);
      const defending = clampStat(skills.defending);
      const physical = clampStat(skills.physical);

      if (pace !== undefined) playerUpdates.stats_pace = pace;
      if (shooting !== undefined) playerUpdates.stats_shooting = shooting;
      if (passing !== undefined) playerUpdates.stats_passing = passing;
      if (dribbling !== undefined) playerUpdates.stats_dribbling = dribbling;
      if (defending !== undefined) playerUpdates.stats_defending = defending;
      if (physical !== undefined) playerUpdates.stats_physical = physical;
    }

    if (dominantFoot) {
      playerUpdates.preferred_foot = dominantFoot;
      playerUpdates.foot = dominantFoot;
    }

    const { data: updatedPlayer, error: playerErr } = await db
      .from('players')
      .update(playerUpdates)
      .or(`id.eq.${userId},user_id.eq.${userId},uid.eq.${userId}`)
      .select(
        'id, full_name, stats_pace, stats_shooting, stats_passing, stats_dribbling, stats_defending, stats_physical, preferred_foot',
      )
      .limit(1);

    if (playerErr) {
      console.error('[approve-skills] players table update error:', playerErr);
      throw new Error('فشل تحديث بيانات مهارات اللاعب: ' + playerErr.message);
    }

    // 3. إرسال إشعار فوري للاعب بتحديث مهاراته واعتمادها
    try {
      const notifPayload = {
        id: crypto.randomUUID(),
        userId,
        accountType: 'player',
        title: '🌟 تم اعتماد تقييم أدائك الرياضي',
        message: `قام محلل أداء المنصة باعتماد تقييم مهاراتك الفنية${overallScore ? ` بدرجة إجمالية (${overallScore})` : ''} وتحديث رادار مهاراتك وبطاقتك الاحترافية.`,
        type: 'skills_assessed',
        link: '/dashboard/player/stats',
        actionUrl: '/dashboard/player/stats',
        metadata: {
          skills,
          overallScore,
          analystNotes,
          mediaTitle: mediaTitle || 'فيديو المهارات',
        },
        isRead: false,
        read: false,
        createdAt: now,
        updatedAt: now,
      };

      const { error: notifErr } = await db.from('notifications').insert([notifPayload]);
      if (notifErr) {
        console.warn('[approve-skills] Notification insert error (non-fatal):', notifErr.message);
      }
    } catch (notifErr) {
      console.warn('[approve-skills] Notification dispatch error (non-fatal):', notifErr);
    }

    invalidateMediaCache();

    return NextResponse.json({
      success: true,
      message: 'تم اعتماد تقييم الأداء بنجاح وتحديث مهارات اللاعب وإشعاره فورياً.',
      overallScore: overallScore ?? null,
      updatedPlayer: updatedPlayer?.[0] || null,
    });
  } catch (err: any) {
    console.error('[approve-skills] Server error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'حدث خطأ أثناء اعتماد التقييم' },
      { status: 500 },
    );
  }
}
