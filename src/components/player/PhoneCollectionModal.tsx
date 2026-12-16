'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronsUpDown, MessageCircle, Smartphone, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import {
  COUNTRIES_FROM_REGISTER,
  type Country,
  getLocalizedRegisterCountryName,
} from '@/data/countries-from-register';
import { useAuth } from '@/lib/firebase/auth-provider';
import { useTranslation } from '@/lib/i18n';
import { supabase } from '@/lib/supabase/config';
import {
  claimDashboardPrompt,
  releaseDashboardPrompt,
} from '@/lib/ui/dashboard-prompt-queue';
import { cn } from '@/lib/utils';

interface PhoneCollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  forceOpen?: boolean;
}

const PROMPT_ID = 'phone-collection';

export default function PhoneCollectionModal({
  isOpen,
  onClose,
  forceOpen = false,
}: PhoneCollectionModalProps) {
  const { t, locale, isRTL } = useTranslation();
  const pt = (key: string) => t(`sharedComponents.phoneCollection.${key}`);
  const { user, userData, refreshUserData } = useAuth();
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);
  const [whatsappCountry, setWhatsappCountry] = useState<Country | null>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [hasDifferentWhatsapp, setHasDifferentWhatsapp] = useState(false);
  const [error, setError] = useState('');

  const [openCountry, setOpenCountry] = useState(false);
  const [openWaCountry, setOpenWaCountry] = useState(false);

  // Coordinate exclusive modal slot
  useEffect(() => {
    if (!isOpen) {
      releaseDashboardPrompt(PROMPT_ID);
      return;
    }
    claimDashboardPrompt(PROMPT_ID, 'modal');
    return () => releaseDashboardPrompt(PROMPT_ID);
  }, [isOpen]);

  // Default country selection
  useEffect(() => {
    if (!selectedCountry) {
      const defaultCountry =
        COUNTRIES_FROM_REGISTER.find((c) => c.code === '+974') ||
        COUNTRIES_FROM_REGISTER[0];
      setSelectedCountry(defaultCountry);
      if (!whatsappCountry) setWhatsappCountry(defaultCountry);
    }
  }, [selectedCountry, whatsappCountry]);

  // Sync WhatsApp fields when using same number
  useEffect(() => {
    if (!hasDifferentWhatsapp) {
      setWhatsappNumber(phoneNumber);
      setWhatsappCountry(selectedCountry);
    }
  }, [phoneNumber, hasDifferentWhatsapp, selectedCountry]);

  const handleDismiss = () => {
    if (user?.id && typeof window !== 'undefined') {
      sessionStorage.setItem(`phone_prompt_snoozed_${user.id}`, 'true');
    }
    releaseDashboardPrompt(PROMPT_ID);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user) return;
    if (!selectedCountry) {
      setError(pt('countryRequired'));
      return;
    }

    const cleanPhone = phoneNumber.replace(/\D/g, '').replace(/^0+/, '');
    const cleanWhatsApp = whatsappNumber.replace(/\D/g, '').replace(/^0+/, '');

    if (!cleanPhone) {
      setError(pt('phoneRequired'));
      return;
    }

    const selectedName = getLocalizedRegisterCountryName(selectedCountry.name, locale);
    const phonePattern = new RegExp(selectedCountry.phonePattern);
    if (!phonePattern.test(cleanPhone) && cleanPhone.length !== selectedCountry.phoneLength) {
      setError(
        pt('phoneLength')
          .replace('{{count}}', String(selectedCountry.phoneLength))
          .replace('{{country}}', selectedName)
      );
      return;
    }

    if (hasDifferentWhatsapp) {
      if (!cleanWhatsApp) {
        setError(pt('whatsappRequired'));
        return;
      }
      if (!whatsappCountry) {
        setError(pt('whatsappCountryRequired'));
        return;
      }

      const waName = getLocalizedRegisterCountryName(whatsappCountry.name, locale);
      const waPattern = new RegExp(whatsappCountry.phonePattern);
      if (!waPattern.test(cleanWhatsApp) && cleanWhatsApp.length !== whatsappCountry.phoneLength) {
        setError(
          pt('whatsappLength')
            .replace('{{count}}', String(whatsappCountry.phoneLength))
            .replace('{{country}}', waName)
        );
        return;
      }
    }

    try {
      setLoading(true);
      const fullPhone = `${selectedCountry.code}${cleanPhone}`;
      const waCode = hasDifferentWhatsapp ? whatsappCountry?.code : selectedCountry.code;
      const fullWa = `${waCode || selectedCountry.code}${cleanWhatsApp || cleanPhone}`;

      const updateData = {
        phone: fullPhone,
        country: selectedCountry.name,
        countryCode: selectedCountry.code,
        whatsapp: fullWa,
        whatsappCountry: hasDifferentWhatsapp ? whatsappCountry?.name : selectedCountry.name,
        whatsappCountryCode: waCode,
        phoneNumber: fullPhone,
        updatedAt: new Date().toISOString(),
        phoneVerified: false,
        profileUpdateRequested: false,
      };

      const accountType = userData?.accountType as string;
      const collectionName = accountType === 'user' ? 'users' : `${accountType || 'player'}s`;

      await supabase.from(collectionName).upsert({ id: user.id, ...updateData });

      if (collectionName !== 'users') {
        try {
          await supabase.from('users').upsert({ id: user.id, ...updateData });
        } catch (syncErr) {
          console.warn('Could not sync to users collection', syncErr);
        }
      }

      toast.success(pt('saved'));
      if (refreshUserData) {
        await refreshUserData();
      }
      releaseDashboardPrompt(PROMPT_ID);
      onClose();
      router.refresh();
    } catch (err: unknown) {
      console.error('Error updating phone:', err);
      setError(pt('saveFailed'));
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const selectedLabel = selectedCountry
    ? getLocalizedRegisterCountryName(selectedCountry.name, locale)
    : pt('selectCountry');

  const whatsappLabel = whatsappCountry
    ? getLocalizedRegisterCountryName(whatsappCountry.name, locale)
    : pt('selectCountry');

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          dir={isRTL ? 'rtl' : 'ltr'}
          onClick={() => !forceOpen && handleDismiss()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[90dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl"
          >
            {/* Navy Executive Header */}
            <div className="bg-[#0b1426] text-white px-6 py-5 relative">
              <button
                type="button"
                onClick={handleDismiss}
                aria-label={t('sharedComponents.otp.close')}
                className="absolute top-4 end-4 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5 pe-8">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white leading-snug">{pt('title')}</h2>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{pt('description')}</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Localized Country Selector */}
              <div>
                <Label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                  {pt('country')}
                </Label>
                <Popover open={openCountry} onOpenChange={setOpenCountry}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={openCountry}
                      className="w-full justify-between h-11 rounded-xl border-slate-200 bg-white text-slate-900 hover:bg-slate-50 px-3.5 font-medium"
                    >
                      <span className="truncate">{selectedLabel}</span>
                      <span className="flex items-center gap-2 shrink-0">
                        {selectedCountry && (
                          <span
                            className="text-xs font-mono font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md"
                            dir="ltr"
                          >
                            {selectedCountry.code}
                          </span>
                        )}
                        <ChevronsUpDown className="h-4 w-4 text-slate-400" />
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0 z-[10060]" align="start">
                    <Command>
                      <CommandInput
                        placeholder={pt('searchCountry')}
                        className={isRTL ? 'h-9 text-right' : 'h-9 text-left'}
                      />
                      <CommandList>
                        <CommandEmpty>{pt('countryNotFound')}</CommandEmpty>
                        <CommandGroup>
                          {COUNTRIES_FROM_REGISTER.map((country) => {
                            const localizedName = getLocalizedRegisterCountryName(country.name, locale);
                            const isSelected = selectedCountry?.name === country.name;
                            return (
                              <CommandItem
                                key={country.name}
                                value={`${localizedName} ${country.name} ${country.code}`}
                                onSelect={() => {
                                  setSelectedCountry(country);
                                  setOpenCountry(false);
                                }}
                                className="flex items-center justify-between cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <Check
                                    className={cn(
                                      'h-4 w-4 shrink-0 text-emerald-600',
                                      isSelected ? 'opacity-100' : 'opacity-0'
                                    )}
                                  />
                                  <span className="truncate">{localizedName}</span>
                                </div>
                                <span className="text-xs font-mono text-slate-400 shrink-0" dir="ltr">
                                  {country.code}
                                </span>
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Phone Number */}
              <div>
                <Label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                  {pt('phone')}
                </Label>
                <div className="flex items-center gap-2" dir="ltr">
                  <div className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs font-mono font-semibold text-slate-700 shrink-0 min-w-[72px]">
                    {selectedCountry?.code || '+974'}
                  </div>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    placeholder="5xxxxxxx"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                    className="flex-1 h-11 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium focus:border-[#0b1426]"
                    required
                  />
                </div>
              </div>

              {/* Different WhatsApp Number Toggle */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                      <MessageCircle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <Label
                        htmlFor="whatsapp-switch"
                        className="text-xs font-bold text-slate-800 cursor-pointer block"
                      >
                        {pt('differentWhatsapp')}
                      </Label>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {pt('differentWhatsappDescription')}
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="whatsapp-switch"
                    checked={hasDifferentWhatsapp}
                    onCheckedChange={setHasDifferentWhatsapp}
                    className="data-[state=checked]:bg-emerald-600 shrink-0"
                  />
                </div>

                <AnimatePresence>
                  {hasDifferentWhatsapp && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                      exit={{ opacity: 0, height: 0, marginTop: 0 }}
                      className="overflow-hidden space-y-3"
                    >
                      <div>
                        <Label className="block text-xs font-semibold text-slate-600 mb-1">
                          {pt('whatsappCountry')}
                        </Label>
                        <Popover open={openWaCountry} onOpenChange={setOpenWaCountry}>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              role="combobox"
                              aria-expanded={openWaCountry}
                              className="w-full justify-between h-10 rounded-xl border-slate-200 bg-white text-slate-900 hover:bg-slate-50 text-xs font-medium"
                            >
                              <span className="truncate">{whatsappLabel}</span>
                              <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent
                            className="w-[var(--radix-popover-trigger-width)] p-0 z-[10060]"
                            align="start"
                          >
                            <Command>
                              <CommandInput
                                placeholder={pt('searchCountry')}
                                className={isRTL ? 'h-9 text-right' : 'h-9 text-left'}
                              />
                              <CommandList>
                                <CommandEmpty>{pt('countryNotFound')}</CommandEmpty>
                                <CommandGroup>
                                  {COUNTRIES_FROM_REGISTER.map((country) => {
                                    const localizedName = getLocalizedRegisterCountryName(
                                      country.name,
                                      locale
                                    );
                                    const isSelected = whatsappCountry?.name === country.name;
                                    return (
                                      <CommandItem
                                        key={country.name}
                                        value={`${localizedName} ${country.name} ${country.code}`}
                                        onSelect={() => {
                                          setWhatsappCountry(country);
                                          setOpenWaCountry(false);
                                        }}
                                        className="flex items-center justify-between cursor-pointer"
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <Check
                                            className={cn(
                                              'h-4 w-4 shrink-0 text-emerald-600',
                                              isSelected ? 'opacity-100' : 'opacity-0'
                                            )}
                                          />
                                          <span className="truncate">{localizedName}</span>
                                        </div>
                                        <span className="text-xs font-mono text-slate-400 shrink-0" dir="ltr">
                                          {country.code}
                                        </span>
                                      </CommandItem>
                                    );
                                  })}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                      </div>

                      <div className="flex items-center gap-2" dir="ltr">
                        <div className="h-10 px-3 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-xs font-mono font-semibold text-slate-700 shrink-0 min-w-[68px]">
                          {whatsappCountry?.code || selectedCountry?.code || '+974'}
                        </div>
                        <Input
                          type="tel"
                          inputMode="numeric"
                          placeholder="5xxxxxxx"
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value.replace(/\D/g, ''))}
                          className="flex-1 h-10 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 text-sm"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {error && (
                <div className="p-3 text-xs font-medium text-rose-700 bg-rose-50 rounded-xl border border-rose-200">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <Button
                  type="submit"
                  className="flex-1 h-11 bg-[#0b1426] hover:bg-[#13203b] text-white rounded-xl font-semibold text-sm transition-colors"
                  disabled={loading}
                >
                  {loading ? pt('saving') : pt('saveConfirm')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDismiss}
                  disabled={loading}
                  className="h-11 px-4 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 text-sm font-medium"
                >
                  {t('sharedComponents.pushNotifications.later')}
                </Button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
