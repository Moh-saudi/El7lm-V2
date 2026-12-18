'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  X,
  Calendar,
  MapPin,
  Users,
  Clock,
  CheckCircle2,
  Share2,
  Copy,
  BedDouble,
  Utensils,
  Bus,
  Loader2,
  Target,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  Download,
  Globe,
  Maximize2,
  Mail,
} from 'lucide-react';
import { toast } from 'sonner';
import { Opportunity } from '@/types/opportunities';
import { useAuth } from '@/lib/supabase/auth-provider';
import { supabase } from '@/lib/supabase/config';
import { getSupabaseImageUrl } from '@/lib/supabase/image-utils';
import { authenticatedFetch } from '@/lib/api/authenticated-fetch';
import { incrementViewCount } from '@/lib/supabase/opportunities';
import { FOOTBALL_POSITIONS, getPositionLabel } from '@/lib/opportunities/config';
import SendMessageButton from '@/components/messaging/SendMessageButton';
import {
  OPPORTUNITY_TYPE_VISUALS,
  EL7LM_PLAY_STORE_URL,
  formatFeeBadge,
  getOpportunityTypeLabel,
  getDeadlineInfo,
  formatShortDate,
  getOpportunityPublicUrl,
  normalizeExternalUrl,
  getSocialPlatformLabel,
} from './opportunity-utils';
import { getCountryDisplayName } from './countries';
import { OpportunityCountryFlag } from './OpportunityCountryFlag';

