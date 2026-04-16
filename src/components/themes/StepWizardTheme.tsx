'use client';

import { useState, useMemo } from 'react';
import { Form, FormField } from '@/types';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// ============================================================
// StepWizardTheme — Theme แบบ Step-by-Step (Wizard)
// รับ: form, errors, renderField, renderSubmitButton
// หมายเหตุ: Consent step ถูกย้ายไปแสดงที่ ConsentScreen ใน FormRenderer
//           ก่อนเข้า wizard — step ใน wizard จะมีแค่ question steps
// ============================================================

interface StepWizardThemeProps {
  form: Form;
  errors: Record<string, string>;
  renderField: (field: FormField) => React.ReactNode;
  renderSubmitButton: () => React.ReactNode;
}

// ─── แบ่ง fields เป็น steps ──────────────────────────────────
// - Info Box fields → Welcome step (ถ้ามี)
// - Section fields → เริ่ม step ใหม่
// - Heading fields → text element ภายใน step
// รับ: fields (FormField[])
// คืน: array ของ steps
function createSteps(fields: FormField[]): {
  title: string;
  isWelcome?: boolean;
  fields: (FormField | { type: 'heading_render'; label: string; helpText?: string })[]
}[] {
  const steps: {
    title: string;
    isWelcome?: boolean;
    fields: (FormField | { type: 'heading_render'; label: string; helpText?: string })[]
  }[] = [];

  // Step 1: แยก Info Box fields เป็น Welcome step
  const infoBoxFields: (FormField | { type: 'heading_render'; label: string; helpText?: string })[] = [];
  const remainingFields: FormField[] = [];

  fields.forEach((field) => {
    if (field.type === 'info_box') {
      infoBoxFields.push(field);
    } else {
      remainingFields.push(field);
    }
  });

  // เพิ่ม Welcome step ถ้ามี Info Box
  if (infoBoxFields.length > 0) {
    steps.push({ title: 'ยินดีต้อนรับ', isWelcome: true, fields: infoBoxFields });
  }

  // สร้าง steps จาก fields ที่เหลือ
  let currentStepFields: (FormField | { type: 'heading_render'; label: string; helpText?: string })[] = [];
  let currentStepTitle = 'เริ่มต้น';

  remainingFields.forEach((field) => {
    // Section field = เริ่ม step ใหม่
    if (field.type === 'section') {
      if (currentStepFields.length > 0) {
        steps.push({ title: currentStepTitle, fields: currentStepFields });
        currentStepFields = [];
      }
      currentStepTitle = field.label || 'หัวข้อใหม่';
    }
    // Heading field = text element ภายใน step
    else if (field.type === 'heading') {
      currentStepFields.push({
        type: 'heading_render',
        label: field.label || '',
        helpText: field.helpText || field.helpText
      });
    }
    else {
      currentStepFields.push(field);
    }
  });

  // เพิ่ม step สุดท้าย
  if (currentStepFields.length > 0) {
    steps.push({ title: currentStepTitle, fields: currentStepFields });
  }

  return steps;
}

// ─── Logo size classes ───────────────────────────────────────
const getLogoSizeClasses = (size?: string) => {
  switch (size) {
    case 'small': return 'h-12';
    case 'large': return 'h-24';
    case 'medium':
    default: return 'h-16';
  }
};

// ─── Banner color ────────────────────────────────────────────
const getBannerColor = (form: Form) => {
  const colorMap: Record<string, string> = { blue: "#2563EB", black: "#0F172A", white: "#FFFFFF" };
  if (form.banner_color === "custom" && form.banner_custom_color) return form.banner_custom_color;
  return colorMap[form.banner_color || "blue"] || "#2563EB";
};

// ─── Accent color ────────────────────────────────────────────
const getAccentColor = (form: Form) => {
  const colorMap: Record<string, string> = {
    blue: '#2563EB', sky: '#0EA5E9', teal: '#0D9488', emerald: '#059669',
    violet: '#7C3AED', rose: '#E11D48', orange: '#EA580C', slate: '#475569', black: '#0F172A',
  };
  if (form.accent_color === 'custom' && form.accent_custom_color) return form.accent_custom_color;
  return colorMap[form.accent_color || 'blue'] || '#2563EB';
};

// ─── Adjust brightness สำหรับ gradient ──────────────────────
const adjustBrightness = (hex: string, percent: number) => {
  hex = hex.replace('#', '');
  let r = parseInt(hex.substring(0, 2), 16);
  let g = parseInt(hex.substring(2, 4), 16);
  let b = parseInt(hex.substring(4, 6), 16);
  r = Math.min(255, Math.max(0, r + (r * percent / 100)));
  g = Math.min(255, Math.max(0, g + (g * percent / 100)));
  b = Math.min(255, Math.max(0, b + (b * percent / 100)));
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return '#' + toHex(r) + toHex(g) + toHex(b);
};

