import * as React from "react"
import { toast as sonner } from "sonner"

type ToastProps = {
  title?: React.ReactNode
  description?: React.ReactNode
  variant?: "default" | "destructive" | "success" | "warning" | "info"
  action?: React.ReactNode
  duration?: number
}

const toast = ({ title, description, variant, ...props }: ToastProps) => {
  const message = (title || description || "") as string;
  const opts = {
    description: title ? description : undefined,
    ...props,
  };

  if (variant === "destructive") {
    return sonner.error(message, opts);
  }
  
  // Default to success if no variant to avoid black toasts
  return sonner.success(message, opts);
}

// Attach methods for convenience and compatibility
toast.success = (message: string, opts?: any) => sonner.success(message, opts);
toast.error = (message: string, opts?: any) => sonner.error(message, opts);
toast.info = (message: string, opts?: any) => sonner.info(message, opts);
toast.warning = (message: string, opts?: any) => sonner.warning(message, opts);
toast.dismiss = (id?: string | number) => sonner.dismiss(id);

function useToast() {
  return React.useMemo(() => ({
    toast,
    dismiss: (id?: string | number) => sonner.dismiss(id),
  }), []);
}

export { useToast, toast }
