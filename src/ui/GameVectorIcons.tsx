import React from 'react';
import type { TraitId } from '../shared/data/synergies';

/**
 * AAA Game Vector Icon, Trait Crest & Animated Starlight Portal Emblem Library.
 * Replaces generic OS emojis across all Lobby, Room, Opening Portal, Augment,
 * Anvil Forge, In-Match HUD, Shop, Tooltip, LiveOps & Post-Match surfaces.
 */

export type GameIconName =
  | 'friends'
  | 'gift'
  | 'mail'
  | 'heroes'
  | 'armory'
  | 'shop'
  | 'fullscreen'
  | 'exitFullscreen'
  | 'trophy'
  | 'key'
  | 'megaphone'
  | 'chat'
  | 'globe'
  | 'bot'
  | 'gamepad'
  | 'home'
  | 'clipboard'
  | 'settings'
  | 'soundOn'
  | 'soundOff'
  | 'surrender'
  | 'eye'
  | 'search'
  | 'refresh'
  | 'bolt'
  | 'clock'
  | 'sparkles'
  | 'star'
  | 'check'
  | 'warning'
  | 'heart'
  | 'gold'
  | 'mana'
  | 'sword'
  | 'magic'
  | 'shield'
  | 'armor'
  | 'mr'
  | 'crit'
  | 'range'
  | 'vamp'
  | 'flame'
  | 'frost'
  | 'crown'
  | 'anvil'
  | 'tome'
  | 'gem'
  | 'coin'
  | 'calendar'
  | 'carousel'
  | 'skull'
  | 'lock'
  | 'unlock'
  | 'sell'
  | 'users'
  | 'pin'
  | 'party'
  | 'portal'
  | 'copy'
  | 'download'
  | 'share'
  | 'send'
  | 'chart'
  | 'wrench'
  | 'bag'
  | 'scroll'
  | 'duplicator'
  | 'remover'
  | 'silverGem'
  | 'goldStar'
  | 'prismCrystal'
  | 'phoneRotate'
  | 'medal'
  | 'user';

