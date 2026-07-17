import { ShaderGradient, ShaderGradientCanvas } from "@shadergradient/react";

type ShaderGradientStationaryProps = {
  opacity?: number;
};

const ShaderGradientStationary = ({
  opacity = 0.5,
}: ShaderGradientStationaryProps) => {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black"
      aria-hidden="true"
    >
      <div
        className="absolute inset-[-18%]"
        style={{ opacity }}
      >
        <ShaderGradientCanvas
          pixelDensity={0.6}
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
            animate="off"
            uSpeed={0}
            uStrength={0}
            uDensity={1.3}
            uFrequency={5.5}
            uAmplitude={0}
            color1="#ff5005"
            color2="#dbba95"
            color3="#d0bce1"
            grain="off"
            lightType="3d"
            brightness={0.8}
            reflection={0.1}
            shader="defaults"
            cAzimuthAngle={180}
            cPolarAngle={90}
            cDistance={3.6}
            positionX={-0.5}
            positionY={0}
            positionZ={0}
            rotationX={0}
            rotationY={0}
            rotationZ={0}
            range="disabled"
            rangeStart={0}
            rangeEnd={40}
            wireframe={false}
          />
        </ShaderGradientCanvas>
      </div>
      <div className="absolute inset-0 bg-black" style={{ opacity: 0.6 }} />
    </div>
  );
};

export default ShaderGradientStationary;
