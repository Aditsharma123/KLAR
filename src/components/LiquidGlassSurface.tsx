import React, { useCallback, useRef } from "react";

interface LiquidGlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "light" | "dark";
  children: React.ReactNode;
}

/**
 * Pointer-reactive Apple Liquid Glass wrapper.
 * Tracks pointer coordinates directly via CSS custom properties without
 * triggering React re-renders during pointer movement.
 */
export const LiquidGlassSurface: React.FC<LiquidGlassSurfaceProps> = ({
  variant = "light",
  className = "",
  children,
  onMouseMove,
  onMouseLeave,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (onMouseMove) onMouseMove(e);
      const node = ref.current;
      if (!node) return;
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = ((clientX - rect.left) / rect.width) * 100;
        const py = ((clientY - rect.top) / rect.height) * 100;
        node.style.setProperty("--gx", `${px.toFixed(1)}%`);
        node.style.setProperty("--gy", `${py.toFixed(1)}%`);
        node.style.setProperty("--g-alpha", "1");
      });
    },
    [onMouseMove]
  );

  const handleMouseLeave = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (onMouseLeave) onMouseLeave(e);
      const node = ref.current;
      if (!node) return;
      node.style.setProperty("--g-alpha", "0");
    },
    [onMouseLeave]
  );

  const variantClass = variant === "dark" ? "liquid-card-dark" : "liquid-card-light";

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`liquid-glass-surface liquid-glass-rim ${variantClass} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
