'use client';

import { Form, FormField } from '@/types';

// ============================================================
// DefaultTheme — Theme เริ่มต้นสำหรับ render ฟอร์ม
// รับ: form, responses, errors, submitting,
//      onResponseChange, renderField, renderSubmitButton
// หมายเหตุ: Consent ถูกย้ายไปแสดงที่ ConsentScreen ใน FormRenderer
//           theme นี้จะแสดงเฉพาะคำถามและปุ่ม submit
// ============================================================

interface DefaultThemeProps {
  form: Form;
  renderField: (field: FormField) => React.ReactNode;
  renderSubmitButton: () => React.ReactNode;
}

// ─── Get logo size classes ───────────────────────────────────
// รับ: size (string: 'small' | 'medium' | 'large')
// คืน: Tailwind class สำหรับขนาด logo
const getLogoSizeClasses = (size?: string) => {
  switch (size) {
    case 'small':
      return 'h-12 lg:h-16';
    case 'large':
      return 'h-28 lg:h-32';
    case 'medium':
    default:
      return 'h-20 lg:h-24';
  }
};

// ─── Get banner color ────────────────────────────────────────
// รับ: form (Form)
// คืน: hex color string
const getBannerColor = (form: Form) => {
  const colorMap: Record<string, string> = {
    blue: '#2563EB',
    black: '#0F172A',
    white: '#FFFFFF',
  };

  if (form.banner_color === 'custom' && form.banner_custom_color) {
    return form.banner_custom_color;
  }
  return colorMap[form.banner_color || 'blue'] || '#2563EB';
};

// ─── Get accent color ────────────────────────────────────────
// รับ: form (Form)
// คืน: hex color string
const getAccentColor = (form: Form) => {
  const colorMap: Record<string, string> = {
    blue: '#2563EB',
    sky: '#0EA5E9',
    teal: '#0D9488',
    emerald: '#059669',
    violet: '#7C3AED',
    rose: '#E11D48',
    orange: '#EA580C',
    slate: '#475569',
    black: '#0F172A',
  };

  if (form.accent_color === 'custom' && form.accent_custom_color) {
    return form.accent_custom_color;
  }
  return colorMap[form.accent_color || 'blue'] || '#2563EB';
};

// ─── Adjust brightness สำหรับ gradient ──────────────────────
// รับ: hex (string), percent (number: บวก=สว่างขึ้น ลบ=มืดลง)
// คืน: hex color string ที่ปรับแล้ว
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

export function DefaultTheme({
  form,
  renderField,
  renderSubmitButton,
}: DefaultThemeProps) {
  const logoSizeClass = getLogoSizeClasses(form.logo_size);
  const bannerColor = getBannerColor(form);
  const accentColor = getAccentColor(form);
  const bannerMode = form.banner_mode || 'gradient';
  const isWhiteBanner = bannerColor.toLowerCase() === '#ffffff';

  // Generate banner style
  const getBannerStyle = () => {
    if (bannerMode === 'solid') {
      return { backgroundColor: bannerColor };
    }
    // Gradient mode
    const lighterColor = adjustBrightness(bannerColor, 20);
    return {
      background: `linear-gradient(135deg, ${bannerColor} 0%, ${lighterColor} 100%)`,
    };
  };

  return (
    <div className="bg-white rounded-xl overflow-hidden shadow-lg">
      {/* Header - with custom color */}
      <div
        className={`p-5 md:p-8 lg:p-10 text-center ${isWhiteBanner ? 'text-slate-800 border-b border-slate-200' : 'text-white'}`}
        style={getBannerStyle()}
      >
        {form.logo_url ? (
          <>
            <img
              src={form.logo_url}
              alt={form.title || 'Logo'}
              className={`${logoSizeClass} object-contain mb-4 ${form.logo_position === 'center' ? 'mx-auto' :
                form.logo_position === 'right' ? 'ml-auto' :
                  'mr-auto'
                }`}
            />
            <h1 className="text-lg md:text-xl lg:text-2xl font-bold">
              {form.title}
            </h1>
          </>
        ) : (
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold">
            {form.title || 'แบบสอบถาม'}
          </h1>
        )}
        {form.description && (
          <p className={`max-w-2xl mx-auto mt-3 text-sm md:text-base lg:text-lg ${isWhiteBanner ? 'text-slate-600' : 'text-white/80'}`}>
            {form.description}
          </p>
        )}
      </div>

      {/* Form Content — แสดงคำถามทั้งหมด */}
      <div className="p-4 sm:p-5 md:p-6 lg:p-8 space-y-6">
        {/* นับเลขคำถาม (ยกเว้น section/heading/info_box) */}
        {(() => {
          let questionNumber = 0;
          return form.fields.map((field) => {
            // Section field - render as major section header
            if (field.type === 'section') {
              return (
                <div key={field.id} className="pt-4 pb-2">
                  <h2 className="text-xl font-bold text-slate-800">
                    {field.label}
                  </h2>
                  {(field.helpText || field.helpText) && (
                    <p className="text-sm text-slate-500 mt-1">{field.helpText || field.helpText}</p>
                  )}
                </div>
              );
            }

            // Heading field - render as sub-heading (smaller, no border)
            if (field.type === 'heading') {
              return (
                <div key={field.id} className="pt-4 pb-1">
                  <h3 className="text-lg font-semibold" style={{ color: accentColor }}>
                    {field.label}
                  </h3>
                  {(field.helpText || field.helpText) && (
                    <p className="text-sm text-slate-500 mt-1">{field.helpText || field.helpText}</p>
                  )}
                </div>
              );
            }

            // Info box - render without number but show content
            if (field.type === 'info_box') {
              return (
                <div key={field.id} className="ml-8">
                  {renderField(field)}
                </div>
              );
            }

            // Regular question field — มีเลขกำกับ
            questionNumber++;
            return (
              <div key={field.id} className="space-y-2">
                <div className="flex items-start gap-2">
                  <span
                    className="flex-shrink-0 w-6 h-6 rounded-full text-xs font-medium flex items-center justify-center text-white"
                    style={{ backgroundColor: accentColor }}
                  >
                    {questionNumber}
                  </span>
                  <label className="flex-1 font-medium text-slate-900">
                    {field.label}
                    {field.required && (
                      <span className="text-red-500 ml-1">*</span>
                    )}
                  </label>
                </div>
                {field.helpText && (
                  <p className="text-sm text-slate-500 ml-8">{field.helpText}</p>
                )}
                <div className="ml-8">
                  {renderField(field)}
                </div>
              </div>
            );
          });
        })()}

        {/* Submit Button */}
        <div className="pt-4">
          {renderSubmitButton()}
        </div>
      </div>
    </div>
  );
}