export const GameIcon = React.memo(function GameIcon({
  name,
  size = 15,
  className = '',
  color,
}: {
  name: GameIconName;
  size?: number;
  className?: string;
  color?: string;
}) {
  const cls = `gv-icon gv-${name} ${className}`.trim();
  const st = color ? ({ color } as React.CSSProperties) : undefined;
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    className: cls,
    style: st,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'friends':
    case 'users':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M3.2 19c.6-3.2 2.9-5 5.8-5s5.2 1.8 5.8 5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="16.5" cy="9.2" r="2.4" stroke="currentColor" strokeWidth="1.7" opacity="0.85" />
          <path d="M16.2 14.3c2.1.3 3.9 1.7 4.6 4.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" opacity="0.85" />
        </svg>
      );
    case 'user':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.6" stroke="currentColor" strokeWidth="1.9" />
          <path d="M5 19.5c.9-3.6 3.5-5.5 7-5.5s6.1 1.9 7 5.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'gift':
      return (
        <svg {...common}>
          <rect x="3.5" y="9" width="17" height="4" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M5.5 13v6.5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V13" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 9v12" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 9H8.3a2.2 2.2 0 1 1 0-4.4C10.5 4.6 12 9 12 9Zm0 0h3.7a2.2 2.2 0 1 0 0-4.4C13.5 4.6 12 9 12 9Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    case 'mail':
      return (
        <svg {...common}>
          <rect x="3" y="5.5" width="18" height="13" rx="2.2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M4.2 7l7.8 5.6L19.8 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'heroes':
      return (
        <svg {...common}>
          <path d="M12 3L19.5 6.8V13.2C19.5 17.3 16.3 20 12 21.5C7.7 20 4.5 17.3 4.5 13.2V6.8L12 3Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="12,7.4 14.8,12 12,16.6 9.2,12" fill="currentColor" opacity="0.85" />
        </svg>
      );
    case 'armory':
    case 'tome':
      return (
        <svg {...common}>
          <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16.5H7A2.5 2.5 0 0 0 4.5 21V5.5Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <path d="M4.5 19.5A2 2 0 0 1 6.5 17.5h13" stroke="currentColor" strokeWidth="1.8" />
          <polygon points="12.5,6.8 14.3,10.2 12.5,13.6 10.7,10.2" fill="currentColor" opacity="0.9" />
        </svg>
      );
    case 'shop':
    case 'bag':
      return (
        <svg {...common}>
          <path d="M5 8.5h14l-1.1 11a1.8 1.8 0 0 1-1.8 1.6H7.9a1.8 1.8 0 0 1-1.8-1.6L5 8.5Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <path d="M8.5 8.5V6.8a3.5 3.5 0 0 1 7 0v1.7" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
          <polygon points="12,11.6 13.7,14.5 12,17.4 10.3,14.5" fill="currentColor" opacity="0.82" />
        </svg>
      );
    case 'fullscreen':
      return (
        <svg {...common}>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'exitFullscreen':
      return (
        <svg {...common}>
          <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'trophy':
      return (
        <svg {...common}>
          <path d="M7 4h10v5.5a5 5 0 0 1-10 0V4Z" stroke="currentColor" strokeWidth="1.9" />
          <path d="M7 6H4.2v2.4a2.8 2.8 0 0 0 2.8 2.8M17 6h2.8v2.4a2.8 2.8 0 0 1-2.8 2.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 14.5V19M8.2 20h7.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'key':
      return (
        <svg {...common}>
          <circle cx="8.5" cy="12" r="4" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12.5 12H21M17.5 12v3M20.2 12v2.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'megaphone':
      return (
        <svg {...common}>
          <path d="M4 10.5v3a1.5 1.5 0 0 0 1.5 1.5H8l7.5 4V5L8 9H5.5A1.5 1.5 0 0 0 4 10.5Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <path d="M18.2 9.2a4.2 4.2 0 0 1 0 5.6M20.3 7.2a7 7 0 0 1 0 9.6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'chat':
      return (
        <svg {...common}>
          <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7.5a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V16.5H6.5A2.5 2.5 0 0 1 4 14V6.5Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <circle cx="9" cy="10.2" r="1" fill="currentColor" />
          <circle cx="12" cy="10.2" r="1" fill="currentColor" />
          <circle cx="15" cy="10.2" r="1" fill="currentColor" />
        </svg>
      );
    case 'globe':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.8" stroke="currentColor" strokeWidth="1.8" />
          <ellipse cx="12" cy="12" rx="4" ry="8.8" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3.5 9.2h17M3.5 14.8h17" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'bot':
      return (
        <svg {...common}>
          <rect x="4.5" y="7.5" width="15" height="11.5" rx="3" stroke="currentColor" strokeWidth="1.85" />
          <path d="M12 4v3.5M9.5 12.5h.01M14.5 12.5h.01M9.2 15.6h5.6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="12" cy="3.6" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'gamepad':
      return (
        <svg {...common}>
          <path d="M6.5 7.5h11a4 4 0 0 1 3.9 4.8l-.9 4.3a2.6 2.6 0 0 1-4.5 1.2L14 15.5h-4l-2 2.3a2.6 2.6 0 0 1-4.5-1.2l-.9-4.3A4 4 0 0 1 6.5 7.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M8.5 10.5v3M7 12h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="15.5" cy="11.2" r="0.9" fill="currentColor" />
          <circle cx="17.2" cy="12.8" r="0.9" fill="currentColor" />
        </svg>
      );
    case 'home':
      return (
        <svg {...common}>
          <path d="M4 11.2L12 4.5l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5H14.5v-5.2h-5v5.2H5.5A1.5 1.5 0 0 1 4 19v-7.8Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
        </svg>
      );
    case 'clipboard':
    case 'scroll':
      return (
        <svg {...common}>
          <rect x="5" y="4.5" width="14" height="16" rx="2" stroke="currentColor" strokeWidth="1.85" />
          <path d="M9 3h6v3H9V3ZM8.5 10.5h7M8.5 14h7M8.5 17.2h4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'settings':
    case 'wrench':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'soundOn':
      return (
        <svg {...common}>
          <path d="M4.5 9.5H8l4.8-4v13L8 14.5H4.5v-5Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <path d="M16 9a4.5 4.5 0 0 1 0 6M18.6 6.8a7.8 7.8 0 0 1 0 10.4" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        </svg>
      );
    case 'soundOff':
      return (
        <svg {...common}>
          <path d="M4.5 9.5H8l4.8-4v13L8 14.5H4.5v-5Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'surrender':
      return (
        <svg {...common}>
          <path d="M6 3.5v17M6 4.5h11.5l-2.2 4 2.2 4H6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...common}>
          <path d="M2.5 12s3.6-6.2 9.5-6.2S21.5 12 21.5 12s-3.6 6.2-9.5 6.2S2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2.8" fill="currentColor" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="2" />
          <path d="M15.6 15.6L20.5 20.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'refresh':
      return (
        <svg {...common}>
          <path d="M20 11a8 8 0 1 0 2 5.3M20 5v6h-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bolt':
      return (
        <svg {...common}>
          <polygon points="13.5,2.5 5,13.5 11.2,13.5 10.2,21.5 19,10.5 12.8,10.5" fill="currentColor" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.6" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12 7.2v5l3.5 2.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'sparkles':
    case 'magic':
      return (
        <svg {...common}>
          <path d="M12 2.5L14.2 9.2L21 11.5L14.2 13.8L12 20.5L9.8 13.8L3 11.5L9.8 9.2L12 2.5Z" fill="currentColor" />
          <circle cx="18.6" cy="5.4" r="1.4" fill="currentColor" opacity="0.85" />
        </svg>
      );
    case 'star':
    case 'goldStar':
      return (
        <svg {...common}>
          <polygon points="12,2.6 14.9,8.6 21.5,9.5 16.7,14.1 17.9,20.6 12,17.5 6.1,20.6 7.3,14.1 2.5,9.5 9.1,8.6" fill="currentColor" />
        </svg>
      );
    case 'silverGem':
      return (
        <svg {...common}>
          <polygon points="12,2.5 20.5,12 12,21.5 3.5,12" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="12,6.5 16.5,12 12,17.5 7.5,12" fill="currentColor" />
        </svg>
      );
    case 'prismCrystal':
      return (
        <svg {...common}>
          <polygon points="12,2 19.5,7.5 17,20.5 12,22.5 7,20.5 4.5,7.5" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M12 2v20.5M4.5 7.5L12 12l7.5-4.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="M5 12.6L9.8 17.4L19.2 6.8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'warning':
      return (
        <svg {...common}>
          <path d="M12 3.5L21 19.5H3L12 3.5Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M12 9.5v4.5M12 16.8h.01" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...common}>
          <path d="M12 20.5s-7.5-4.8-8.8-9.6A4.9 4.9 0 0 1 12 6.8a4.9 4.9 0 0 1 8.8 4.1C19.5 15.7 12 20.5 12 20.5Z" fill="currentColor" />
        </svg>
      );
    case 'gold':
    case 'coin':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.6" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="2" />
          <polygon points="12,6.4 15.6,12 12,17.6 8.4,12" fill="currentColor" />
        </svg>
      );
    case 'gem':
      return (
        <svg {...common}>
          <polygon points="6.5,4 17.5,4 21,9.5 12,20.5 3,9.5" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M3 9.5h18M9 4l-1.5 5.5L12 20.5l4.5-11L15 4" stroke="currentColor" strokeWidth="1.45" />
        </svg>
      );
    case 'mana':
      return (
        <svg {...common}>
          <path d="M12 3C12 3 6 10.2 6 14.5a6 6 0 0 0 12 0C18 10.2 12 3 12 3Z" fill="currentColor" opacity="0.88" />
          <path d="M9.8 14.8a2.3 2.3 0 0 0 2.2 2.4" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'sword':
      return (
        <svg {...common}>
          <path d="M19.5 4.5L10.5 13.5M14.5 4.5H19.5V9.5M8.5 11.5L12.5 15.5M5 19L9.8 14.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'shield':
    case 'armor':
      return (
        <svg {...common}>
          <path d="M12 3L19 6.2V12.5C19 16.8 15.8 19.6 12 21C8.2 19.6 5 16.8 5 12.5V6.2L12 3Z" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M12 6.8v10.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'mr':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3 2" />
          <polygon points="12,5.5 17.5,12 12,18.5 6.5,12" fill="currentColor" opacity="0.75" />
        </svg>
      );
    case 'crit':
      return (
        <svg {...common}>
          <path d="M12 2l2.2 6.2L20.5 6l-4 5.2L22 14l-6.4 1L17 21.5l-5-4.3L7 21.5l1.4-6.5L2 14l5.5-2.8L3.5 6l6.3 2.2L12 2Z" fill="currentColor" />
        </svg>
      );
    case 'range':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="2.4" fill="currentColor" />
          <path d="M12 2.2v3M12 18.8v3M2.2 12h3M18.8 12h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'vamp':
      return (
        <svg {...common}>
          <path d="M12 3.2C12 3.2 6.5 10 6.5 14.2a5.5 5.5 0 0 0 11 0C17.5 10 12 3.2 12 3.2Z" fill="currentColor" />
        </svg>
      );
    case 'flame':
      return (
        <svg {...common}>
          <path d="M12.8 2.6c.4 3.4-2.1 5.1-2.1 7.6 0 1.4 1 2.4 2.1 2.4 1.6 0 2.5-1.5 2.5-3.4 2.3 1.7 3.7 4.2 3.7 6.8a7 7 0 1 1-14 0c0-4.3 3.2-8.4 7.8-13.4Z" fill="currentColor" />
        </svg>
      );
    case 'frost':
      return (
        <svg {...common}>
          <path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.5 4.8L12 7.2l2.5-2.4M9.5 19.2L12 16.8l2.5 2.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'crown':
      return (
        <svg {...common}>
          <path d="M3.5 17.5L5.2 7.5L9.8 11.4L12 5.5L14.2 11.4L18.8 7.5L20.5 17.5H3.5Z" fill="currentColor" opacity="0.28" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <path d="M4.5 20h15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'medal':
      return (
        <svg {...common}>
          <path d="M8 3.5h8l-1.8 5.2h-4.4L8 3.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="12" cy="14.5" r="5.5" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.9" />
          <polygon points="12,11.2 13.3,13.6 15.8,14 14,15.8 14.4,18.2 12,17 9.6,18.2 10,15.8 8.2,14 10.7,13.6" fill="currentColor" />
        </svg>
      );
    case 'anvil':
      return (
        <svg {...common}>
          <path d="M4 9.5h15.5c-.5 2.6-2.4 4.2-5 4.5l1.5 5H7.8l1.2-5c-2.6-.3-4.6-1.9-5-4.5Z" fill="currentColor" opacity="0.24" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          <path d="M8.5 6.2h7M6 19h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...common}>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.2" stroke="currentColor" strokeWidth="1.85" />
          <path d="M8 3v3.5M16 3v3.5M3.5 9.5h17" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
          <polygon points="12,12 13.4,14.5 16,14.9 14.1,16.7 14.5,19.1 12,17.9 9.5,19.1 9.9,16.7 8,14.9 10.6,14.5" fill="currentColor" />
        </svg>
      );
    case 'carousel':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" strokeDasharray="4 2.5" />
          <circle cx="12" cy="12" r="3.4" fill="currentColor" opacity="0.3" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="12" cy="3.5" r="1.5" fill="currentColor" />
          <circle cx="19.4" cy="16.2" r="1.5" fill="currentColor" />
          <circle cx="4.6" cy="16.2" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'skull':
      return (
        <svg {...common}>
          <path d="M12 3.8c-4.3 0-7.5 3.1-7.5 7 0 2.4 1.2 4.3 3 5.4V19a1.2 1.2 0 0 0 1.2 1.2h6.6a1.2 1.2 0 0 0 1.2-1.2v-2.8c1.8-1.1 3-3 3-5.4 0-3.9-3.2-7-7.5-7Z" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="9.4" cy="11.4" r="1.3" fill="currentColor" />
          <circle cx="14.6" cy="11.4" r="1.3" fill="currentColor" />
          <path d="M10.2 17.5v2.5M13.8 17.5v2.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...common}>
          <rect x="5" y="10.5" width="14" height="10" rx="2.2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="12" cy="15.3" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'unlock':
      return (
        <svg {...common}>
          <rect x="5" y="10.5" width="14" height="10" rx="2.2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M8 10.5V7.8a4 4 0 0 1 7.6-1.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="12" cy="15.3" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'sell':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.6" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12 7v10M15 9.6c0-1.3-1.3-2.1-3-2.1s-3 .8-3 2.1c0 1.4 1.3 1.9 3 2.3 1.7.4 3 .9 3 2.3 0 1.3-1.3 2.3-3 2.3s-3-.9-3-2.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'pin':
      return (
        <svg {...common}>
          <path d="M15.5 3.8l4.7 4.7-3.4 3.4.5 4.2-4.6-4.6-5.2 5.2-2.2 2.2 2.2-2.2 5.2-5.2-4.6-4.6 4.2.5 3.2-3.6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'party':
      return (
        <svg {...common}>
          <path d="M12 2.8L14.5 9.5L21.2 12L14.5 14.5L12 21.2L9.5 14.5L2.8 12L9.5 9.5L12 2.8Z" fill="currentColor" opacity="0.28" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      );
    case 'portal':
      return (
        <svg {...common}>
          <ellipse cx="12" cy="12" rx="8.5" ry="9.5" stroke="currentColor" strokeWidth="1.8" strokeDasharray="4 2" />
          <ellipse cx="12" cy="12" rx="4.8" ry="6.2" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...common}>
          <rect x="8.5" y="8.5" width="11" height="12" rx="2" stroke="currentColor" strokeWidth="1.85" />
          <path d="M15.5 8.5V5.5A1.5 1.5 0 0 0 14 4H6A1.5 1.5 0 0 0 4.5 5.5v10A1.5 1.5 0 0 0 6 17h2.5" stroke="currentColor" strokeWidth="1.85" />
        </svg>
      );
    case 'download':
      return (
        <svg {...common}>
          <path d="M12 3v12m0 0-4-4m4 4 4-4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'share':
      return (
        <svg {...common}>
          <circle cx="18" cy="5" r="2.6" stroke="currentColor" strokeWidth="2" />
          <circle cx="6" cy="12" r="2.6" stroke="currentColor" strokeWidth="2" />
          <circle cx="18" cy="19" r="2.6" stroke="currentColor" strokeWidth="2" />
          <path d="m8.3 10.7 7.4-4.4M8.3 13.3l7.4 4.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'send':
      return (
        <svg {...common}>
          <path d="M3.5 11.5L20.5 4.2L15.2 20.5L11.6 13.2L3.5 11.5Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
        </svg>
      );
    case 'chart':
      return (
        <svg {...common}>
          <path d="M4 19.5h16M7 16v-4.5M12 16V7.5M17 16V10" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'duplicator':
      return (
        <svg {...common}>
          <polygon points="9.5,3.5 15,7.5 15,14.5 9.5,18.5 4,14.5 4,7.5" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.8" />
          <polygon points="14.5,5.5 20,9.5 20,16.5 14.5,20.5 9,16.5 9,9.5" fill="currentColor" opacity="0.32" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'remover':
      return (
        <svg {...common}>
          <path d="M6.5 5.5v7.5a5.5 5.5 0 0 0 11 0V5.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M4.5 6.5h4M15.5 6.5h4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'phoneRotate':
      return (
        <svg {...common}>
          <rect x="6.5" y="3.5" width="11" height="17" rx="2.2" stroke="currentColor" strokeWidth="1.9" />
          <circle cx="12" cy="17.5" r="0.9" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <polygon points="12,3 20,12 12,21 4,12" fill="currentColor" />
        </svg>
      );
  }
});

/**
 * 23 Authentic Minimalist Geometric Trait Crests (《金铲铲之战 / 云顶之弈》 Style)
 * Rendered inside every hexagonal synergy badge across HUD, tooltips & team planner.
 */
export const TraitVectorIcon = React.memo(function TraitVectorIcon({
  traitId,
  size = 15,
}: {
  traitId: TraitId | string;
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    className: `trait-vec-svg trait-${traitId}`,
    'aria-hidden': true as const,
  };

  switch (traitId) {
    case 'yordle':
      return (
        <svg {...common}>
          <path d="M4.5 12.5C4.5 7.5 8 4 12 4s7.5 3.5 7.5 8.5H4.5Z" fill="currentColor" opacity="0.9" />
          <path d="M9.5 12.5v6a2.5 2.5 0 0 0 5 0v-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="9.2" cy="8.5" r="1.2" fill="#0b1326" />
          <circle cx="14.6" cy="9.2" r="1" fill="#0b1326" />
        </svg>
      );
    case 'demacia':
      return (
        <svg {...common}>
          <path d="M12 2.5L15 8.5L21 7L17 13.5L12 21.5L7 13.5L3 7L9 8.5L12 2.5Z" fill="currentColor" />
          <path d="M12 6.5v11" stroke="#0b1326" strokeWidth="1.5" />
        </svg>
      );
    case 'freljord':
      return (
        <svg {...common}>
          <path d="M12 2.5v19M3.8 7.3l16.4 9.4M20.2 7.3L3.8 16.7" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <polygon points="12,7.5 15.8,12 12,16.5 8.2,12" fill="currentColor" />
        </svg>
      );
    case 'noxus':
      return (
        <svg {...common}>
          <path d="M5 4.5L12 8.5L19 4.5L17.5 15L12 21L6.5 15L5 4.5Z" fill="currentColor" opacity="0.88" />
          <polygon points="12,9.5 14.5,13.5 12,17.5 9.5,13.5" fill="#0b1326" />
        </svg>
      );
    case 'ionia':
      return (
        <svg {...common}>
          <path d="M12 3.2c2.2 2.5 2.2 5.4 0 7.6-2.2-2.2-2.2-5.1 0-7.6ZM12 13.2c2.2 2.5 2.2 5.4 0 7.6-2.2-2.2-2.2-5.1 0-7.6ZM3.2 12c2.5-2.2 5.4-2.2 7.6 0-2.2 2.2-5.1 2.2-7.6 0ZM13.2 12c2.5-2.2 5.4-2.2 7.6 0-2.2 2.2-5.1 2.2-7.6 0Z" fill="currentColor" />
          <circle cx="12" cy="12" r="2.1" fill="currentColor" />
        </svg>
      );
    case 'targon':
      return (
        <svg {...common}>
          <path d="M3 19L10.5 5.5L14.8 12.8L17.5 8.8L21 19H3Z" fill="currentColor" opacity="0.9" />
          <polygon points="12,2 13.1,4.6 15.8,5 13.8,6.7 14.3,9.2 12,7.9 9.7,9.2 10.2,6.7 8.2,5 10.9,4.6" fill="currentColor" />
        </svg>
      );
    case 'zaun':
      return (
        <svg {...common}>
          <path d="M9.5 3.5h5v4.8l4.5 7.7a2.5 2.5 0 0 1-2.2 3.8H7.2A2.5 2.5 0 0 1 5 16l4.5-7.7V3.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M7.6 14.5h8.8l1.6 2.8a1 1 0 0 1-.9 1.5H6.9a1 1 0 0 1-.9-1.5l1.6-2.8Z" fill="currentColor" />
        </svg>
      );
    case 'darkin':
      return (
        <svg {...common}>
          <path d="M12 2.5L16.5 9.5L21 7.5L17.5 16L12 21.5L6.5 16L3 7.5L7.5 9.5L12 2.5Z" fill="currentColor" />
          <ellipse cx="12" cy="12.2" rx="2.6" ry="1.6" fill="#0b1326" />
        </svg>
      );
    case 'piltover':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2.1" />
          <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.2 2.2M16.3 16.3l2.2 2.2M18.5 5.5l-2.2 2.2M7.7 16.3l-2.2 2.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'shadow_isles':
      return (
        <svg {...common}>
          <path d="M12 3C7.8 3 5 6.4 5 10.6v8.9l3.5-2.5 3.5 2.5 3.5-2.5 3.5 2.5v-8.9C19 6.4 16.2 3 12 3Z" fill="currentColor" opacity="0.9" />
          <circle cx="9.6" cy="10.2" r="1.4" fill="#0b1326" />
          <circle cx="14.4" cy="10.2" r="1.4" fill="#0b1326" />
        </svg>
      );
    case 'void':
      return (
        <svg {...common}>
          <path d="M2.5 12C5.2 6.8 8.5 4.8 12 4.8s6.8 2 9.5 7.2c-2.7 5.2-6 7.2-9.5 7.2S5.2 17.2 2.5 12Z" stroke="currentColor" strokeWidth="2.1" />
          <ellipse cx="12" cy="12" rx="2.4" ry="4.5" fill="currentColor" />
        </svg>
      );
    case 'shurima':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="5" fill="currentColor" />
          <path d="M12 2.2v3.2M12 18.6v3.2M2.2 12h3.2M18.6 12h3.2M5 5l2.4 2.4M16.6 16.6L19 19M19 5l-2.4 2.4M7.4 16.6L5 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'warden':
      return (
        <svg {...common}>
          <path d="M12 2.8L19.5 6v6.8c0 4.5-3.2 7.4-7.5 8.8-4.3-1.4-7.5-4.3-7.5-8.8V6L12 2.8Z" fill="currentColor" opacity="0.9" />
          <path d="M12 6.5v11M8.2 10.5h7.6" stroke="#0b1326" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'berserker':
      return (
        <svg {...common}>
          <path d="M6 19L17.5 7.5M12.5 4.5c3.5 0 6.5 2.8 7 6.5-3.2-.4-5.8-2.4-7-6.5ZM5.5 7.5L17 19" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'marksman':
      return (
        <svg {...common}>
          <path d="M6 18C6 10.5 10.5 6 18 6M7.5 16.5L18.5 5.5M14 5.5h4.5V10" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'gunner':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="2.6" fill="currentColor" />
          <path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'sorcerer':
      return (
        <svg {...common}>
          <path d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6L12 2.5Z" fill="currentColor" />
        </svg>
      );
    case 'assassin':
      return (
        <svg {...common}>
          <path d="M5 19L19 5M14 5h5v5M5 5l6 6M13 13l6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'mystic':
      return (
        <svg {...common}>
          <path d="M12 3.2A8.8 8.8 0 1 0 20.8 12 7 7 0 0 1 12 3.2Z" fill="currentColor" />
          <circle cx="16.5" cy="7.5" r="2" fill="currentColor" />
        </svg>
      );
    case 'brawler':
      return (
        <svg {...common}>
          <path d="M6 12V8.5a1.5 1.5 0 0 1 3 0V11m0-3.5a1.5 1.5 0 0 1 3 0V11m0-3a1.5 1.5 0 0 1 3 0V11m0-2a1.5 1.5 0 0 1 3 0v5.5a5.5 5.5 0 0 1-5.5 5.5H10A4.5 4.5 0 0 1 5.5 15.5V12H6Z" fill="currentColor" opacity="0.92" />
        </svg>
      );
    case 'invoker':
      return (
        <svg {...common}>
          <polygon points="12,3 20,17.5 4,17.5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="12" cy="13" r="2.6" fill="currentColor" />
        </svg>
      );
    case 'slayer':
      return (
        <svg {...common}>
          <path d="M18.5 3.5C12 4 6.5 9.2 5.5 16.5l4-1.5L12 20.5c3.5-4.5 6.5-10 6.5-17Z" fill="currentColor" />
        </svg>
      );
    case 'challenger':
      return (
        <svg {...common}>
          <polygon points="13.5,2.5 5,13 11,13 9.5,21.5 19,10.5 13,10.5" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <polygon points="12,3 20,12 12,21 4,12" fill="currentColor" />
        </svg>
      );
  }
});

/**
 * Sculpted AAA Placement Trophy/Medallion for Post-Match Summary (#1~#8)
 */
export const PlacementCrestSvg = React.memo(function PlacementCrestSvg({
  placement,
  size = 44,
}: {
  placement: number;
  size?: number;
}) {
  if (placement === 1) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="pcGold" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff8cc" />
            <stop offset="45%" stopColor="#ffd24d" />
            <stop offset="100%" stopColor="#b87312" />
          </linearGradient>
        </defs>
        <polygon points="32,4 56,16 56,48 32,60 8,48 8,16" fill="rgba(42,26,4,0.85)" stroke="url(#pcGold)" strokeWidth="2.8" />
        <path d="M16 42L19 22L27 30L32 18L37 30L45 22L48 42H16Z" fill="url(#pcGold)" stroke="#fff4b8" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="17" y="45" width="30" height="4" rx="2" fill="url(#pcGold)" />
        <circle cx="32" cy="14" r="2.6" fill="#fff9d6" />
      </svg>
    );
  }
  if (placement <= 4) {
    const stroke = placement === 2 ? '#e2f1ff' : placement === 3 ? '#f2a663' : '#6be3ff';
    const fill = placement === 2 ? '#9cc4e8' : placement === 3 ? '#c97636' : '#35a6e6';
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <polygon points="32,5 55,17 55,47 32,59 9,47 9,17" fill="rgba(12,24,46,0.9)" stroke={stroke} strokeWidth="2.6" />
        <polygon points="32,12 49,21 49,43 32,52 15,43 15,21" fill={fill} opacity="0.22" />
        <text x="32" y="39" textAnchor="middle" fill={stroke} fontSize="22" fontWeight="900" fontFamily="system-ui, sans-serif">
          #{placement}
        </text>
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <polygon points="32,6 54,18 54,46 32,58 10,46 10,18" fill="rgba(18,26,44,0.9)" stroke="#6d83a8" strokeWidth="2.2" />
      <text x="32" y="39" textAnchor="middle" fill="#a8bede" fontSize="20" fontWeight="900" fontFamily="system-ui, sans-serif">
        #{placement}
      </text>
    </svg>
  );
});

/**
 * 7 Bespoke Multi-Layered Animated AAA Celestial Portal Emblems
 * Replaces crude crab/hammer/sparkles emojis in Opening Starlight Encounter!
 */
export const StarlightPortalEmblemSvg = React.memo(function StarlightPortalEmblemSvg({
  portalId,
  rarity,
  size = 112,
}: {
  portalId: string;
  rarity: 'silver' | 'gold' | 'prismatic';
  size?: number;
}) {
  const uid = `sp_${portalId}_${rarity}`;
  const palette =
    rarity === 'prismatic'
      ? { c1: '#72f8ff', c2: '#d978ff', c3: '#ffd966', ring: '#e8a8ff', glow: 'rgba(201,120,255,0.45)' }
      : rarity === 'gold'
        ? { c1: '#fff3b0', c2: '#f5b83d', c3: '#c87314', ring: '#ffd86b', glow: 'rgba(255,196,72,0.42)' }
        : { c1: '#e6f7ff', c2: '#78d2ff', c3: '#3b82d6', ring: '#8ce0ff', glow: 'rgba(110,210,255,0.38)' };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      className={`sp-emblem-svg rarity-${rarity}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}_grad`} x1="16" y1="12" x2="104" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.c1} />
          <stop offset="52%" stopColor={palette.c2} />
          <stop offset="100%" stopColor={palette.c3} />
        </linearGradient>
        <radialGradient id={`${uid}_core`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={palette.c1} stopOpacity="0.46" />
          <stop offset="58%" stopColor={palette.c2} stopOpacity="0.16" />
          <stop offset="100%" stopColor="#071124" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient Celestial Core Glow */}
      <circle cx="60" cy="60" r="54" fill={`url(#${uid}_core)`} />

      {/* Outer Slowly Rotating Arcane Rune Ring */}
      <g className="sp-ring-outer">
        <circle cx="60" cy="60" r="51" stroke={`url(#${uid}_grad)`} strokeWidth="1.8" strokeDasharray="9 5 2 5" opacity="0.88" />
        <polygon points="60,4 63.5,11 56.5,11" fill={palette.c1} />
        <polygon points="60,116 63.5,109 56.5,109" fill={palette.c1} />
        <polygon points="4,60 11,56.5 11,63.5" fill={palette.c2} />
        <polygon points="116,60 109,56.5 109,63.5" fill={palette.c2} />
      </g>

      {/* Counter-Rotating Inner Hextech Geometry */}
      <g className="sp-ring-inner">
        <polygon
          points="60,16 98,38 98,82 60,104 22,82 22,38"
          fill="rgba(8,18,38,0.72)"
          stroke={`url(#${uid}_grad)`}
          strokeWidth="2.2"
        />
        <circle cx="60" cy="60" r="36" stroke={palette.ring} strokeWidth="1.2" strokeDasharray="16 8" opacity="0.6" />
      </g>

      {/* Bespoke Centerpiece Artwork Per Portal */}
      {portalId === 'ornn_forge_portal' && (
        <g className="sp-art-float">
          {/* Molten Forgemaster Anvil & Runic Hammer */}
          <path d="M35 66h50c-1.8 8-7 12.5-15 13.5l5 12.5H45l4.2-12.5C41.5 78.5 36.8 74 35 66Z" fill={`url(#${uid}_grad)`} opacity="0.92" />
          <rect x="44" y="61" width="32" height="5" rx="2" fill={palette.c1} />
          <path d="M62 34l14 14-6 6-14-14 6-6Z" fill={palette.c1} stroke={palette.c3} strokeWidth="1.6" />
          <path d="M58 46L44 60" stroke="#ffe7a6" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="46" cy="40" r="2.2" fill="#fff4b8" />
          <circle cx="77" cy="42" r="1.8" fill="#ff9d47" />
          <circle cx="72" cy="31" r="1.5" fill="#fff4b8" />
        </g>
      )}

      {portalId === 'scuttle_puddle' && (
        <g className="sp-art-float">
          {/* Ionian Jade-Gold River Treasure Lotus & Radiant Loot Orb */}
          <ellipse cx="60" cy="80" rx="25" ry="7" fill="rgba(72,240,210,0.22)" stroke="#68f5de" strokeWidth="1.4" />
          <path d="M60 76C45 76 35 66 36 55c8 2 14 7 18 14 2-11 6-20 6-20s4 9 6 20c4-7 10-12 18-14 1 11-9 21-24 21Z" fill={`url(#${uid}_grad)`} opacity="0.9" />
          <circle cx="60" cy="46" r="12" fill="rgba(16,44,68,0.88)" stroke="#fff0a8" strokeWidth="2.4" />
          <polygon points="60,37 66.5,46 60,55 53.5,46" fill="#70fff0" />
          <circle cx="43" cy="42" r="2.5" fill="#ffe27a" />
          <circle cx="77" cy="42" r="2.5" fill="#ffe27a" />
        </g>
      )}

      {portalId === 'radiant_blessing' && (
        <g className="sp-art-float">
          {/* Demacian Winged Sunburst Sanctum Blade & Prismatic Halo */}
          <circle cx="60" cy="52" r="19" stroke={palette.c1} strokeWidth="1.6" strokeDasharray="4 4" opacity="0.85" />
          <path d="M60 24L65 56L60 88L55 56L60 24Z" fill={`url(#${uid}_grad)`} />
          <path d="M32 52C40 42 48 44 55 54C46 58 39 62 32 52Z" fill={palette.c1} opacity="0.9" />
          <path d="M88 52C80 42 72 44 65 54C74 58 81 62 88 52Z" fill={palette.c2} opacity="0.9" />
          <path d="M46 63h28" stroke="#fff6cc" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="60" cy="52" r="4.5" fill="#ffffff" />
        </g>
      )}

      {portalId === 'duplicator_blessing' && (
        <g className="sp-art-float">
          {/* Crystalline Twin-Prism Champion Duplicator */}
          <polygon points="50,33 65,44 65,68 50,79 35,68 35,44" fill="rgba(96,232,255,0.22)" stroke="#8ef4ff" strokeWidth="2.2" />
          <polygon points="70,41 85,52 85,76 70,87 55,76 55,52" fill={`url(#${uid}_grad)`} opacity="0.86" stroke="#fff4c4" strokeWidth="2" />
          <polygon points="60,46 66,57 60,68 54,57" fill="#ffffff" />
          <circle cx="60" cy="30" r="2.4" fill="#ffe588" />
        </g>
      )}

      {portalId === 'golden_windfall' && (
        <g className="sp-art-float">
          {/* Piltover Hex-Vault Overflowing Gold Core */}
          <path d="M36 56h48v24a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6V56Z" fill="rgba(22,36,64,0.9)" stroke={`url(#${uid}_grad)`} strokeWidth="2.4" />
          <path d="M34 56l7-14h38l7 14H34Z" fill={`url(#${uid}_grad)`} opacity="0.9" />
          <circle cx="48" cy="40" r="6" fill="#ffe27a" stroke="#fff7cf" strokeWidth="1.5" />
          <circle cx="61" cy="35" r="7" fill="#ffd147" stroke="#fff7cf" strokeWidth="1.6" />
          <circle cx="73" cy="41" r="5.5" fill="#ffbe33" stroke="#fff7cf" strokeWidth="1.5" />
          <polygon points="60,62 65,70 60,78 55,70" fill="#70f2ff" />
        </g>
      )}

      {portalId === 'tactician_vitality' && (
        <g className="sp-art-float">
          {/* Mount Targon Celestial Heart-Crystal Aegis */}
          <path d="M60 32L82 43v18c0 14-9.5 23-22 28-12.5-5-22-14-22-28V43L60 32Z" fill="rgba(16,32,62,0.85)" stroke={`url(#${uid}_grad)`} strokeWidth="2.5" />
          <path d="M60 76s-14-9-16-18a8.8 8.8 0 0 1 16-7.2A8.8 8.8 0 0 1 76 58c-2 9-16 18-16 18Z" fill={`url(#${uid}_grad)`} />
          <circle cx="60" cy="57" r="4" fill="#ffffff" opacity="0.88" />
        </g>
      )}

      {portalId === 'emblem_feast' && (
        <g className="sp-art-float">
          {/* Shuriman Levitating Tome of Traits & Sun-Disc Sigil */}
          <path d="M34 46c8-4 18-3 26 3 8-6 18-7 26-3v32c-8-4-18-3-26 3-8-6-18-7-26-3V46Z" fill="rgba(18,28,58,0.9)" stroke={`url(#${uid}_grad)`} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M60 49v32" stroke={palette.c1} strokeWidth="2" />
          <circle cx="60" cy="37" r="9" fill={`url(#${uid}_grad)`} />
          <polygon points="60,30 64,37 60,44 56,37" fill="#ffffff" />
        </g>
      )}

      {/* Fallback Generic Celestial Star Gate for any future custom portal ID */}
      {![
        'ornn_forge_portal',
        'scuttle_puddle',
        'radiant_blessing',
        'duplicator_blessing',
        'golden_windfall',
        'tactician_vitality',
        'emblem_feast',
      ].includes(portalId) && (
        <g className="sp-art-float">
          <polygon points="60,26 70,50 94,60 70,70 60,94 50,70 26,60 50,50" fill={`url(#${uid}_grad)`} />
          <circle cx="60" cy="60" r="8" fill="#ffffff" />
        </g>
      )}
    </svg>
  );
});
