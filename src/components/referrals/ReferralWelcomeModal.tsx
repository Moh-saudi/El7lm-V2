'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Gift, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useTranslation } from '@/lib/i18n';
import { organizationReferralService } from '@/lib/organization/organization-referral-service';
import {
  claimDashboardPrompt,
  releaseDashboardPrompt,
} from '@/lib/ui/dashboard-prompt-queue';

interface ReferralWelcomeModalProps {
  playerId: string;
  playerName: string;
  onClose: () => void;
}

const PROMPT_ID = 'referral-welcome';
const AUTO_CLOSE_MS = 8000;

export default function ReferralWelcomeModal({
  playerId,
  playerName,
  onClose,
}: ReferralWelcomeModalProps) {
  const { t, isRTL } = useTranslation();
  const rt = (key: string) => t(`sharedComponents.referrals.${key}`);
  const [isVisible, setIsVisible] = useState(true);
  const [referralCode, setReferralCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const handleClose = useCallback(() => {
    if (dontShowAgain) {
      localStorage.setItem(`never_show_referral_modal_${playerId}`, 'true');
    }
    setIsVisible(false);
    releaseDashboardPrompt(PROMPT_ID);
    setTimeout(onClose, 250);
  }, [dontShowAgain, playerId, onClose]);

  useEffect(() => {
    claimDashboardPrompt(PROMPT_ID, 'modal');
    return () => releaseDashboardPrompt(PROMPT_ID);
  }, []);

  useEffect(() => {
    if (!isVisible || isPaused) return;
    const timer = setTimeout(() => {
      handleClose();
    }, AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [isVisible, isPaused, handleClose]);

  const handleSubmit = async () => {
    if (!referralCode.trim()) {
      toast.error(rt('codeRequired'));
      return;
    }

    try {
      setIsSubmitting(true);
      await organizationReferralService.createJoinRequest(
        playerId,
        { name: playerName, enteredAt: new Date().toISOString() },
        referralCode.trim()
      );
      toast.success(rt('requestSent'));
      handleClose();
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : rt('codeSendFailed');
      console.error('Error submitting referral code:', error);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          dir={isRTL ? 'rtl' : 'ltr'}
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => {
              if (!referralCode.trim()) setIsPaused(false);
            }}
            className="w-full max-w-[460px] max-h-[90dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl"
          >
            {/* Calm Dark Navy Header */}
            <div className="bg-[#0b1426] text-white px-6 py-5 relative">
              <button
                type="button"
                onClick={handleClose}
                aria-label={t('sharedComponents.otp.close')}
                className="absolute top-4 end-4 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5 pe-8">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <Gift className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white leading-snug">{rt('welcome')}</h2>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                    {rt('haveReferralCode')}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {/* Key Benefits */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
                <div className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900">{rt('joinAcademy')}:</strong>{' '}
                    {rt('joinAcademyBenefit')}
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900">{rt('betterOpportunities')}:</strong>{' '}
                    {rt('betterOpportunitiesBenefit')}
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-slate-900">{rt('fullSupport')}:</strong>{' '}
                    {rt('fullSupportBenefit')}
                  </span>
                </div>
              </div>

              {/* Referral Code Entry */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Input
                    placeholder={rt('codePlaceholder')}
                    value={referralCode}
                    onFocus={() => setIsPaused(true)}
                    onChange={(e) => {
                      setIsPaused(true);
                      setReferralCode(e.target.value.toUpperCase());
                    }}
                    className="flex-1 h-11 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm font-mono uppercase"
                    disabled={isSubmitting}
                  />
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting || !referralCode.trim()}
                    className="h-11 px-5 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white font-semibold text-sm disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    {isSubmitting ? rt('sending') : rt('joinNow')}
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClose}
                  className="w-full h-10 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold"
                >
                  {rt('noCodeNow')}
                </Button>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="dontShowAgain"
                      checked={dontShowAgain}
                      onCheckedChange={(checked) => setDontShowAgain(Boolean(checked))}
                      className="border-slate-300 data-[state=checked]:bg-[#0b1426] data-[state=checked]:border-[#0b1426]"
                    />
                    <label
                      htmlFor="dontShowAgain"
                      className="text-xs text-slate-500 cursor-pointer hover:text-slate-800 transition-colors"
                    >
                      {rt('doNotShowAgain')}
                    </label>
                  </div>
                  <span className="text-[11px] text-slate-400">{rt('addCodeLater')}</span>
                </div>
              </div>

              {/* Subtle Auto-Close Progress */}
              {!isPaused && (
                <div className="pt-1">
                  <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: '100%' }}
                      animate={{ width: '0%' }}
                      transition={{ duration: AUTO_CLOSE_MS / 1000, ease: 'linear' }}
                      className="h-full bg-emerald-500"
                    />
                  </div>
                  <p className="text-center text-slate-400 text-[11px] mt-1.5">
                    {rt('closesInSevenSeconds')}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
