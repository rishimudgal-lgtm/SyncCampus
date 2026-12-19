type SyncCampusLogoProps = { size?: number; className?: string }

export function SyncCampusLogo({ size = 34, className = '' }: SyncCampusLogoProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label="SyncCampus" role="img">
      <defs>
        <linearGradient id="sync-campus-gradient" x1="4" y1="4" x2="35" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <path d="M22.7 5.5H32a3 3 0 0 1 3 3v23a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3v-5.3" stroke="url(#sync-campus-gradient)" strokeWidth="2.25" strokeLinejoin="round" />
      <path d="M20.5 11.2H8a3 3 0 0 0-3 3v11.6a3 3 0 0 0 3 3h12.5a3 3 0 0 0 3-3V14.2a3 3 0 0 0-3-3Z" fill="url(#sync-campus-gradient)" fillOpacity=".13" stroke="url(#sync-campus-gradient)" strokeWidth="2.25" />
      <path d="M10.4 20h4.2l3.2-3.3 3.1 3.3" stroke="url(#sync-campus-gradient)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10.4" cy="20" r="2.25" fill="#4F46E5" />
      <circle cx="17.8" cy="16.7" r="2.25" fill="#6551E8" />
      <circle cx="20.9" cy="20" r="2.25" fill="#7C3AED" />
      <path d="M19.5 26h8M19.5 29.7h8" stroke="url(#sync-campus-gradient)" strokeWidth="1.7" strokeLinecap="round" opacity=".72" />
    </svg>
  )
}

