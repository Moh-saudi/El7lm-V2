'use client';

import React from 'react';

const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.el7lm.el7lm_mobile&pcampaignid=web_share';

interface StoreBadgesProps {
  soonLabel: string;
}

export default function StoreBadges({ soonLabel }: StoreBadgesProps) {
  return (
    <div className="stores">
      <a
        className="st st-play"
        href={PLAY_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        <img
          src="/assets/badges/google-play-icon.svg"
          alt="Google Play"
          className="st-logo"
          width={26}
          height={26}
        />
        <span className="st-copy">
          <small>GET IT ON</small>
          <b>Google Play</b>
        </span>
      </a>

      <span className="st st-apple" role="link" aria-disabled="true">
        <img
          src="/assets/badges/apple-app-store-icon.svg"
          alt="App Store"
          className="st-logo"
          width={24}
          height={24}
        />
        <span className="st-copy">
          <small>Download on the</small>
          <b>App Store</b>
        </span>
        <em className="hq">{soonLabel}</em>
      </span>
    </div>
  );
}
