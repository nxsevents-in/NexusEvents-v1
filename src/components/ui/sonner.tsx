import { useState, useEffect, type ComponentProps } from "react"
import { Toaster as Sonner, toast } from "sonner"

type ToasterProps = ComponentProps<typeof Sonner>

const Toaster = ({ ...props }: ToasterProps) => {
  const [theme, setTheme] = useState<"light" | "dark" | "system">("light")

  useEffect(() => {
    // Basic detection of theme from document class
    const isDark = document.documentElement.classList.contains("dark")
    setTheme(isDark ? "dark" : "light")

    // Optional: Observe changes to the html class
    const observer = new MutationObserver(() => {
      const isDarkNow = document.documentElement.classList.contains("dark")
      setTheme(isDarkNow ? "dark" : "light")
    })

    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:border-[1.5px] group-[.toaster]:shadow-[0_15px_30px_-5px_rgba(0,0,0,0.15),0_10px_10px_-5px_rgba(0,0,0,0.1)] group-[.toaster]:backdrop-blur-md animate-toast-pop",
          success: "group-[.toaster]:border-green-500/30 group-[.toaster]:text-green-600 dark:group-[.toaster]:text-green-400 group-[.toaster]:bg-green-50/50 dark:group-[.toaster]:bg-green-900/10",
          error: "group-[.toaster]:border-red-500/30 group-[.toaster]:text-red-600 dark:group-[.toaster]:text-red-400 group-[.toaster]:bg-red-50/50 dark:group-[.toaster]:bg-red-900/10",
          info: "group-[.toaster]:border-blue-500/30 group-[.toaster]:text-blue-600 dark:group-[.toaster]:text-blue-400 group-[.toaster]:bg-blue-50/50 dark:group-[.toaster]:bg-blue-900/10",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster, toast }
