'use client';

import { useMemo } from 'react';
import { Form, FormField } from '@/types';
import { Layers } from 'lucide-react';

// ============================================================
// CardGroupsTheme — Theme แบบ Card สำหรับกลุ่มคำถาม
// รับ: form, renderField, renderSubmitButton
// หมายเหตุ: Consent ถูกย้ายไปแสดงที่ ConsentScreen ใน FormRenderer
//           theme นี้แสดงเฉพาะคำถามที่จัดกลุ่มเป็น card
// ============================================================

interface CardGroupsThemeProps {
  form: Form;
  renderField: (field: FormField) => React.ReactNode;
  renderSubmitButton: () => React.ReactNode;
}

// ─── จัดกลุ่ม fields ตาม section marker ─────────────────────
// รับ: fields (FormField[])
// คืน: { introBoxes, groups } — introBoxes คือ info_box ก่อน section แรก
function groupFields(fields: FormField[]): {
  introBoxes: FormField[];
  groups: { title: string; fields: (FormField | { type: 'heading_render'; label: string; helpText?: string })[] }[]
} {
  const groups: { title: string; fields: (FormField | { type: 'heading_render'; label: string; helpText?: string })[] }[] = [];
  let currentGroup: (FormField | { type: 'heading_render'; label: string; helpText?: string })[] = [];
  let currentTitle = 'ข้อมูลทั่วไป';
  let foundFirstSection = false;
  const introBoxes: FormField[] = [];

  fields.forEach((field) => {
    // Info boxes ก่อน section แรก → intro boxes
    if (!foundFirstSection && field.type === 'info_box') {
      introBoxes.push(field);
      return;
    }

    // Section field = เริ่มกลุ่มใหม่ด้วย label ของ section
    if (field.type === 'section') {
      foundFirstSection = true;
      if (currentGroup.length > 0) {
        groups.push({ title: currentTitle, fields: currentGroup });
        currentGroup = [];
      }
      currentTitle = field.label || 'หัวข้อใหม่';
    }
    // Heading field = render เป็น text element ภายในกลุ่ม
    else if (field.type === 'heading') {
      foundFirstSection = true;
      currentGroup.push({
        type: 'heading_render',
        label: field.label || '',
        helpText: field.helpText
      });
    }
    else {
      currentGroup.push(field);
    }
  });

  // เพิ่มกลุ่มสุดท้าย
  if (currentGroup.length > 0) {
    groups.push({ title: currentTitle, fields: currentGroup });
  }

  return { introBoxes, groups };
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
  const colorMap: Record<string, string> = { blue: '#2563EB', black: '#0F172A', white: '#FFFFFF' };
  if (form.banner_color === 'custom' && form.banner_custom_color) return form.banner_custom_color;
  return colorMap[form.banner_color || 'blue'] || '#2563EB';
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

export function CardGroupsTheme({
  form,
  renderField,
  renderSubmitButton,
}: CardGroupsThemeProps) {
  const { introBoxes, groups } = useMemo(() => groupFields(form.fields), [form.fields]);
  const logoSizeClass = getLogoSizeClasses(form.logo_size);
  const bannerColor = getBannerColor(form);
  const accentColor = getAccentColor(form);
  const bannerMode = form.banner_mode || 'gradient';
  const isWhiteBanner = bannerColor.toLowerCase() === '#ffffff';

  // Generate banner style
  const getBannerStyle = () => {
    if (bannerMode === 'solid') return { backgroundColor: bannerColor };
    const lighterColor = adjustBrightness(bannerColor, 20);
    return { background: `linear-gradient(135deg, ${bannerColor} 0%, ${lighterColor} 100%)` };
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 bg-white rounded-xl p-6 shadow-sm">
      {/* Header Card */}
      <div
        className={`rounded-2xl p-5 md:p-8 shadow-xl text-center ${isWhiteBanner ? 'text-slate-800 border border-slate-200' : 'text-white'}`}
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
        <h1 className="text-xl md:text-2xl lg:text-3xl font-bold mb-2">
          {form.title || 'แบบสอบถาม'}
        </h1>
        {form.description && (
          <p className={`max-w-xl mx-auto text-sm md:text-base ${isWhiteBanner ? 'text-slate-600' : 'text-white/80'}`}>
            {form.description}
          </p>
        )}
      </div>

      {/* Intro Info Boxes (ก่อน section แรก) */}
      {introBoxes.length > 0 && (
        <div className="space-y-4">
          {introBoxes.map((field) => (
            <div key={field.id} className="bg-blue-50 rounded-xl p-4 border border-blue-100">
              {field.label && (
                <h4 className="font-medium text-blue-900 mb-2">{field.label}</h4>
              )}
              {field.helpText && (
                <div className="text-sm text-blue-700 whitespace-pre-wrap">
                  {field.helpText}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Field Groups — แต่ละ group แสดงเป็น card */}
      {groups.map((group, groupIndex) => (
        <div
          key={groupIndex}
          className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden hover:shadow-lg transition-shadow"
        >
          {/* Group Header */}
          <div className="bg-slate-50 px-4 md:px-6 py-3 border-b border-slate-200 flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-medium text-slate-600">
              {group.title}
            </span>
            <span className="ml-auto text-xs text-slate-400">
              {groupIndex + 1}/{groups.length}
            </span>
          </div>

          {/* Group Fields */}
          <div className="p-4 sm:p-5 md:p-6 space-y-5">
            {(() => {
              let questionNumber = 0;
              return group.fields.map((field, fieldIndex) => {
                // Heading render
                if ('type' in field && field.type === 'heading_render') {
                  return (
                    <div key={`heading-${fieldIndex}`} className="space-y-1">
                      <h3 className="text-base font-semibold" style={{ color: accentColor }}>
                        {field.label}
                      </h3>
                      {field.helpText && (
                        <p className="text-sm text-slate-500">{field.helpText}</p>
                      )}
                    </div>
                  );
                }

                // Regular field
                const regularField = field as FormField;
                questionNumber++;
                return (
                  <div key={regularField.id} className="space-y-2">
                    <label className="flex items-start gap-2 font-medium text-slate-900">
                      <span
                        className="flex-shrink-0 w-5 h-5 rounded text-xs font-medium flex items-center justify-center text-white"
                        style={{ backgroundColor: accentColor }}
                      >
                        {questionNumber}
                      </span>
                      <span className="flex-1">
                        {regularField.label}
                        {regularField.required && (
                          <span className="text-red-500 ml-1">*</span>
                        )}
                      </span>
                    </label>
                    {regularField.helpText && (
                      <p className="text-sm text-slate-500 ml-7">{regularField.helpText}</p>
                    )}
                    <div className="ml-7">
                      {renderField(regularField)}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      ))}

      {/* Submit */}
      <div className="pt-2">
        {renderSubmitButton()}
      </div>
    </div>
  );
}
