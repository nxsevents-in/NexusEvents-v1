import LiquidGlass, { type LiquidGlassProps } from "liquid-glass-react"
import { cn } from "@/lib/utils"

export type { LiquidGlassProps }

export const Glass = ({
  children,
  className,
  cornerRadius = 12,
  blurAmount = 8,
  saturation = 1.2,
  aberrationIntensity = 2,
  elasticity = 0.3,
  displacementScale = 8,
  mode = "standard",
  ...props
}: LiquidGlassProps) => (
  <LiquidGlass
    className={cn(className)}
    cornerRadius={cornerRadius}
    blurAmount={blurAmount}
    saturation={saturation}
    aberrationIntensity={aberrationIntensity}
    elasticity={elasticity}
    displacementScale={displacementScale}
    mode={mode}
    {...props}
  >
    {children}
  </LiquidGlass>
)

export function GlassInteractive({
  children,
  className,
  cornerRadius = 12,
  blurAmount = 6,
  saturation = 1.3,
  aberrationIntensity = 3,
  elasticity = 0.5,
  displacementScale = 10,
  mode = "prominent",
  ...props
}: LiquidGlassProps) {
  return (
    <div className={cn("relative", className)}>
      <div className="absolute inset-0 -z-10">
        <Glass
          blurAmount={blurAmount}
          saturation={saturation}
          aberrationIntensity={aberrationIntensity}
          elasticity={elasticity}
          displacementScale={displacementScale}
          cornerRadius={cornerRadius}
          mode={mode}
        />
      </div>
      {children}
    </div>
  )
}