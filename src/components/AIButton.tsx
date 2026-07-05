"use client"

import { cn } from "@/lib/utils"

function AIIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="-5 -10 110 110"
      fill="currentColor"
      className={className}
    >
      <path d="m25.016 58.387c0.67578-1.8477 3.293-1.8477 3.9688 0l3.1641 8.6836c0.64062 1.7578 2.0234 3.1406 3.7812 3.7812l8.6836 3.1641c1.8477 0.67578 1.8477 3.293 0 3.9688l-8.6836 3.1641c-1.7578 0.64062-3.1406 2.0234-3.7812 3.7812l-3.1641 8.6836c-0.67578 1.8477-3.293 1.8477-3.9688 0l-3.1641-8.6836c-0.64062-1.7578-2.0234-3.1406-3.7812-3.7812l-8.6836-3.1641c-1.8477-0.67578-1.8477-3.293 0-3.9688l8.6836-3.1641c1.7578-0.64062 3.1406-2.0234 3.7812-3.7812z" />
      <path d="m63.285 25.898c0.92188-2.5312 4.5039-2.5312 5.4297 0l4.3281 11.883c0.87891 2.4023 2.7734 4.2969 5.1758 5.1719l11.883 4.332c2.5312 0.92578 2.5312 4.5078 0 5.4297l-11.883 4.3281c-2.4023 0.87891-4.2969 2.7734-5.1758 5.1758l-4.3281 11.883c-0.92188 2.5312-4.5078 2.5312-5.4297 0l-4.3281-11.883c-0.87891-2.4023-2.7734-4.2969-5.1758-5.1758l-11.883-4.3281c-2.5312-0.92188-2.5312-4.5039 0-5.4297l11.883-4.332c2.4023-0.875 4.2969-2.7695 5.1758-5.1719z" />
      <path d="m26.57 6.3516c0.65625-1.8008 3.2031-1.8008 3.8594 0l3.082 8.4531c0.625 1.7109 1.9727 3.0586 3.6836 3.6836l8.4531 3.0781c1.8008 0.66016 1.8008 3.207 0 3.8633l-8.4531 3.082c-1.7109 0.625-3.0586 1.9727-3.6836 3.6836l-3.082 8.4531c-0.65625 1.8008-3.2031 1.8008-3.8594 0l-3.082-8.4531c-0.625-1.7109-1.9727-3.0586-3.6836-3.6836l-8.4531-3.082c-1.8008-0.65625-1.8008-3.2031 0-3.8633l8.4531-3.0781c1.7109-0.625 3.0586-1.9727 3.6836-3.6836z" />
    </svg>
  )
}

export function AIButton({
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "group relative rounded-full bg-white px-4 py-3 md:px-7 md:py-3 font-semibold text-[#333] shadow-md transition-all duration-300 hover:scale-105 hover:shadow-lg dark:bg-neutral-900 dark:text-white",
        className
      )}
      style={{ fontFamily: "Inter, sans-serif" }}
      {...props}
    >
      {/* Animated gradient border */}
      <span
        className="absolute inset-0 rounded-full p-[2px] md:p-[3px]"
        style={{
          background:
            "linear-gradient(90deg, #00C6FF, #00E5A0, #FFD600, #00C6FF)",
          backgroundSize: "300% 100%",
          animation: "gradient-flow 3s linear infinite",
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        } as any}
      />

      {/* Glow effect on hover */}
      <span
        className="absolute inset-0 rounded-full opacity-0 blur-md transition-opacity duration-300 group-hover:opacity-50"
        style={{
          background:
            "linear-gradient(90deg, #00C6FF, #00E5A0, #FFD600, #00C6FF)",
          backgroundSize: "300% 100%",
          animation: "gradient-flow 3s linear infinite",
        }}
      />

      {/* Button content */}
      <span className="relative z-10 flex items-center gap-2.5">
        <AIIcon className="h-5 w-5 md:h-6 md:w-6" />
        <span className="hidden md:inline text-base font-medium">Ask AI</span>
      </span>

      <style>{`
        @keyframes gradient-flow {
          0% {
            background-position: 0% 50%;
          }
          100% {
            background-position: 300% 50%;
          }
        }
      `}</style>
    </button>
  )
}