export function StepWizardTheme({
  form,
  errors,
  renderField,
  renderSubmitButton,
}: StepWizardThemeProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const steps = useMemo(() => createSteps(form.fields), [form.fields]);
  // หมายเหตุ: ไม่มี consent step แล้ว (ย้ายไป ConsentScreen ก่อน form)
  const totalSteps = steps.length;
  const isLastStep = currentStep === steps.length - 1;
  const logoSizeClass = getLogoSizeClasses(form.logo_size);
  const bannerColor = getBannerColor(form);
  const bannerMode = form.banner_mode || "gradient";
  const isWhiteBanner = bannerColor.toLowerCase() === "#ffffff";

  // Generate banner style
  const getBannerStyle = () => {
    if (bannerMode === "solid") return { backgroundColor: bannerColor };
    const lighterColor = adjustBrightness(bannerColor, 20);
    return { background: `linear-gradient(135deg, ${bannerColor} 0%, ${lighterColor} 100%)` };
  };

  const accentColor = getAccentColor(form);
  const lighterAccent = adjustBrightness(accentColor, 20);

  // ─── ไปขั้นตอนถัดไป ────────────────────────────────────────
  const handleNext = (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (currentStep < totalSteps - 1) {
      setCurrentStep(prev => prev + 1);
    }
  };

  // ─── ย้อนกลับขั้นตอน ─────────────────────────────────────
  const handlePrev = (e?: React.MouseEvent) => {
    e?.preventDefault();
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  return (
    <div className="max-w-5xl mx-auto bg-white rounded-xl p-4 md:p-8 shadow-sm">
      {/* Header - with custom banner color */}
      <div
        className="mb-6 md:mb-8 text-center p-5 md:p-8 rounded-xl"
        style={getBannerStyle()}
      >
        {form.logo_url && (
          <img
            src={form.logo_url}
            alt="Logo"
            className={`${logoSizeClass} object-contain mb-4 ${form.logo_position === 'center' ? 'mx-auto' :
              form.logo_position === 'right' ? 'ml-auto' : 'mr-auto'}`}
          />
        )}
        <h1 className={`text-xl md:text-2xl font-bold mb-2 ${isWhiteBanner ? 'text-slate-800' : 'text-white'}`}>
          {form.title || 'แบบสอบถาม'}
        </h1>
        {form.description && (
          <p className={`text-sm md:text-base ${isWhiteBanner ? 'text-slate-600' : 'text-white/80'}`}>
            {form.description}
          </p>
        )}
      </div>

      {/* Progress Bar */}
      <div className="mb-6 md:mb-8">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs md:text-sm font-medium text-slate-600">
            ขั้นตอน {currentStep + 1} จาก {totalSteps}
          </span>
          <span className="text-xs md:text-sm text-slate-400">
            {Math.round(((currentStep + 1) / totalSteps) * 100)}%
          </span>
        </div>
        <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${((currentStep + 1) / totalSteps) * 100}%`,
              background: `linear-gradient(to right, ${accentColor}, ${lighterAccent})`
            }}
          />
        </div>
      </div>

      {/* Step Content */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden min-h-[300px]">
        {/* Step Header */}
        <div className="bg-slate-50 px-4 md:px-6 py-3 md:py-4 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900 text-sm md:text-base">
            {steps[currentStep]?.title}
          </h2>
        </div>

        {/* Step Body */}
        <div className="p-4 sm:p-5 md:p-6">
          <div className="space-y-6">
            {steps[currentStep]?.fields.map((field, index) => {
              // Heading render
              if ('type' in field && field.type === 'heading_render') {
                return (
                  <div key={`heading-${index}`} className="space-y-1">
                    <h3 className="text-base font-semibold" style={{ color: accentColor }}>
                      {field.label}
                    </h3>
                    {field.helpText && (
                      <p className="text-sm text-slate-500">{field.helpText}</p>
                    )}
                  </div>
                );
              }

              // Info Box field
              const regularField = field as FormField;
              if (regularField.type === 'info_box') {
                return (
                  <div key={regularField.id} className="border border-slate-200 rounded-xl p-6 my-4 bg-white">
                    {regularField.label && (
                      <h4 className="text-lg font-semibold text-slate-800 mb-3">{regularField.label}</h4>
                    )}
                    {regularField.helpText && (
                      <div className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {regularField.helpText}
                      </div>
                    )}
                  </div>
                );
              }

              // Regular field
              return (
                <div key={regularField.id} className="space-y-2">
                  <label className="block font-medium text-slate-900">
                    {regularField.label}
                    {regularField.required && (
                      <span className="text-red-500 ml-1">*</span>
                    )}
                  </label>
                  {regularField.helpText && (
                    <p className="text-sm text-slate-500">{regularField.helpText}</p>
                  )}
                  {renderField(regularField)}
                  {errors[regularField.id] && (
                    <p className="text-sm text-red-500">{errors[regularField.id]}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Footer — ปุ่มย้อนกลับ/ถัดไป/ส่งคำตอบ */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentStep === 0}
            className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            ย้อนกลับ
          </button>

          {/* Next/Submit Button */}
          {!isLastStep ? (
            // ยังไม่ถึง step สุดท้าย — แสดงปุ่ม "ถัดไป" หรือ "เริ่มต้น"
            <button
              type="button"
              onClick={(e) => handleNext(e)}
              className="flex items-center gap-2 px-6 py-2 text-white rounded-lg hover:opacity-90 transition-colors"
              style={{ backgroundColor: accentColor }}
            >
              {steps[currentStep]?.isWelcome ? (
                <>เริ่มต้น<ChevronRight className="w-4 h-4" /></>
              ) : (
                <>ถัดไป<ChevronRight className="w-4 h-4" /></>
              )}
            </button>
          ) : (
            // step สุดท้าย — แสดงปุ่ม submit จาก FormRenderer
            renderSubmitButton()
          )}
        </div>
      </div>

      {/* Step Indicators */}
      <div className="flex items-center justify-center gap-2 mt-6">
        {Array.from({ length: totalSteps }).map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => setCurrentStep(index)}
            className="h-2.5 rounded-full transition-all"
            style={{
              width: index === currentStep ? '1.5rem' : '0.625rem',
              backgroundColor: index === currentStep ? accentColor : index < currentStep ? lighterAccent : '#cbd5e1'
            }}
          />
        ))}
      </div>
    </div>
  );
}
