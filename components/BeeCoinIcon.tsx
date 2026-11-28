import React from 'react';

interface BeeCoinIconProps {
  className?: string;
  size?: number;
}

export const BeeCoinIcon: React.FC<BeeCoinIconProps> = ({ className = 'w-5 h-5', size }) => {
  const dimensionStyle: React.CSSProperties | undefined = size
    ? { width: `${size}px`, height: `${size}px` }
    : undefined;

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 bg-transparent select-none ${className}`}
      style={dimensionStyle}
      aria-hidden="true"
    >
      <img
        src="/assets/aistudio/BEECOINS.png"
        alt="BeeCoin"
        className="w-full h-full object-contain pointer-events-none select-none"
        style={dimensionStyle}
        draggable={false}
      />
    </span>
  );
};
