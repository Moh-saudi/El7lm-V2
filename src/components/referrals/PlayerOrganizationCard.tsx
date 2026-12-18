'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Calendar,
    Building2,
    GraduationCap,
    Briefcase,
    Users,
    Clock,
    CheckCircle2,
    MessageSquare,
    XCircle,
    ArrowRight,
    Plus
} from 'lucide-react';
import { organizationReferralService } from '@/lib/organization/organization-referral-service';
import { PlayerJoinRequest } from '@/types/organization-referral';
import { useTranslation } from '@/lib/i18n';
import JoinOrganizationModal from './JoinOrganizationModal';

interface PlayerOrganizationCardProps {
    playerId: string;
    playerName?: string;
}

const getOrganizationIcon = (type: string) => {
    switch (type) {
        case 'academy':
            return GraduationCap;
        case 'club':
            return Building2;
        case 'agent':
            return Briefcase;
        default:
            return Users;
    }
};

const getOrganizationTypeLabel = (type: string) => {
    switch (type) {
        case 'academy':
            return 'academy';
        case 'club':
            return 'club';
        case 'agent':
            return 'agent';
        case 'trainer':
            return 'trainer';
        default:
            return 'organization';
    }
};

// Helper to safely format dates
const formatDate = (date: any, locale: string) => {
    if (!date) return '';
    try {
        // Handle Firestore Timestamp
        if (date && typeof date.toDate === 'function') {
            return date.toDate().toLocaleDateString(locale);
        }
        // Handle String or Date object
        return new Date(date).toLocaleDateString(locale);
    } catch (e) {
        return '';
    }
};

