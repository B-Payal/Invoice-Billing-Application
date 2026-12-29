import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

interface BaseFieldProps {
  label: string;
  id: string;
  error?: string;
  hint?: string;
}

const baseInputClasses =
  "block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-950 placeholder:text-emerald-500 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:bg-emerald-100 disabled:text-emerald-700";

const errorInputClasses =
  "border-red-400 focus:border-red-500 focus:ring-red-500";

function FieldWrapper({
  label,
  id,
  error,
  hint,
  required,
  children,
}: BaseFieldProps & { required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-emerald-800"
      >
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-emerald-700">{hint}</p>
      ) : null}
    </div>
  );
}

export function InputField({
  label,
  id,
  error,
  hint,
  required,
  className = "",
  ...rest
}: BaseFieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldWrapper
      label={label}
      id={id}
      error={error}
      hint={hint}
      required={required}
    >
      <input
        id={id}
        required={required}
        className={`${baseInputClasses} ${error ? errorInputClasses : ""} ${className}`}
        {...rest}
      />
    </FieldWrapper>
  );
}

export function TextAreaField({
  label,
  id,
  error,
  hint,
  required,
  className = "",
  ...rest
}: BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldWrapper
      label={label}
      id={id}
      error={error}
      hint={hint}
      required={required}
    >
      <textarea
        id={id}
        required={required}
        className={`${baseInputClasses} ${error ? errorInputClasses : ""} ${className}`}
        {...rest}
      />
    </FieldWrapper>
  );
}

export function SelectField({
  label,
  id,
  error,
  hint,
  required,
  children,
  className = "",
  ...rest
}: BaseFieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <FieldWrapper
      label={label}
      id={id}
      error={error}
      hint={hint}
      required={required}
    >
      <select
        id={id}
        required={required}
        className={`${baseInputClasses} ${error ? errorInputClasses : ""} ${className}`}
        {...rest}
      >
        {children}
      </select>
    </FieldWrapper>
  );
}