const MODAL_COPY: Record<string, Record<string, string>> = {
  ar: {
    dates: 'التواريخ',
    deadline: 'آخر موعد',
    ageGroup: 'العمر',
    years: 'سنة',
    allAges: 'كل الأعمار',
    fee: 'الرسوم',
    free: 'مجاناً',
    allPositions: 'كل المراكز',
    housing: 'إقامة',
    meals: 'وجبات',
    transport: 'انتقالات',
    about: 'تفاصيل الفرصة',
    requirements: 'الشروط والمتطلبات',
    copyLink: 'نسخ الرابط',
    copied: 'تم نسخ الرابط',
    shareWa: 'واتساب',
    openPage: 'صفحة مستقلة',
    openImage: 'تكبير الصورة',
    applyNow: 'التقديم على الفرصة',
    appliedDone: 'تم التقديم بنجاح',
    closedLabel: 'انتهى التقديم',
    messageOrg: 'مراسلة',
    applyTitle: 'تأكيد إرسال ملفك الرياضي',
    guestApplyTitle: 'التقديم يتطلب التسجيل بحساب Google',
    googleRequiredHint:
      'سجّل دخولك بضغطة واحدة بحساب Google لتوثيق بريدك الإلكتروني واستلام تأكيد التقديم والإشعارات اليومية للفرص الجديدة مباشرة.',
    verifiedEmailLabel: 'البريد الإلكتروني الموثّق:',
    emailSentNotice: 'تم إرسال رسالة تأكيد تفاصيل الفرصة إلى بريدك الإلكتروني:',
    autoProfile: 'بياناتك الأساسية للتقديم:',
    googleBtn: 'المتابعة والتقديم بحساب Google',
    fullName: 'الاسم الكامل',
    fullNamePh: 'اكتب اسمك الثلاثي',
    position: 'المركز',
    selectPosition: 'اختر المركز',
    generalPosition: 'متعدد المراكز / عام',
    phone: 'رقم الهاتف (واتساب)',
    phonePh: '+201012345678',
    age: 'العمر',
    agePh: '18',
    appNotice:
      'ملاحظة: يمكنك الاطلاع على بيانات طلبك ومتابعته واستكمال ملفك الرياضي عبر تطبيق الحلم باستخدام رقم الهاتف.',
    downloadApp: 'تحميل تطبيق الحلم (Google Play)',
    registeredPhone: 'الرقم المسجل:',
    notePlaceholder: 'ملاحظة مختصرة للمنظم (اختياري)...',
    cancel: 'تراجع',
    submitApply: 'تأكيد التقديم',
    applySuccess: 'تم إرسال طلبك بنجاح!',
    applySuccessSub: 'وصل ملفك للجهة المنظمة وسيصلك إشعار فور مراجعته.',
    guestApplySuccessSub:
      'تم تسجيل تقديمك بنجاح. للاطلاع على بياناتك ومتابعة حالة الطلب واستكمال ملفك الرياضي افتح تطبيق الحلم برقم الهاتف الذي سجّلت به.',
    applyError: 'تعذر إرسال الطلب، حاول مرة أخرى',
    errName: 'يرجى كتابة الاسم الكامل',
    errPos: 'يرجى اختيار المركز',
    errPhone: 'يرجى إدخال رقم هاتف صحيح مع رمز الدولة',
    errAge: 'يرجى إدخال عمر صحيح بين 6 و 50 سنة',
    close: 'إغلاق',
  },
  en: {
    dates: 'Dates',
    deadline: 'Deadline',
    ageGroup: 'Age',
    years: 'yrs',
    allAges: 'All ages',
    fee: 'Fee',
    free: 'Free',
    allPositions: 'All positions',
    housing: 'Housing',
    meals: 'Meals',
    transport: 'Transport',
    about: 'Details',
    requirements: 'Requirements',
    copyLink: 'Copy link',
    copied: 'Link copied',
    shareWa: 'WhatsApp',
    openPage: 'Full page',
    openImage: 'Full image',
    applyNow: 'Apply Now',
    appliedDone: 'Application Sent',
    closedLabel: 'Closed',
    messageOrg: 'Message',
    applyTitle: 'Confirm Application',
    guestApplyTitle: 'Sign in with Google to Apply',
    googleRequiredHint:
      'Continue with your Google account so we can verify your email, send instant application confirmation, and notify you daily about new opportunities.',
    verifiedEmailLabel: 'Verified email:',
    emailSentNotice: 'A confirmation email was sent to:',
    autoProfile: 'Your basic application details:',
    googleBtn: 'Continue with Google',
    fullName: 'Full Name',
    fullNamePh: 'Enter your full name',
    position: 'Position',
    selectPosition: 'Select position',
    generalPosition: 'All-round / General',
    phone: 'Phone (WhatsApp)',
    phonePh: '+201012345678',
    age: 'Age',
    agePh: '18',
    appNotice:
      'Note: View your application details and complete your full player profile in the El7lm mobile app using your phone number.',
    downloadApp: 'Get El7lm App (Google Play)',
    registeredPhone: 'Registered phone:',
    notePlaceholder: 'Optional short note to organizer...',
    cancel: 'Cancel',
    submitApply: 'Confirm & Send',
    applySuccess: 'Application submitted!',
    applySuccessSub: 'Your profile has been delivered to the organizer.',
    guestApplySuccessSub:
      'Your application is registered. Open the El7lm app and sign in with your phone number to view your details and complete your profile.',
    applyError: 'Could not submit application',
    errName: 'Please enter your full name',
    errPos: 'Please select a position',
    errPhone: 'Please enter a valid phone number with country code',
    errAge: 'Please enter a valid age between 6 and 50',
    close: 'Close',
  },
  fr: {
    dates: 'Dates',
    deadline: 'Date limite',
    ageGroup: 'Âge',
    years: 'ans',
    allAges: 'Tous âges',
    fee: 'Frais',
    free: 'Gratuit',
    allPositions: 'Tous postes',
    housing: 'Hébergement',
    meals: 'Repas',
    transport: 'Transport',
    about: "Détails de l'opportunité",
    requirements: 'Conditions requises',
    copyLink: 'Copier le lien',
    copied: 'Lien copié',
    shareWa: 'WhatsApp',
    openPage: 'Page complète',
    openImage: "Voir l'affiche",
    applyNow: 'Postuler maintenant',
    appliedDone: 'Candidature envoyée',
    closedLabel: 'Inscriptions fermées',
    messageOrg: 'Message',
    applyTitle: 'Confirmer votre candidature',
    guestApplyTitle: 'Connexion Google requise pour postuler',
    googleRequiredHint:
      'Connectez-vous avec Google pour vérifier votre e-mail, recevoir une confirmation immédiate et les alertes quotidiennes des nouvelles opportunités.',
    verifiedEmailLabel: 'E-mail vérifié :',
    emailSentNotice: 'Un e-mail de confirmation a été envoyé à :',
    autoProfile: 'Vos informations de candidature :',
    googleBtn: 'Continuer avec Google',
    fullName: 'Nom complet',
    fullNamePh: 'Votre nom complet',
    position: 'Poste',
    selectPosition: 'Choisir le poste',
    generalPosition: 'Polyvalent / Général',
    phone: 'Téléphone (WhatsApp)',
    phonePh: '+33612345678',
    age: 'Âge',
    agePh: '18',
    appNotice:
      "Remarque : consultez vos informations et complétez votre profil sportif via l'application El7lm avec votre numéro de téléphone.",
    downloadApp: "Télécharger l'app El7lm (Google Play)",
    registeredPhone: 'Numéro enregistré :',
    notePlaceholder: "Note facultative pour l'organisateur...",
    cancel: 'Annuler',
    submitApply: 'Envoyer la candidature',
    applySuccess: 'Candidature envoyée !',
    applySuccessSub: "Votre profil sportif a été transmis à l'organisateur.",
    guestApplySuccessSub:
      "Candidature enregistrée. Ouvrez l'app El7lm avec votre téléphone pour consulter et compléter votre profil.",
    applyError: "Échec de l'envoi",
    errName: 'Veuillez saisir votre nom complet',
    errPos: 'Veuillez choisir votre poste',
    errPhone: 'Veuillez saisir un numéro valide avec indicatif',
    errAge: 'Veuillez saisir un âge entre 6 et 50 ans',
    close: 'Fermer',
  },
  es: {
    dates: 'Fechas',
    deadline: 'Cierre',
    ageGroup: 'Edad',
    years: 'años',
    allAges: 'Todas las edades',
    fee: 'Cuota',
    free: 'Gratis',
    allPositions: 'Todas las posiciones',
    housing: 'Alojamiento',
    meals: 'Comidas',
    transport: 'Transporte',
    about: 'Detalles',
    requirements: 'Requisitos',
    copyLink: 'Copiar enlace',
    copied: 'Enlace copiado',
    shareWa: 'WhatsApp',
    openPage: 'Página completa',
    openImage: 'Ver imagen',
    applyNow: 'Solicitar ahora',
    appliedDone: 'Solicitud enviada',
    closedLabel: 'Cerrado',
    messageOrg: 'Mensaje',
    applyTitle: 'Confirmar solicitud',
    guestApplyTitle: 'Inicia sesión con Google para postular',
    googleRequiredHint:
      'Continúa con Google para verificar tu correo, recibir confirmación inmediata y alertas diarias de nuevas oportunidades.',
    verifiedEmailLabel: 'Correo verificado:',
    emailSentNotice: 'Se envió un correo de confirmación a:',
    autoProfile: 'Tus datos básicos para postular:',
    googleBtn: 'Continuar con Google',
    fullName: 'Nombre completo',
    fullNamePh: 'Escribe tu nombre completo',
    position: 'Posición',
    selectPosition: 'Elegir posición',
    generalPosition: 'Polivalente / General',
    phone: 'Teléfono (WhatsApp)',
    phonePh: '+34612345678',
    age: 'Edad',
    agePh: '18',
    appNotice:
      'Nota: puedes consultar tu solicitud y completar tu perfil deportivo desde la app El7lm usando tu número de teléfono.',
    downloadApp: 'Descargar app El7lm (Google Play)',
    registeredPhone: 'Teléfono registrado:',
    notePlaceholder: 'Nota opcional para el organizador...',
    cancel: 'Cancelar',
    submitApply: 'Confirmar envío',
    applySuccess: '¡Solicitud enviada!',
    applySuccessSub: 'Tu perfil deportivo ha sido enviado al organizador.',
    guestApplySuccessSub:
      'Solicitud registrada. Abre la app El7lm con tu teléfono para ver tus datos y completar tu perfil.',
    applyError: 'Error al enviar la solicitud',
    errName: 'Ingresa tu nombre completo',
    errPos: 'Selecciona tu posición',
    errPhone: 'Ingresa un teléfono válido con código de país',
    errAge: 'Ingresa una edad válida entre 6 y 50',
    close: 'Cerrar',
  },
  pt: {
    dates: 'Datas',
    deadline: 'Prazo',
    ageGroup: 'Idade',
    years: 'anos',
    allAges: 'Todas as idades',
    fee: 'Taxa',
    free: 'Grátis',
    allPositions: 'Todas as posições',
    housing: 'Alojamento',
    meals: 'Refeições',
    transport: 'Transporte',
    about: 'Detalhes',
    requirements: 'Requisitos',
    copyLink: 'Copiar link',
    copied: 'Link copiado',
    shareWa: 'WhatsApp',
    openPage: 'Página completa',
    openImage: 'Ver imagem',
    applyNow: 'Candidatar-se',
    appliedDone: 'Candidatura enviada',
    closedLabel: 'Encerrado',
    messageOrg: 'Mensagem',
    applyTitle: 'Confirmar candidatura',
    guestApplyTitle: 'Entre com Google para se candidatar',
    googleRequiredHint:
      'Continue com a sua conta Google para verificar o seu e-mail, receber confirmação imediata e alertas diários de novas oportunidades.',
    verifiedEmailLabel: 'E-mail verificado:',
    emailSentNotice: 'Um e-mail de confirmação foi enviado para:',
    autoProfile: 'Os seus dados básicos:',
    googleBtn: 'Continuar com Google',
    fullName: 'Nome completo',
    fullNamePh: 'Escreva o seu nome completo',
    position: 'Posição',
    selectPosition: 'Selecionar posição',
    generalPosition: 'Polivalente / Geral',
    phone: 'Telefone (WhatsApp)',
    phonePh: '+351912345678',
    age: 'Idade',
    agePh: '18',
    appNotice:
      'Nota: pode acompanhar a sua candidatura e completar o seu perfil desportivo na app El7lm através do seu telefone.',
    downloadApp: 'Transferir app El7lm (Google Play)',
    registeredPhone: 'Telefone registado:',
    notePlaceholder: 'Nota opcional para o organizador...',
    cancel: 'Cancelar',
    submitApply: 'Confirmar envio',
    applySuccess: 'Candidatura enviada!',
    applySuccessSub: 'O seu perfil desportivo foi enviado ao organizador.',
    guestApplySuccessSub:
      'Candidatura registada. Abra a app El7lm com o seu telefone para ver e completar o seu perfil.',
    applyError: 'Erro ao enviar candidatura',
    errName: 'Introduza o seu nome completo',
    errPos: 'Selecione a sua posição',
    errPhone: 'Introduza um telefone válido com código de país',
    errAge: 'Introduza uma idade válida entre 6 e 50',
    close: 'Fechar',
  },
};

