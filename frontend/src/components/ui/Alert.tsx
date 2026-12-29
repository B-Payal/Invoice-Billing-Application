import type { ReactNode } from "react";

interface AlertProps {
  variant?: "error" | "success" | "info";
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
}

const variantClasses: Record<NonNullable<AlertProps["variant"]>, string> = {
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

export function Alert({
  variant = "info",
  title,
  children,
  onDismiss,
}: AlertProps) {
  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-sm ${variantClasses[variant]}`}
    >
      <div>
        {title && <p className="font-medium">{title}</p>}
        <div>{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-current opacity-70 hover:opacity-100"
          aria-label="Dismiss"
        >
          &times;
        </button>
      )}
    </div>
  );
}