export default function PlayerOrganizationCard({ playerId, playerName = '' }: PlayerOrganizationCardProps) {
    const { t, locale, isRTL } = useTranslation();
    const rt = (key: string) => t(`sharedComponents.referrals.${key}`);
    const [joinRequests, setJoinRequests] = useState<PlayerJoinRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);

    useEffect(() => {
        loadJoinRequests();
    }, [playerId]);

    const loadJoinRequests = async () => {
        try {
            setLoading(true);
            const requests = await organizationReferralService.getPlayerJoinRequests(playerId);
            setJoinRequests(requests);
        } catch (error) {
            console.error('Error loading join requests:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <Card>
                <CardContent className="p-6">
                    <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    // فلترة الطلبات
    const approvedRequests = joinRequests.filter(r => r.status === 'approved');
    const pendingRequests = joinRequests.filter(r => r.status === 'pending');
    const rejectedRequests = joinRequests.filter(r => r.status === 'rejected');

    // إذا لم يكن هناك أي طلبات
    if (joinRequests.length === 0) {
        return (
            <>
                <Card className="border border-slate-200/90 bg-white shadow-2xs rounded-2xl overflow-hidden" dir={isRTL ? 'rtl' : 'ltr'}>
                    <CardHeader className="border-b border-slate-100 pb-3.5">
                        <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                            <Users className="h-4 w-4 text-emerald-600" />
                            <span>{rt('joinOrganization')}</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5">
                        <div className="text-center space-y-3">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-emerald-50 border border-emerald-200/80 rounded-xl">
                                <Plus className="h-5 w-5 text-emerald-700" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-semibold text-slate-800">{rt('notJoined')}</p>
                                <p className="text-xs text-slate-500 leading-relaxed">{rt('joinBenefit')}</p>
                            </div>
                            <Button onClick={() => setIsJoinModalOpen(true)} className="w-full h-11 rounded-xl bg-[#0b1426] hover:bg-[#13203b] text-white text-sm font-semibold gap-2">
                                <Plus className="h-4 w-4" />
                                <span>{rt('joinNow')}</span>
                            </Button>
                        </div>
                    </CardContent>
                </Card>
                <JoinOrganizationModal playerId={playerId} playerName={playerName} isOpen={isJoinModalOpen} onClose={() => setIsJoinModalOpen(false)} onSuccess={() => { setIsJoinModalOpen(false); loadJoinRequests(); }} />
            </>
        );
    }

    return (
        <>
        <Card className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs" dir={isRTL ? 'rtl' : 'ltr'}>
            <CardHeader className="bg-[#0b1426] text-white py-4 px-5">
                <CardTitle className="flex items-center justify-between text-base">
                    <span className="flex items-center gap-2 font-bold">
                        <Users className="h-4 w-4 text-emerald-400" />
                        <span>{rt('affiliations')}</span>
                    </span>
                    <Link href="/dashboard/player/referrals">
                        <Button variant="ghost" size="sm" className="text-slate-200 hover:text-white hover:bg-white/10 gap-1.5 h-8 px-2.5 text-xs">
                            <span>{rt('viewAll')}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                    </Link>
                </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
                <div className="space-y-3">
                    {approvedRequests.map((request) => {
                        const Icon = getOrganizationIcon(request.organizationType);
                        return (
                            <div
                                key={request.id}
                                className="flex items-start gap-3 p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl"
                            >
                                <div className="p-2.5 bg-emerald-600 rounded-lg shrink-0">
                                    <Icon className="h-4 w-4 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                        <h4 className="text-sm font-bold text-slate-900 truncate">
                                            {request.organizationName}
                                        </h4>
                                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[11px] gap-1">
                                            <CheckCircle2 className="h-3 w-3" />
                                            <span>{rt('accepted')}</span>
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-slate-600">
                                        {rt(`orgTypes.${getOrganizationTypeLabel(request.organizationType)}`)}
                                    </p>
                                    {request.approvedAt && (
                                        <p className="text-[11px] text-slate-500 mt-1 inline-flex items-center gap-1">
                                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                            <span>{rt('acceptedAt')}: {formatDate(request.approvedAt, locale)}</span>
                                        </p>
                                    )}
                                </div>
                            </div>
                        );
                    })}

                    {pendingRequests.map((request) => {
                        const Icon = getOrganizationIcon(request.organizationType);
                        return (
                            <div
                                key={request.id}
                                className="flex items-start gap-3 p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl"
                            >
                                <div className="p-2.5 bg-amber-500 rounded-lg shrink-0">
                                    <Icon className="h-4 w-4 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                        <h4 className="text-sm font-bold text-slate-900 truncate">
                                            {request.organizationName}
                                        </h4>
                                        <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-[11px] gap-1">
                                            <Clock className="h-3 w-3" />
                                            <span>{rt('pending')}</span>
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-slate-600">
                                        {rt(`orgTypes.${getOrganizationTypeLabel(request.organizationType)}`)}
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-1 inline-flex items-center gap-1">
                                        <Calendar className="h-3 w-3 text-amber-600" />
                                        <span>{rt('sentAt')}: {formatDate(request.requestedAt, locale)}</span>
                                    </p>
                                </div>
                            </div>
                        );
                    })}

                    {rejectedRequests.length > 0 && (
                        <div className="flex items-start gap-3 p-3.5 bg-rose-50/70 border border-rose-200 rounded-xl">
                            <div className="p-2.5 bg-rose-600 rounded-lg shrink-0">
                                <XCircle className="h-4 w-4 text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                    <h4 className="text-sm font-bold text-slate-900 truncate">
                                        {rejectedRequests[0].organizationName}
                                    </h4>
                                    <Badge className="bg-rose-100 text-rose-800 border-rose-300 text-[11px] gap-1">
                                        <XCircle className="h-3 w-3" />
                                        <span>{rt('rejected')}</span>
                                    </Badge>
                                </div>
                                <p className="text-xs text-slate-600">
                                    {rt(`orgTypes.${getOrganizationTypeLabel(rejectedRequests[0].organizationType)}`)}
                                </p>
                                {rejectedRequests[0].rejectionReason && (
                                    <p className="text-[11px] text-rose-700 mt-1 inline-flex items-center gap-1">
                                        <MessageSquare className="h-3 w-3" />
                                        <span>{rt('reason')}: {rejectedRequests[0].rejectionReason}</span>
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    <Button onClick={() => setIsJoinModalOpen(true)} variant="outline" className="w-full h-11 rounded-xl border-slate-200 text-slate-800 hover:bg-slate-50 text-sm font-semibold gap-2">
                        <Plus className="h-4 w-4 text-emerald-600" />
                        <span>{rt('joinNewOrganization')}</span>
                    </Button>
                </div>
            </CardContent>
        </Card>
        <JoinOrganizationModal playerId={playerId} playerName={playerName} isOpen={isJoinModalOpen} onClose={() => setIsJoinModalOpen(false)} onSuccess={() => { setIsJoinModalOpen(false); loadJoinRequests(); }} />
        </>
    );
}