const TOURNAMENT_OR_NON_POSITION_TYPES = new Set(['intl', 'camp', 'training', 'job']);

function normalizeTextForCompare(text?: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function areTextsSubstantiallyDuplicate(desc?: string, req?: string): boolean {
  const a = normalizeTextForCompare(desc);
  const b = normalizeTextForCompare(req);
  if (!b) return true;
  if (!a) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;

  const prefixLen = Math.min(80, a.length, b.length);
  if (prefixLen >= 40 && a.slice(0, prefixLen) === b.slice(0, prefixLen)) return true;

  const aWords = new Set(a.split(' ').filter((w) => w.length > 2));
  const bWords = b.split(' ').filter((w) => w.length > 2);
  if (bWords.length >= 6 && aWords.size > 0) {
    const overlap = bWords.filter((w) => aWords.has(w)).length / bWords.length;
    if (overlap >= 0.72) return true;
  }
  return false;
}

export interface OpportunityDossierProps {
  opportunity: Opportunity;
  mode?: 'modal' | 'page';
  locale?: string;
  isRTL?: boolean;
  user?: any;
  userData?: any;
  isApplied?: boolean;
  defaultOpenApply?: boolean;
  onAppliedSuccess?: (opportunityId: string) => void;
  onClose?: () => void;
}

export function OpportunityDossier({
  opportunity,
  mode = 'modal',
  locale = 'ar',
  isRTL = true,
  user,
  userData,
  isApplied = false,
  defaultOpenApply = false,
  onAppliedSuccess,
  onClose,
}: OpportunityDossierProps) {
  const { signInWithGoogle } = useAuth();
  const langKey = locale.slice(0, 2).toLowerCase();
  const c = MODAL_COPY[langKey] || MODAL_COPY.en;

  const deadlineInfo = getDeadlineInfo(opportunity.applicationDeadline);
  const [showApplyForm, setShowApplyForm] = useState(
    Boolean(defaultOpenApply && !isApplied && !deadlineInfo.isExpired),
  );
  const [justSucceeded, setJustSucceeded] = useState(false);
  const [confirmedEmail, setConfirmedEmail] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  const [note, setNote] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const applySectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showApplyForm) return;
    requestAnimationFrame(() => {
      applySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [showApplyForm]);

  // Authenticated applicant profile snapshot & editable basic fields
  const [playerRow, setPlayerRow] = useState<Record<string, any> | null>(null);
  const [applicantName, setApplicantName] = useState('');
  const [applicantPosition, setApplicantPosition] = useState('');
  const [applicantPhone, setApplicantPhone] = useState('');
  const [applicantAge, setApplicantAge] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');

  const accountEmail = String(user?.email || '').trim().toLowerCase();
  const hasRealAccountEmail = Boolean(
    accountEmail &&
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(accountEmail) &&
      !accountEmail.endsWith('@el7lm.com') &&
      !accountEmail.includes('placeholder'),
  );

  useEffect(() => {
    if (!user?.id) return;
    const defaultName =
      userData?.full_name ||
      userData?.name ||
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      '';
    setApplicantName((prev) => prev || defaultName);
    setApplicantPhone((prev) => prev || userData?.phone || '');

    let cancelled = false;
    supabase
      .from('players')
      .select(
        'full_name, name, phone, position, primary_position, country, nationality, birth_date, height, weight, preferred_foot, foot, current_club, contract_status, profile_image, profile_image_url',
      )
      .or(`id.eq.${user.id},uid.eq.${user.id}`)
      .limit(1)
      .maybeSingle()
      .then(
        ({ data: pd }) => {
          if (cancelled || !pd) return;
          const row = pd as Record<string, any>;
          setPlayerRow(row);
          setApplicantName((prev) => prev || row.full_name || row.name || '');
          setApplicantPosition((prev) => prev || row.position || row.primary_position || '');
          setApplicantPhone((prev) => prev || row.phone || '');
          if (row.birth_date) {
            const b = new Date(row.birth_date);
            if (!Number.isNaN(b.getTime())) {
              const yrs = Math.floor((Date.now() - b.getTime()) / (365.25 * 86400 * 1000));
              if (yrs >= 6 && yrs <= 50) {
                setApplicantAge((prev) => prev || String(yrs));
              }
            }
          }
        },
        () => {},
      );

    return () => {
      cancelled = true;
    };
  }, [user?.id, userData]);

  const visual =
    OPPORTUNITY_TYPE_VISUALS[opportunity.opportunityType] ?? OPPORTUNITY_TYPE_VISUALS.trial;
  const TypeIcon = visual.icon;
  const typeLabel = getOpportunityTypeLabel(opportunity.opportunityType, locale);
  const socialUrl = normalizeExternalUrl(opportunity.organizerSocialUrl);
  const socialLabel = socialUrl ? getSocialPlatformLabel(socialUrl, locale) : '';

  const countryName = getCountryDisplayName(opportunity.countryCode || opportunity.country, locale);
  const locationText =
    [opportunity.location, opportunity.city, countryName].filter(Boolean).join(' · ') || '—';

  const ageText =
    opportunity.ageMin && opportunity.ageMax
      ? `${opportunity.ageMin}–${opportunity.ageMax} ${c.years}`
      : opportunity.ageMin
        ? `+${opportunity.ageMin} ${c.years}`
        : opportunity.ageMax
          ? `≤ ${opportunity.ageMax} ${c.years}`
          : c.allAges;

  const datesText =
    opportunity.startDate && opportunity.endDate
      ? `${formatShortDate(opportunity.startDate, locale)} – ${formatShortDate(opportunity.endDate, locale)}`
      : opportunity.startDate
        ? formatShortDate(opportunity.startDate, locale)
        : '—';

  const feeBadge = formatFeeBadge(opportunity, locale);

  const handleCopyLink = () => {
    const link = getOpportunityPublicUrl(opportunity.id);
    navigator.clipboard
      .writeText(link)
      .then(() => toast.success(c.copied))
      .catch(() => {});
  };

  const handleShareWhatsApp = () => {
    const link = getOpportunityPublicUrl(opportunity.id);
    const text = `${opportunity.title} — ${opportunity.organizerName}\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleGoogleSignIn = async () => {
    setGoogleBusy(true);
    try {
      const targetPath = `/explore/${opportunity.id}?apply=1`;
      document.cookie = `el7lm_oauth_next=${encodeURIComponent(targetPath)}; path=/; max-age=600; SameSite=Lax`;
      await signInWithGoogle('player');
    } catch (err: any) {
      toast.error(err?.message || c.applyError);
      setGoogleBusy(false);
    }
  };

  const handleSubmitApplication = async () => {
    if (!user?.id) {
      await handleGoogleSignIn();
      return;
    }

    const cleanName = applicantName.trim();
    const cleanPos = applicantPosition.trim();
    const cleanPhone = applicantPhone.trim();
    const cleanEmail = hasRealAccountEmail ? accountEmail : applicantEmail.trim().toLowerCase();
    const ageNum = applicantAge.trim() ? Number(applicantAge) : undefined;

    if (cleanName.length < 2) {
      toast.error(c.errName);
      return;
    }
    if (!cleanPos) {
      toast.error(c.errPos);
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 8) {
      toast.error(c.errPhone);
      return;
    }
    if (
      !hasRealAccountEmail &&
      (!cleanEmail ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) ||
        cleanEmail.endsWith('@el7lm.com'))
    ) {
      toast.error(
        locale.startsWith('ar')
          ? 'يرجى إدخال بريد إلكتروني صحيح لاستلام تفاصيل الفرصة والمتابعة'
          : 'Please enter a valid email address for opportunity updates',
      );
      return;
    }
    if (ageNum !== undefined && (!Number.isInteger(ageNum) || ageNum < 6 || ageNum > 50)) {
      toast.error(c.errAge);
      return;
    }

    setSubmitting(true);
    try {
      const row = playerRow || {};
      const avatarRaw =
        row.profile_image ||
        row.profile_image_url ||
        userData?.profile_image ||
        user.user_metadata?.avatar_url ||
        '';
      const avatarUrl = avatarRaw ? getSupabaseImageUrl(avatarRaw) || avatarRaw : '';

      const res = await authenticatedFetch('/api/opportunities/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunityId: opportunity.id,
          playerId: user.id,
          opportunityTitle: opportunity.title,
          organizerName: opportunity.organizerName,
          organizerType: opportunity.organizerType,
          opportunityDeadline: opportunity.applicationDeadline,
          playerName: cleanName,
          playerPhone: cleanPhone,
          playerPosition: cleanPos,
          ...(!hasRealAccountEmail && cleanEmail ? { playerEmail: cleanEmail } : {}),
          playerCountry: row.country || row.nationality || userData?.country || '',
          playerAge: ageNum,
          playerHeight: row.height ? Number(row.height) : undefined,
          playerWeight: row.weight ? Number(row.weight) : undefined,
          playerFoot: row.preferred_foot || row.foot || '',
          playerCurrentClub: row.current_club || '',
          playerContractStatus: row.contract_status || '',
          playerAvatarUrl: avatarUrl,
          customAnswers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
          message: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || c.applyError);

      incrementViewCount(opportunity.id).catch(() => {});

      setConfirmedEmail(json?.email || user.email || '');
      setEmailSent(Boolean(json?.emailSent));
      toast.success(c.applySuccess);
      onAppliedSuccess?.(opportunity.id);
      setShowApplyForm(false);
      setJustSucceeded(true);
    } catch (err: any) {
      toast.error(err?.message || c.applyError);
    } finally {
      setSubmitting(false);
    }
  };

  const applied = isApplied || justSucceeded;

  const organizerHeaderStrip = (
    <div className="bg-[#0B1426] text-white px-4 sm:px-5 py-3 flex items-start justify-between gap-3 shrink-0">
      <div className="space-y-1 min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {((mode === 'modal' && showApplyForm) || !opportunity.coverImage) && (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/10 text-emerald-300 border border-white/15">
                <TypeIcon className="w-3 h-3" />
                <span>{typeLabel}</span>
              </span>
              <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${feeBadge.badgeCls}`}>
                {feeBadge.shortText}
              </span>
            </>
          )}

          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
            {opportunity.organizerLogo ? (
              <img
                src={opportunity.organizerLogo}
                alt={opportunity.organizerName}
                className="w-6 h-6 rounded-full object-cover bg-white p-0.5 shrink-0 border border-white/25"
              />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span>{opportunity.organizerName}</span>
          </span>

          {(opportunity.countryCode || opportunity.country) && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-white">
              <OpportunityCountryFlag
                country={opportunity.countryCode || opportunity.country}
                locale={locale}
                showName
                size="xs"
              />
            </span>
          )}

          {socialUrl && (
            <a
              href={socialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-sky-200 border border-white/15 text-[11px] font-bold transition-colors"
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span>{socialLabel}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          )}
        </div>

        <div className="text-base sm:text-xl font-extrabold leading-snug text-white">
          {opportunity.title}
        </div>
      </div>

      {mode === 'modal' && onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={c.close}
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  const mediaSection = opportunity.coverImage ? (
    <div className="relative w-full bg-slate-950 shrink-0 overflow-hidden">
      <img
        src={opportunity.coverImage}
        alt={opportunity.title}
        className={`w-full object-contain mx-auto bg-slate-950 block ${
          mode === 'modal' ? 'max-h-[220px] sm:max-h-[320px]' : 'max-h-[420px]'
        }`}
      />

      <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
        <span
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border shadow-sm bg-white/95 ${visual.badgeText} ${visual.badgeBorder}`}
        >
          <TypeIcon className="w-3.5 h-3.5" />
          <span>{typeLabel}</span>
        </span>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold shadow-sm ${feeBadge.badgeCls}`}>
            {feeBadge.shortText}
          </span>
          <a
            href={opportunity.coverImage}
            target="_blank"
            rel="noopener noreferrer"
            title={c.openImage}
            aria-label={c.openImage}
            className="w-8 h-8 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center backdrop-blur-xs"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  ) : opportunity.promoVideo ? (
    <div className="relative w-full bg-slate-950 shrink-0 overflow-hidden">
      <video
        src={opportunity.promoVideo}
        className={`w-full object-contain mx-auto ${
          mode === 'modal' ? 'max-h-[220px] sm:max-h-[300px]' : 'max-h-[340px]'
        }`}
        controls
        playsInline
        preload="metadata"
      />
    </div>
  ) : null;

  const cardInner = (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className={
        mode === 'modal'
          ? 'bg-white rounded-2xl w-full max-w-2xl overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl border border-slate-200'
          : 'bg-white rounded-2xl w-full overflow-hidden shadow-sm border border-slate-200'
      }
      onClick={(e) => e.stopPropagation()}
    >
      {mode === 'page' && mediaSection}

      {/* Pinned Compact Title & Organizer Header */}
      {organizerHeaderStrip}

      {/* Scrollable Content (Poster scrolls & collapses cleanly when Apply form opens on mobile) */}
      <div className="overflow-y-auto flex-1 p-4 sm:p-5 space-y-4">
        {mode === 'modal' && !showApplyForm && mediaSection && (
          <div className="-mx-4 -mt-4 sm:-mx-5 sm:-mt-5 overflow-hidden">
            {mediaSection}
          </div>
        )}
        {/* Compact Specs Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[11px] text-slate-400 font-semibold">{c.ageGroup}</div>
            <div className="text-xs font-extrabold text-slate-900 mt-0.5 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{ageText}</span>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[11px] text-slate-400 font-semibold">{c.dates}</div>
            <div className="text-xs font-bold text-slate-900 mt-0.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{datesText}</span>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[11px] text-slate-400 font-semibold">{c.deadline}</div>
            <div
              className={`text-xs font-extrabold mt-0.5 flex items-center gap-1 ${
                deadlineInfo.isExpired
                  ? 'text-rose-600'
                  : deadlineInfo.isUrgent
                    ? 'text-amber-600'
                    : 'text-emerald-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {opportunity.applicationDeadline
                  ? formatShortDate(opportunity.applicationDeadline, locale)
                  : '—'}
              </span>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[11px] text-slate-500 font-semibold flex items-center gap-1.5">
              {opportunity.countryCode || opportunity.country ? (
                <OpportunityCountryFlag
                  country={opportunity.countryCode || opportunity.country}
                  locale={locale}
                  showName
                  size="xs"
                />
              ) : (
                <>
                  <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>—</span>
                </>
              )}
            </div>
            <div className="text-xs font-bold text-slate-900 mt-0.5 truncate">
              {locationText}
            </div>
          </div>
        </div>

        {/* Full Fee Clarity Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80">
          <span className="text-xs font-bold text-slate-500">{c.fee}</span>
          <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${feeBadge.badgeCls}`}>
            {feeBadge.text}
          </span>
        </div>

        {/* Inline Pills: Positions + Perks + Share Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {opportunity.targetPositions && opportunity.targetPositions.length > 0 ? (
              opportunity.targetPositions.map((pos) => (
                <span
                  key={pos}
                  className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold text-[11px]"
                >
                  {pos}
                </span>
              ))
            ) : !TOURNAMENT_OR_NON_POSITION_TYPES.has(opportunity.opportunityType) ? (
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 font-semibold text-[11px]">
                {c.allPositions}
              </span>
            ) : null}

            {opportunity.providesAccommodation && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                <BedDouble className="w-3.5 h-3.5" />
                {c.housing}
              </span>
            )}
            {opportunity.providesMeals && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                <Utensils className="w-3.5 h-3.5" />
                {c.meals}
              </span>
            )}
            {opportunity.providesTransport && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                <Bus className="w-3.5 h-3.5" />
                {c.transport}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyLink}
              className="h-8 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{c.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="h-8 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{c.shareWa}</span>
            </button>
            {mode === 'modal' && (
              <Link
                href={`/explore/${opportunity.id}`}
                className="h-8 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{c.openPage}</span>
              </Link>
            )}
          </div>
        </div>

        {/* Description */}
        {opportunity.description && (
          <div className="space-y-1">
            <div className="text-xs font-extrabold text-slate-500">{c.about}</div>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {opportunity.description}
            </p>
          </div>
        )}

        {/* Requirements (hidden if empty or duplicates description) */}
        {opportunity.requirements &&
          !areTextsSubstantiallyDuplicate(opportunity.description, opportunity.requirements) && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1">
            <div className="text-xs font-extrabold text-amber-900">{c.requirements}</div>
            <p className="text-xs sm:text-sm text-amber-950 leading-relaxed whitespace-pre-line">
              {opportunity.requirements}
            </p>
          </div>
        )}

        {/* Success Confirmation Banner (with verified email confirmation + App link) */}
        {justSucceeded && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-extrabold text-emerald-900">{c.applySuccess}</div>
                <p className="text-xs text-emerald-800 leading-relaxed">{c.applySuccessSub}</p>
                {emailSent && confirmedEmail && (
                  <div className="text-xs font-bold text-emerald-900 flex flex-wrap items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>{c.emailSentNotice}</span>
                    <span dir="ltr" className="font-mono underline">
                      {confirmedEmail}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <a
              href={EL7LM_PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{c.downloadApp}</span>
            </a>
          </div>
        )}

        {/* Inline Application Drawer (Google Sign-In Required -> Verified 1-Step Form) */}
        {showApplyForm && !applied && (
          <div ref={applySectionRef} className="p-4 rounded-xl bg-slate-50 border border-emerald-200 space-y-3">
            {user ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-sm font-extrabold text-slate-900">{c.applyTitle}</div>
                  {user.email && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-bold">
                      <Mail className="w-3 h-3 text-emerald-700 shrink-0" />
                      <span>{c.verifiedEmailLabel}</span>
                      <span dir="ltr" className="font-mono">
                        {user.email}
                      </span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 block">
                      {c.fullName} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder={c.fullNamePh}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700 block">
                        {c.position} <span className="text-rose-500">*</span>
                      </label>
                      {applicantPosition && (
                        <span className="text-[11px] font-bold text-emerald-700">
                          {applicantPosition === 'ALL'
                            ? c.generalPosition
                            : `${applicantPosition} · ${getPositionLabel(applicantPosition, locale)}`}
                        </span>
                      )}
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={c.position}
                      className="grid grid-cols-2 sm:grid-cols-3 gap-1.5"
                    >
                      {FOOTBALL_POSITIONS.map((pos) => {
                        const selected = applicantPosition === pos;
                        return (
                          <button
                            key={pos}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setApplicantPosition(pos)}
                            className={`h-9 px-2 rounded-lg border text-start flex items-center gap-1.5 transition-all active:scale-[0.98] ${
                              selected
                                ? 'bg-[#0b1426] border-[#0b1426] text-white shadow-xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/40'
                            }`}
                          >
                            <span
                              dir="ltr"
                              className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-extrabold font-mono leading-none ${
                                selected
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {pos}
                            </span>
                            <span className="text-[11px] font-semibold truncate">
                              {getPositionLabel(pos, locale)}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        role="radio"
                        aria-checked={applicantPosition === 'ALL'}
                        onClick={() => setApplicantPosition('ALL')}
                        className={`h-9 px-2.5 rounded-lg border col-span-2 sm:col-span-2 text-center text-[11px] font-bold transition-all active:scale-[0.98] ${
                          applicantPosition === 'ALL'
                            ? 'bg-[#0b1426] border-[#0b1426] text-white shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/40'
                        }`}
                      >
                        {c.generalPosition}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 block">
                      {c.phone} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={applicantPhone}
                      onChange={(e) => setApplicantPhone(e.target.value)}
                      placeholder={c.phonePh}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 block">
                      {c.age}
                    </label>
                    <input
                      type="number"
                      min={6}
                      max={50}
                      value={applicantAge}
                      onChange={(e) => setApplicantAge(e.target.value)}
                      placeholder={c.agePh}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  {!hasRealAccountEmail && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-xs font-bold text-slate-700 block">
                        {locale.startsWith('ar')
                          ? 'البريد الإلكتروني (لمتابعة الفرصة والاختبارات والسفر والتكاليف)'
                          : 'Email address (for trials, travel & cost updates)'}{' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="email"
                        dir="ltr"
                        required
                        value={applicantEmail}
                        onChange={(e) => setApplicantEmail(e.target.value)}
                        placeholder="name@gmail.com"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <p className="text-[11px] text-slate-500">
                        {locale.startsWith('ar')
                          ? 'سيُحفظ هذا البريد في ملفك الشخصي لتسجيل الدخول واستلام تحديثات الفرصة فوراً.'
                          : 'Saved to your profile for sign-in and live opportunity updates.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-sm font-extrabold text-slate-900">{c.guestApplyTitle}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{c.googleRequiredHint}</p>

                {/* Mandatory 1-Click Google Sign-In Gate */}
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={handleGoogleSignIn}
                  className="w-full h-11 px-4 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2.5 shadow-2xs transition-colors disabled:opacity-60"
                >
                  {googleBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.585-5.17 3.585-8.97z"
                      />
                      <path
                        fill="#34A853"
                        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96h-3.98v3.14C3.515 21.3 7.565 24 12.255 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.535 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62h-3.98a11.797 11.797 0 0 0 0 10.76l3.98-3.14z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0 7.565 0 3.515 2.7 1.555 6.62l3.98 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                      />
                    </svg>
                  )}
                  <span>{c.googleBtn}</span>
                </button>

                {/* App Completion Notice */}
                <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 flex items-start gap-2 text-xs text-sky-900">
                  <Smartphone className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-semibold">{c.appNotice}</span>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowApplyForm(false)}
                    className="h-9 px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100"
                  >
                    {c.cancel}
                  </button>
                </div>
              </div>
            )}

            {user &&
              opportunity.customFields?.map((field) => (
                <div key={field.id} className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">
                    {field.label}
                    {field.required && <span className="text-rose-500 mx-1">*</span>}
                  </label>
                  {field.type === 'select' && field.options?.length ? (
                    <select
                      value={customAnswers[field.id] || ''}
                      onChange={(e) =>
                        setCustomAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <option value="">—</option>
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type === 'number' ? 'number' : 'text'}
                      value={customAnswers[field.id] || ''}
                      onChange={(e) =>
                        setCustomAnswers((prev) => ({ ...prev, [field.id]: e.target.value }))
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                    />
                  )}
                </div>
              ))}

            {user && (
              <>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={c.notePlaceholder}
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />

                {/* App Completion Notice */}
                <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 flex items-start gap-2 text-xs text-sky-900">
                  <Smartphone className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-semibold">{c.appNotice}</span>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowApplyForm(false)}
                    className="h-9 px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100"
                  >
                    {c.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitApplication}
                    className="h-9 px-5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    {submitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Target className="w-3.5 h-3.5" />
                    )}
                    <span>{c.submitApply}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Compact Footer CTA */}
      {!showApplyForm && (
        <div className="px-4 sm:px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-2 shrink-0">
          {applied ? (
            <div className="flex-1 h-11 px-4 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{c.appliedDone}</span>
            </div>
          ) : deadlineInfo.isExpired ? (
            <div className="flex-1 h-11 px-4 rounded-xl bg-slate-200 text-slate-600 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
              <Clock className="w-4 h-4" />
              <span>{c.closedLabel}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowApplyForm(true)}
              className="flex-1 h-11 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Target className="w-4 h-4" />
              <span>{c.applyNow}</span>
            </button>
          )}

          {user && opportunity.organizerId && (
            <SendMessageButton
              user={user}
              userData={userData}
              getUserDisplayName={() => userData?.full_name || userData?.name || 'Player'}
              targetUserId={opportunity.organizerId}
              targetUserName={opportunity.organizerName}
              targetUserType={opportunity.organizerType}
              redirectToMessages={true}
              buttonText={c.messageOrg}
              buttonVariant="outline"
            />
          )}
        </div>
      )}
    </div>
  );

  if (mode === 'page') return cardInner;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-2.5 sm:p-4"
      onClick={onClose}
    >
      {cardInner}
    </div>
  );
}
