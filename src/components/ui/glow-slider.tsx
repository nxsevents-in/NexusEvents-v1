import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"

const GlowSlider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => {
  const [isHovered, setIsHovered] = React.useState(false)
  const [isDragging, setIsDragging] = React.useState(false)
  const value = props.value?.[0] || props.defaultValue?.[0] || 0
  const min = props.min || 0
  const max = props.max || 100
  const percentage = ((value - min) / (max - min)) * 100

  return (
    <SliderPrimitive.Root
      ref={ref}
      className={cn(
        "relative flex w-full touch-none select-none items-center py-4",
        className
      )}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onPointerDown={() => setIsDragging(true)}
      onPointerUp={() => setIsDragging(false)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <SliderPrimitive.Range 
          className="absolute h-full bg-gray-900 dark:bg-gray-100"
          style={{ width: `${percentage}%` }}
        />
      </SliderPrimitive.Track>
      
      <SliderPrimitive.Thumb className="relative block h-4 w-4 rounded-full bg-gray-900 dark:bg-gray-100 shadow-sm transition-transform focus:outline-none disabled:pointer-events-none disabled:opacity-50 cursor-grab active:cursor-grabbing hover:scale-110">
        {/* Value Tooltip */}
        <AnimatePresence>
          {isDragging && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: -30 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute left-1/2 -translate-x-1/2 px-2 py-1 bg-gray-900 text-white text-[10px] font-bold rounded shadow-xl pointer-events-none"
            >
              {value}px
            </motion.div>
          )}
        </AnimatePresence>
      </SliderPrimitive.Thumb>
    </SliderPrimitive.Root>
  )
})
GlowSlider.displayName = "GlowSlider"

export { GlowSlider }
