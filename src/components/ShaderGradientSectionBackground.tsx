import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import { useMediaQuery } from "@/hooks/use-media-query";

type ShaderGradientSectionBackgroundProps = {
  drift?: "left" | "right";
  /** Opacity of the black wash layered over the shader (0-1). Lower = brighter. */
  dim?: number;
  /** Shader brightness multiplier passed straight to the ShaderGradient uniform. */
  brightness?: number;
  /** Extra saturation applied to the shader canvas via CSS filter. */
  saturation?: number;
  /** Opacity of the shader canvas layer (0-1). Higher = more visible gradient. */
  shaderOpacity?: number;
  /** Strength of the bottom dark vignette (0 = none, 1 = full). */
  vignetteStrength?: number;
};

const ShaderGradientSectionBackground = ({
  drift = "left",
  dim = 0,
  brightness = 1.1,
  saturation = 1.12,
  shaderOpacity = 0.6,
  vignetteStrength = 1,
}: ShaderGradientSectionBackgroundProps) => {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-black"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_10%_24%,rgba(255,80,5,0.42),transparent_44%),radial-gradient(ellipse_at_72%_12%,rgba(219,186,149,0.22),transparent_42%),radial-gradient(ellipse_at_92%_72%,rgba(208,188,225,0.2),transparent_46%)]" />
      <div
        className="absolute inset-[-18%] mix-blend-screen"
        style={{ opacity: shaderOpacity }}
        style={{ filter: `saturate(${saturation}) contrast(1.08)` }}
      >
        <ShaderGradientCanvas
          pixelDensity={0.8}
          fov={45}
          pointerEvents="none"
          lazyLoad
          rootMargin="2800px"
          powerPreference="low-power"
          style={{ pointerEvents: "none" }}
        >
          <ShaderGradient
            control="props"
            type="plane"
            animate={reduceMotion ? "off" : "on"}
            uSpeed={0.22}
            uStrength={4}
            uDensity={1.3}
            uFrequency={5.5}
            uAmplitude={1}
            color1="#ff5005"
            color2="#dbba95"
            color3="#d0bce1"
            grain="on"
            grainBlending={0.22}
            lightType="3d"
            brightness={brightness}
            reflection={0.1}
            shader="defaults"
            cAzimuthAngle={drift === "left" ? 180 : 220}
            cPolarAngle={90}
            cDistance={3.6}
            positionX={drift === "left" ? -1.2 : 0.2}
            positionY={drift === "left" ? 0 : -0.2}
            positionZ={0}
            rotationX={0}
            rotationY={drift === "left" ? 10 : -14}
            rotationZ={drift === "left" ? 50 : 132}
            range="disabled"
            rangeStart={0}
            rangeEnd={40}
            wireframe={false}
          />
        </ShaderGradientCanvas>
      </div>
      <div className="absolute inset-0 bg-black" style={{ opacity: dim }} />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 0%,rgba(255,80,5,0.24),transparent 36%), linear-gradient(180deg,rgba(0,0,0,${0.36 * vignetteStrength}) 0%,rgba(0,0,0,${0.88 * vignetteStrength}) 84%)`,
        }}
      />
    </div>
  );
};

export default ShaderGradientSectionBackground;
