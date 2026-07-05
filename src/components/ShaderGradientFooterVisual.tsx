import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";
import { useMediaQuery } from "@/hooks/use-media-query";

const ShaderGradientFooterVisual = () => {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    <div className="absolute inset-[-18%] opacity-95 mix-blend-multiply grayscale contrast-[1.45] saturate-0">
      <ShaderGradientCanvas
        pixelDensity={0.75}
        fov={45}
        pointerEvents="none"
        lazyLoad
        rootMargin="1400px"
        powerPreference="low-power"
        style={{ pointerEvents: "none" }}
      >
        <ShaderGradient
          control="props"
          type="plane"
          animate={reduceMotion ? "off" : "on"}
          uSpeed={0.18}
          uStrength={3.6}
          uDensity={1.15}
          uFrequency={5.5}
          uAmplitude={1}
          color1="#f2f2ed"
          color2="#050505"
          color3="#7c7c76"
          grain="on"
          grainBlending={0.16}
          lightType="3d"
          brightness={1.15}
          reflection={0.1}
          shader="defaults"
          cAzimuthAngle={188}
          cPolarAngle={92}
          cDistance={3.7}
          positionX={0.56}
          positionY={-0.18}
          positionZ={0}
          rotationX={0}
          rotationY={-12}
          rotationZ={33}
          range="disabled"
          rangeStart={0}
          rangeEnd={40}
          wireframe={false}
        />
      </ShaderGradientCanvas>
    </div>
  );
};

export default ShaderGradientFooterVisual;
