import type { CSSProperties } from "react";
import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import { useMediaQuery } from "@/hooks/use-media-query";

const scribbleMaskStyle: CSSProperties = {
  WebkitMaskImage: "url('/assets/images/landing/hero-scribble-mask.svg')",
  maskImage: "url('/assets/images/landing/hero-scribble-mask.svg')",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
  WebkitMaskPosition: "center",
  maskPosition: "center",
  WebkitMaskSize: "100% 100%",
  maskSize: "100% 100%",
};

const HeroWordScribble = () => {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -left-[0.06em] -right-[0.06em] top-[66%] h-[0.85em] -translate-y-1/2 -z-10"
      style={scribbleMaskStyle}
    >
      <ShaderGradientCanvas
        pixelDensity={0.6}
        fov={45}
        pointerEvents="none"
        lazyLoad
        rootMargin="1200px"
        powerPreference="low-power"
        style={{ pointerEvents: "none" }}
      >
        <ShaderGradient
          control="props"
          type="plane"
          animate={reduceMotion ? "off" : "on"}
          uSpeed={0.28}
          uStrength={2.8}
          uDensity={1.35}
          uFrequency={4.5}
          uAmplitude={1}
          color1="#ffe09a"
          color2="#f08b6a"
          color3="#40362d"
          grain="on"
          grainBlending={0.08}
          lightType="3d"
          brightness={1.35}
          reflection={0.12}
          shader="defaults"
          cAzimuthAngle={210}
          cPolarAngle={95}
          cDistance={3.6}
          positionX={0.22}
          positionY={-0.08}
          positionZ={0}
          rotationX={0}
          rotationY={-6}
          rotationZ={20}
          range="disabled"
          rangeStart={0}
          rangeEnd={40}
          wireframe={false}
        />
      </ShaderGradientCanvas>
    </span>
  );
};

export default HeroWordScribble;
