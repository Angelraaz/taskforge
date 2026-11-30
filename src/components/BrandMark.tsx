import React from 'react';

interface SplitHammerIconProps {
  className?: string;
}

/**
 * Custom split-color hammer mark: left half Electric Cyan (#00f0ff), right half Vibrant Gold (#ffbe0b).
 */
export const SplitHammerIcon: React.FC<SplitHammerIconProps> = ({ className = 'w-5 h-5' }) => {
  const gradId = React.useId();

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="50%" stopColor="#00f0ff" />
          <stop offset="50%" stopColor="#ffbe0b" />
        </linearGradient>
      </defs>
      {/* Hammer head & handle with clean crisp stroke in split vibrant colors */}
      <path
        d="M15 12l-8.5 8.5c-.83.83-2.17.83-3 0 0 0 0 0 0 0a2.12 2.12 0 0 1 0-3L12 9"
        stroke={`url(#${gradId})`}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.64 15L22 10.64"
        stroke={`url(#${gradId})`}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"
        stroke={`url(#${gradId})`}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

interface TaskForgeWordmarkProps {
  className?: string;
}

/**
 * Wordmark split cleanly down the middle (50%/50%) into two vibrant high-contrast colors.
 */
export const TaskForgeWordmark: React.FC<TaskForgeWordmarkProps> = ({ className = '' }) => {
  return (
    <span
      className={`inline-block font-black tracking-tight bg-clip-text text-transparent select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)] ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(90deg, #00f0ff 0%, #00f0ff 50%, #ffbe0b 50%, #ffbe0b 100%)',
      }}
    >
      TaskForge
    </span>
  );
};
