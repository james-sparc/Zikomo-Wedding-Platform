import React from 'react'
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'

// Event-neutral artwork used when an organizer has not uploaded a cover.
export function DesignArtwork({ compact = false }: { compact?: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox={compact ? '0 0 760 260' : '0 0 480 400'}
      preserveAspectRatio="xMidYMid slice" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="wash" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#263e33" />
          <Stop offset="1" stopColor="#66836a" />
        </LinearGradient>
        <LinearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#a9b69a" />
          <Stop offset="1" stopColor="#53735d" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#wash)" />
      {compact ? <>
        <Path d="M425 280C480 130 550 25 760 -20L820 300Z" fill="#5d8068" />
        <Path d="M504 280C555 126 652 48 800 28L820 280Z" fill="url(#leaf)" opacity=".85" />
        <Path d="M590 290C625 171 715 101 800 85L820 290Z" fill="#b2a17c" opacity=".72" />
        {[0, 1, 2, 3, 4].map((n) => <Path key={n} d={`M${445 + n * 22} 280 Q${530 + n * 22} ${55 + n * 12} 800 ${-35 + n * 28}`} fill="none" stroke="#d4c8a5" strokeWidth="1" opacity=".45" />)}
      </> : <>
        <Circle cx="382" cy="72" r="109" fill="#85997c" opacity=".7" />
        <Path d="M0 327C124 256 201 293 307 153C363 80 422 77 510 91V420H0Z" fill="url(#leaf)" />
        <Path d="M0 373C119 305 218 339 335 216C408 140 448 155 510 149V420H0Z" fill="#b3a381" opacity=".85" />
        {[0, 1, 2, 3, 4, 5].map((n) => <Path key={n} d={`M-30 ${300 + n * 15} C${125 + n * 6} ${220 + n * 14} ${205 + n * 8} ${302 + n * 5} 510 ${64 + n * 24}`} fill="none" stroke="#e1d4af" strokeWidth="1.5" opacity=".55" />)}
      </>}
    </Svg>
  )
}
