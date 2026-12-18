import React from 'react';
import type { AppMascot } from '../types';

interface MascotLogoProps {
  mascot?: AppMascot;
  className?: string;
}

export const MascotLogo: React.FC<MascotLogoProps> = ({
  mascot = 'turtle',
  className = 'h-7 w-7',
}) => {
  if (mascot === 'phimosis') {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        {/* Doctor cap */}
        <path
          d="M19 20c0-5 5.5-9 13-9s13 4 13 9v3H19v-3Z"
          fill="#FFFFFF"
          stroke="#0F766E"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Red medical cross on cap */}
        <path
          d="M30.5 13.5h3v2.5H36v3h-2.5v2.5h-3V19H28v-3h2.5v-2.5Z"
          fill="#EF4444"
        />
        {/* Chibi clinic mascot body */}
        <rect
          x="16"
          y="22"
          width="32"
          height="32"
          rx="15"
          fill="#CCFBF1"
          stroke="#0F766E"
          strokeWidth="2.4"
        />
        {/* Bottom scrub uniform */}
        <path
          d="M17 41h30v1c0 6.5-6 11-15 11s-15-4.5-15-11v-1Z"
          fill="#14B8A6"
          stroke="#0F766E"
          strokeWidth="2"
        />
        {/* Friendly eyes & smile */}
        <circle cx="26" cy="31" r="2.3" fill="#0F172A" />
        <circle cx="38" cy="31" r="2.3" fill="#0F172A" />
        <circle cx="26.7" cy="30.2" r="0.8" fill="#FFFFFF" />
        <circle cx="38.7" cy="30.2" r="0.8" fill="#FFFFFF" />
        <path
          d="M28 36c2.2 1.8 5.8 1.8 8 0"
          stroke="#0F766E"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Cute plaster on cheek */}
        <rect
          x="39"
          y="33"
          width="7"
          height="3.5"
          rx="1.5"
          transform="rotate(-15 39 33)"
          fill="#FDE68A"
          stroke="#D97706"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (mascot === 'seal') {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        {/* Tail fin */}
        <path
          d="M12 43l-7-4c-1 4 0 8 3 10l6-3"
          fill="#7D98B3"
          stroke="#1E293B"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Chubby seal body */}
        <path
          d="M12 45c0-11 9-23 22-25 10-1.5 18 5 18 14 0 9-7 16-20 16H18c-3.5 0-6-2-6-5Z"
          fill="#9BB4CC"
          stroke="#1E293B"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Lighter belly & muzzle highlight */}
        <ellipse cx="35" cy="43" rx="12" ry="6" fill="#D9E6F2" />
        {/* Front flipper */}
        <path
          d="M27 41c-4 3-5 8-2 10 3 2 7-1 8-6"
          fill="#829DB8"
          stroke="#1E293B"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Big glossy eyes */}
        <circle cx="38" cy="28" r="3.8" fill="#141B1F" />
        <circle cx="48" cy="28" r="3.8" fill="#141B1F" />
        <circle cx="39.2" cy="26.7" r="1.4" fill="#FFFFFF" />
        <circle cx="49.2" cy="26.7" r="1.4" fill="#FFFFFF" />
        {/* Rosy cheeks */}
        <ellipse cx="34" cy="34" rx="2.8" ry="1.6" fill="#FDA4AF" opacity="0.8" />
        <ellipse cx="51" cy="34" rx="2.6" ry="1.6" fill="#FDA4AF" opacity="0.8" />
        {/* Snout & cute nose */}
        <ellipse cx="44" cy="34.5" rx="6.5" ry="4.5" fill="#E6EFF7" />
        <ellipse cx="44" cy="32.5" rx="2.4" ry="1.7" fill="#1E293B" />
        <path
          d="M41.5 36.2c1.2 1.2 3.8 1.2 5 0"
          stroke="#1E293B"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Whiskers */}
        <path
          d="M36 33.5l-5-1m5 3l-5 .5M51 33.5l5-1m-5 3l5 .5"
          stroke="#334155"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (mascot === 'frog') {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        {/* Back webbed feet */}
        <path
          d="M14 48c-4 1-7 4-6 7 2 1 5-1 8-2 2 2 5 2 6 0l-8-5Z"
          fill="#2E9E5B"
          stroke="#0F4C29"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M50 48c4 1 7 4 6 7-2 1-5-1-8-2-2 2-5 2-6 0l8-5Z"
          fill="#2E9E5B"
          stroke="#0F4C29"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Main chubby frog body */}
        <ellipse
          cx="32"
          cy="38"
          rx="20"
          ry="15"
          fill="#38B764"
          stroke="#0F4C29"
          strokeWidth="2.4"
        />
        {/* Lighter belly */}
        <ellipse cx="32" cy="42" rx="13" ry="9" fill="#B8F2B0" />
        {/* Eye bumps */}
        <circle cx="21" cy="21" r="8.5" fill="#38B764" stroke="#0F4C29" strokeWidth="2.4" />
        <circle cx="43" cy="21" r="8.5" fill="#38B764" stroke="#0F4C29" strokeWidth="2.4" />
        {/* Eyes */}
        <circle cx="21" cy="21" r="5.5" fill="#FFFFFF" />
        <circle cx="43" cy="21" r="5.5" fill="#FFFFFF" />
        <circle cx="22" cy="21" r="3.1" fill="#141B1F" />
        <circle cx="42" cy="21" r="3.1" fill="#141B1F" />
        {/* Eye shines */}
        <circle cx="23.2" cy="19.5" r="1.3" fill="#FFFFFF" />
        <circle cx="43.2" cy="19.5" r="1.3" fill="#FFFFFF" />
        {/* Rosy cheeks */}
        <ellipse cx="17" cy="33" rx="3.4" ry="2" fill="#FF8FA3" opacity="0.85" />
        <ellipse cx="47" cy="33" rx="3.4" ry="2" fill="#FF8FA3" opacity="0.85" />
        {/* Smile */}
        <path
          d="M23 32.5c2.8 3.2 15.2 3.2 18 0"
          stroke="#0F4C29"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Front little hands */}
        <path
          d="M21 44v7m-2.5-1.5L21 51l2.5-1.5"
          stroke="#0F4C29"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M43 44v7m-2.5-1.5L43 51l2.5-1.5"
          stroke="#0F4C29"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Tail */}
      <path
        d="M11 42l-6 2 5 3"
        fill="#70C486"
        stroke="#0F4C29"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Back and front flippers */}
      <path
        d="M18 45c-3 4-4 9-1 10 3 1 6-3 7-7"
        fill="#70C486"
        stroke="#0F4C29"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M39 45c1 5 4 9 7 9 3 0 3-5 0-9"
        fill="#70C486"
        stroke="#0F4C29"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Turtle head */}
      <path
        d="M43 32c3-5 10-7 14-3 3 3 2 9-2 11-4 2-9 2-12 0"
        fill="#7AD691"
        stroke="#0F4C29"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {/* Head eye & smile */}
      <circle cx="52.5" cy="32.5" r="3" fill="#FFFFFF" />
      <circle cx="53.2" cy="32.5" r="1.7" fill="#141B1F" />
      <circle cx="53.8" cy="31.7" r="0.7" fill="#FFFFFF" />
      <path
        d="M50 37.5c2 1 4.5.8 6-.4"
        stroke="#0F4C29"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Plastron / belly rim */}
      <path
        d="M11 43c0 3 9 5 18 5s18-2 18-5"
        fill="#F2D88F"
        stroke="#0F4C29"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Shell dome */}
      <path
        d="M10 42c0-12.5 8.5-22 19.5-22S48 29.5 48 42H10Z"
        fill="#1F8A5B"
        stroke="#0F4C29"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Shell scutes / geometric pattern */}
      <path
        d="M29.5 20l-6 7.5 6 7 6-7-6-7.5Z"
        fill="#34B379"
        stroke="#0F4C29"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 27.5l-9 3.5 3.5 10.5h9l2.5-7-6-7Z"
        fill="#299E6A"
        stroke="#0F4C29"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M35.5 27.5l9 3.5-3.5 10.5h-9l-2.5-7 6-7Z"
        fill="#299E6A"
        stroke="#0F4C29"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Shell highlight */}
      <path
        d="M20 25c2.2-2.1 5-3.2 8-3.5"
        stroke="#A7F3D0"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
};
