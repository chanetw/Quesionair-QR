'use client';

import { useState, useEffect, useCallback } from 'react';
import { Form, FormField, FieldType } from '@/types';
import { cn, isValidEmail } from '@/lib/utils';
import { Star, Check, Shield, MapPin } from 'lucide-react';
import { DefaultTheme, CardGroupsTheme, StepWizardTheme, MinimalTheme } from './themes';

// ============================================================
// FormRenderer — Component หลักสำหรับ render แบบสอบถาม
// รับ: form (ข้อมูลฟอร์ม), onSubmit (callback เมื่อส่งคำตอบ), submitting, submitLabel
// โฟลว์: ถ้าฟอร์มตั้ง require_consent จะแสดง ConsentScreen ก่อน
//        หลังจากกด "ยืนยัน" จึงจะเข้าหน้าคำถาม
// ============================================================

interface FormRendererProps {
  form: Form;
  onSubmit: (responses: Record<string, unknown>) => void;
  submitting?: boolean;
  submitLabel?: string;
}

export function FormRenderer({
  form,
  onSubmit,
  submitting = false,
  submitLabel = 'ส่งคำตอบ'
}: FormRendererProps) {
  const [responses, setResponses] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  // ─── Consent State ───────────────────────────────────────
  // consentAccepted: ผู้ใช้ผ่านหน้า consent แล้ว → แสดงคำถามได้
  // ถ้าฟอร์มไม่ต้องการ consent ให้ข้ามหน้า consent ทันที (consentAccepted = true)
  const [consentAccepted, setConsentAccepted] = useState(!form.require_consent);

  // consentChecked: checkbox ที่ผู้ใช้ tick ใน ConsentScreen
  const [consentChecked, setConsentChecked] = useState(false);

  // ข้อมูล consent ที่จะบันทึกเมื่อ submit
  const [consentLocation, setConsentLocation] = useState<{ latitude: number; longitude: number; accuracy?: number } | null>(null);
  const [consentIp, setConsentIp] = useState<string | null>(null);
  const [locationStatus, setLocationStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [consentTimestamp, setConsentTimestamp] = useState<string | null>(null);

  // ─── ดึง IP Address ─────────────────────────────────────
  useEffect(() => {
    fetch('https://api.ipify.org?format=json')
      .then(res => res.json())
      .then(data => setConsentIp(data.ip))
      .catch(() => setConsentIp(null));
  }, []);

  // ─── ขอ Geolocation เมื่อผู้ใช้ tick consent ใน ConsentScreen ─
  // ทำงานเมื่อ: ฟอร์มต้องการ location + ผู้ใช้ tick checkbox + ยังไม่ได้ขอ
  useEffect(() => {
    if (form.require_consent && form.consent_require_location && consentChecked && locationStatus === 'idle') {
      setLocationStatus('requesting');
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setConsentLocation({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            });
            setLocationStatus('granted');
          },
          () => {
            setLocationStatus('denied');
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
      } else {
        setLocationStatus('denied');
      }
    }
  }, [form.require_consent, form.consent_require_location, consentChecked, locationStatus]);

  // ─── Validate field เดี่ยว ──────────────────────────────
  // รับ: field (FormField), value (ค่าที่ผู้ใช้กรอก)
  // คืน: string error message (ว่างถ้าไม่มี error)
  const validateField = (field: FormField, value: unknown): string => {
    if (field.required && (!value || value === '')) {
      return 'จำเป็นต้องกรอกข้อมูลนี้';
    }

    if (!value) return '';

    switch (field.type) {
      case 'email':
        if (!isValidEmail(String(value))) {
          return 'รูปแบบอีเมลไม่ถูกต้อง';
        }
        break;
      case 'tel':
        break;
      case 'number':
        if (isNaN(Number(value))) {
          return 'ต้องเป็นตัวเลขเท่านั้น';
        }
        break;
    }

    return '';
  };

  // ─── Validate ทุก field ──────────────────────────────────
  // คืน: true ถ้าผ่าน, false ถ้ามี error
  const validateAll = (): boolean => {
    const newErrors: Record<string, string> = {};

    form.fields.forEach(field => {
      const error = validateField(field, responses[field.id]);
      if (error) {
        newErrors[field.id] = error;
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ─── Handler เมื่อ Submit ────────────────────────────────
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateAll()) {
      return;
    }

    // Build submission data พร้อม consent ที่บันทึกตั้งแต่หน้า ConsentScreen
    const submissionData: Record<string, unknown> = {
      ...responses,
      _consent: form.require_consent ? {
        given: true,
        at: consentTimestamp || new Date().toISOString(),
        ip: consentIp,
        location: consentLocation,
      } : null,
    };

    onSubmit(submissionData);
    setSubmitted(true);
  };

  // ─── Handler เมื่อผู้ใช้ยืนยัน Consent ─────────────────
  // บันทึกเวลา consent และเปลี่ยนสถานะให้แสดงหน้าคำถาม
  const handleConsentAccept = () => {
    setConsentTimestamp(new Date().toISOString());
    setConsentAccepted(true);
  };

  // ─── Update response ────────────────────────────────────
  // รับ: fieldId (string), value (ค่าใหม่)
  const updateResponse = (fieldId: string, value: unknown) => {
    setResponses(prev => ({ ...prev, [fieldId]: value }));
    if (errors[fieldId]) {
      setErrors(prev => ({ ...prev, [fieldId]: '' }));
    }
  };

  // ─── Render field เดี่ยว ─────────────────────────────────
  const renderField = useCallback((field: FormField) => {
    return (
      <FieldControl
        field={field}
        value={responses[field.id]}
        onChange={(value) => updateResponse(field.id, value)}
      />
    );
  }, [responses]);

  // ─── Get accent color ────────────────────────────────────
  const getAccentColor = useCallback(() => {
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
  }, [form.accent_color, form.accent_custom_color]);

  // ─── Render submit button ──────────────────────────────
  const renderSubmitButton = useCallback(() => {
    const accentColor = getAccentColor();
    return (
      <button
        type="submit"
        disabled={submitting}
        className={cn(
          "w-full py-3 px-6 rounded-lg font-medium text-white transition-all",
          submitting
            ? "bg-slate-400 cursor-not-allowed"
            : "hover:opacity-90 active:scale-[0.98]"
        )}
        style={{
          backgroundColor: submitting ? undefined : accentColor
        }}
      >
        {submitting ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            กำลังส่ง...
          </span>
        ) : (
          submitLabel
        )}
      </button>
    );
  }, [submitting, submitLabel, getAccentColor]);

  // ─── หน้าสำเร็จ ──────────────────────────────────────────
  if (submitted) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Check className="w-8 h-8 text-green-600" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 mb-2">
          ขอบคุณสำหรับคำตอบ!
        </h3>
        <p className="text-slate-600">
          คำตอบของคุณถูกบันทึกเรียบร้อยแล้ว
        </p>
      </div>
    );
  }

  // ─── แสดง ConsentScreen ก่อนคำถาม (ถ้ายังไม่ยืนยัน) ─────
  if (form.require_consent && !consentAccepted) {
    return (
      <ConsentScreen
        form={form}
        consentChecked={consentChecked}
        locationStatus={locationStatus}
        accentColor={getAccentColor()}
        onConsentChange={setConsentChecked}
        onAccept={handleConsentAccept}
      />
    );
  }

  // ─── Theme props ────────────────────────────────────────
  // ส่งให้ theme components ทุกตัว (ไม่มี consent props แล้ว เพราะย้ายไป ConsentScreen)
  const themeProps = {
    form,
    responses,
    errors,
    submitting,
    onResponseChange: updateResponse,
    renderField,
    renderSubmitButton,
  };

  // ─── เลือก Theme และ render ──────────────────────────────
  const theme = form.theme || 'default';

  return (
    <form id="form-renderer" onSubmit={handleSubmit}>
      {theme === 'card-groups' && <CardGroupsTheme {...themeProps} />}
      {theme === 'step-wizard' && <StepWizardTheme {...themeProps} />}
      {theme === 'minimal' && <MinimalTheme {...themeProps} />}
      {(!theme || theme === 'default') && <DefaultTheme {...themeProps} />}
    </form>
  );
}

// ============================================================
// ConsentScreen — หน้าแสดง Consent ก่อนคำถาม
// รับ: form, consentChecked, locationStatus, accentColor,
//      onConsentChange (callback เมื่อ tick checkbox),
//      onAccept (callback เมื่อกดปุ่ม "ยืนยันและเริ่มทำ")
// ============================================================

interface ConsentScreenProps {
  form: Form;
  consentChecked: boolean;
  locationStatus: 'idle' | 'requesting' | 'granted' | 'denied';
  accentColor: string;
  onConsentChange: (checked: boolean) => void;
  onAccept: () => void;
}

function ConsentScreen({
  form,
  consentChecked,
  locationStatus,
  accentColor,
  onConsentChange,
  onAccept,
}: ConsentScreenProps) {
  // คำนวณ banner color สำหรับ header
  const colorMap: Record<string, string> = {
    blue: '#2563EB',
    black: '#0F172A',
    white: '#FFFFFF',
  };
  const bannerColor = form.banner_color === 'custom' && form.banner_custom_color
    ? form.banner_custom_color
    : (colorMap[form.banner_color || 'blue'] || '#2563EB');
  const isWhiteBanner = bannerColor.toLowerCase() === '#ffffff';

  // ปรับ brightness สำหรับ gradient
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

  const bannerStyle = form.banner_mode === 'solid'
    ? { backgroundColor: bannerColor }
    : { background: `linear-gradient(135deg, ${bannerColor} 0%, ${adjustBrightness(bannerColor, 20)} 100%)` };

  // Logo size
  const logoSizeMap: Record<string, string> = { small: 'h-12', medium: 'h-20', large: 'h-28' };
  const logoSizeClass = logoSizeMap[form.logo_size || 'medium'] || 'h-20';

  return (
    <div className="bg-white rounded-xl overflow-hidden shadow-lg">
      {/* Header — เหมือน DefaultTheme */}
      <div
        className={`p-5 md:p-8 text-center ${isWhiteBanner ? 'text-slate-800 border-b border-slate-200' : 'text-white'}`}
        style={bannerStyle}
      >
        {form.logo_url ? (
          <>
            <img
              src={form.logo_url}
              alt={form.title || 'Logo'}
              className={`${logoSizeClass} object-contain mb-4 ${form.logo_position === 'center' ? 'mx-auto' :
                form.logo_position === 'right' ? 'ml-auto' : 'mr-auto'}`}
            />
            <h1 className="text-lg md:text-xl lg:text-2xl font-bold">{form.title}</h1>
          </>
        ) : (
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold">
            {form.title || 'แบบสอบถาม'}
          </h1>
        )}
        {form.description && (
          <p className={`max-w-2xl mx-auto mt-3 text-sm md:text-base ${isWhiteBanner ? 'text-slate-600' : 'text-white/80'}`}>
            {form.description}
          </p>
        )}
      </div>

      {/* Consent Content */}
      <div className="p-5 md:p-8 space-y-6">
        {/* Consent Card */}
        <div className="bg-green-50 rounded-xl p-5 border-2 border-green-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
              <Shield className="w-5 h-5 text-green-600" />
            </div>
            <h2 className="text-lg font-semibold text-green-900">
              {form.consent_heading || 'การยินยอม'}
            </h2>
          </div>

          {/* เนื้อหา Consent */}
          {form.consent_text && (
            <div className="bg-white rounded-lg p-4 mb-5 border border-green-200">
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {form.consent_text}
              </p>
            </div>
          )}

          {/* Checkbox ยินยอม */}
          <label className="flex items-start gap-3 cursor-pointer bg-white p-4 rounded-lg border-2 border-green-200 hover:border-green-400 transition-colors">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => onConsentChange(e.target.checked)}
              className="w-5 h-5 mt-0.5 rounded border-2 border-green-300 flex-shrink-0"
              style={{ accentColor: accentColor }}
            />
            <span className="text-sm text-green-800 font-medium">
              ข้าพเจ้าได้อ่านและยินยอมตามข้อความข้างต้น
            </span>
          </label>

          {/* Location Status — แสดงเมื่อ tick และต้องการ location */}
          {form.consent_require_location && consentChecked && (
            <div className="mt-3 flex items-center gap-2 text-sm text-green-700 ml-2">
              <MapPin className="w-4 h-4 flex-shrink-0" />
              {locationStatus === 'requesting' && <span>กำลังขอตำแหน่งที่ตั้ง...</span>}
              {locationStatus === 'granted' && <span className="text-green-600">✓ ได้รับตำแหน่งแล้ว</span>}
              {locationStatus === 'denied' && <span className="text-amber-600">⚠ ไม่สามารถเข้าถึงตำแหน่งได้</span>}
            </div>
          )}
        </div>

        {/* ปุ่มยืนยัน — disabled ถ้ายังไม่ tick */}
        <button
          type="button"
          disabled={!consentChecked}
          onClick={onAccept}
          className={cn(
            "w-full py-3.5 px-6 rounded-xl font-medium text-white transition-all",
            consentChecked
              ? "hover:opacity-90 active:scale-[0.98]"
              : "bg-slate-300 cursor-not-allowed"
          )}
          style={consentChecked ? { backgroundColor: accentColor } : {}}
        >
          ยืนยันและเริ่มทำแบบสอบถาม →
        </button>

        <p className="text-center text-xs text-slate-400">
          ข้อมูลของคุณจะถูกเก็บรักษาอย่างปลอดภัย
        </p>
      </div>
    </div>
  );
}

// ============================================================
// FieldControl — Render input สำหรับแต่ละ field type
// รับ: field (FormField), value (ค่าปัจจุบัน), onChange (callback)
// ============================================================

interface FieldControlProps {
  field: FormField;
  value: unknown;
  onChange: (value: unknown) => void;
}

function FieldControl({ field, value, onChange }: FieldControlProps) {
  const baseClassName = cn(
    "w-full px-4 py-3 border rounded-lg transition-all",
    "focus:ring-2 focus:ring-blue-500 focus:border-blue-500",
    "placeholder:text-slate-400",
    "select-none"
  );

  switch (field.type) {
    case 'text':
    case 'email':
    case 'tel':
      return (
        <input
          type={field.type}
          value={String(value || '')}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          className={baseClassName}
          style={{ userSelect: 'text' }}
        />
      );

    case 'textarea':
      return (
        <textarea
          value={String(value || '')}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          rows={4}
          className={cn(baseClassName, "resize-none")}
          style={{ userSelect: 'text' }}
        />
      );

    case 'number':
      return (
        <input
          type="number"
          value={String(value || '')}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}
          placeholder={field.placeholder}
          className={baseClassName}
          style={{ userSelect: 'text' }}
        />
      );

    case 'choice':
      const isOther = typeof value === 'string' && value.startsWith('other:');
      const choiceOtherValue = isOther ? value.replace('other:', '') : '';
      return (
        <div className="space-y-2">
          {field.options?.map((option, idx) => (
            <label
              key={idx}
              className={cn(
                "flex items-center gap-3 p-3.5 sm:p-3 border rounded-lg cursor-pointer transition-all select-none",
                value === option
                  ? "border-blue-500 bg-blue-50"
                  : "border-slate-300 hover:border-slate-300"
              )}
            >
              <input
                type="radio"
                name={field.id}
                value={option}
                checked={value === option}
                onChange={(e) => onChange(e.target.value)}
                className="w-4 h-4 text-blue-600"
              />
              <span className="select-none">{option}</span>
            </label>
          ))}
          {field.allow_other && (
            <label
              className={cn(
                "flex flex-col gap-2 p-3.5 sm:p-3 border rounded-lg cursor-pointer transition-all select-none",
                isOther ? "border-blue-500 bg-blue-50" : "border-slate-300 hover:border-slate-300"
              )}
            >
              <div className="flex items-center gap-3">
                <input
                  type="radio"
                  name={field.id}
                  checked={isOther}
                  onChange={() => onChange('other:')}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="text-slate-700">อื่นๆ (โปรดระบุ)</span>
              </div>
              {isOther && (
                <input
                  type="text"
                  value={choiceOtherValue}
                  onChange={(e) => onChange(`other:${e.target.value}`)}
                  placeholder="ระบุคำตอบของคุณ"
                  className="ml-7 px-3 py-2 border-2 border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
              )}
            </label>
          )}
        </div>
      );

    case 'multiple_choice':
      const selectedValues = (value as string[]) || [];
      const otherIndex = selectedValues.findIndex(v => v.startsWith('other:'));
      const hasOther = otherIndex >= 0;
      const multiOtherValue = hasOther ? selectedValues[otherIndex].replace('other:', '') : '';

      const toggleOther = (checked: boolean) => {
        if (checked) {
          onChange([...selectedValues, 'other:']);
        } else {
          onChange(selectedValues.filter(v => !v.startsWith('other:')));
        }
      };

      const updateOtherValue = (text: string) => {
        const newValues = selectedValues.filter(v => !v.startsWith('other:'));
        if (text) {
          newValues.push(`other:${text}`);
        } else {
          newValues.push('other:');
        }
        onChange(newValues);
      };

      return (
        <div className="space-y-2">
          {field.options?.map((option, idx) => (
            <label
              key={idx}
              className={cn(
                "flex items-center gap-3 p-3.5 sm:p-3 border rounded-lg cursor-pointer transition-all select-none",
                selectedValues.includes(option)
                  ? "border-blue-500 bg-blue-50"
                  : "border-slate-300 hover:border-slate-300"
              )}
            >
              <input
                type="checkbox"
                value={option}
                checked={selectedValues.includes(option)}
                onChange={(e) => {
                  if (e.target.checked) {
                    onChange([...selectedValues, option]);
                  } else {
                    onChange(selectedValues.filter(v => v !== option));
                  }
                }}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <span className="select-none">{option}</span>
            </label>
          ))}
          {field.allow_other && (
            <label
              className={cn(
                "flex flex-col gap-2 p-3.5 sm:p-3 border rounded-lg cursor-pointer transition-all select-none",
                hasOther ? "border-blue-500 bg-blue-50" : "border-slate-300 hover:border-slate-300"
              )}
            >
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={hasOther}
                  onChange={(e) => toggleOther(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <span className="text-slate-700">อื่นๆ (โปรดระบุ)</span>
              </div>
              {hasOther && (
                <input
                  type="text"
                  value={multiOtherValue}
                  onChange={(e) => updateOtherValue(e.target.value)}
                  placeholder="ระบุคำตอบของคุณ"
                  className="ml-7 px-3 py-2 border-2 border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
              )}
            </label>
          )}
        </div>
      );

    case 'rating':
      return (
        <RatingInput
          value={Number(value) || 0}
          max={field.max || 5}
          onChange={onChange}
        />
      );

    case 'scale':
      return (
        <ScaleInput
          value={Number(value) || field.min || 1}
          min={field.min || 1}
          max={field.max || 10}
          onChange={onChange}
        />
      );

    case 'date':
      return (
        <input
          type="date"
          value={String(value || '')}
          onChange={(e) => onChange(e.target.value)}
          className={baseClassName}
          style={{ userSelect: 'text' }}
        />
      );

    case 'time':
      return (
        <input
          type="time"
          value={String(value || '')}
          onChange={(e) => onChange(e.target.value)}
          className={baseClassName}
          style={{ userSelect: 'text' }}
        />
      );

    case 'dropdown':
      const dropdownOptions = field.options || [];
      const dropdownValue = String(value || '');
      const isDropdownOther = dropdownValue.startsWith('other:');
      const dropdownOtherValue = isDropdownOther ? dropdownValue.replace('other:', '') : '';

      return (
        <div className="space-y-2">
          <select
            value={isDropdownOther ? '_other_' : dropdownValue}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '_other_') {
                onChange('other:');
              } else {
                onChange(val);
              }
            }}
            className={cn(baseClassName, "bg-white")}
          >
            <option value="" disabled>-- เลือก --</option>
            {dropdownOptions.map((option, idx) => (
              <option key={idx} value={option}>{option}</option>
            ))}
            {field.allow_other && (
              <option value="_other_">อื่นๆ (โปรดระบุ)</option>
            )}
          </select>

          {isDropdownOther && (
            <input
              type="text"
              value={dropdownOtherValue}
              onChange={(e) => onChange(`other:${e.target.value}`)}
              placeholder="ระบุคำตอบของคุณ"
              className={cn(baseClassName, "mt-2")}
              autoFocus
            />
          )}
        </div>
      );

    case 'heading':
      return (
        <div className="py-6">
          <h2 className="text-4xl font-bold text-slate-900">{field.label}</h2>
          {field.helpText && <p className="text-xl text-slate-600 mt-3">{field.helpText}</p>}
        </div>
      );

    case 'section':
      return (
        <div className="border-2 border-slate-300 rounded-xl bg-white p-6 my-4 shadow-sm">
          {field.label && <h4 className="text-lg font-semibold text-slate-900 mb-2">{field.label}</h4>}
          {field.helpText && <p className="text-slate-600 whitespace-pre-wrap">{field.helpText}</p>}
        </div>
      );

    case 'info_box':
      return (
        <div className="border-2 border-slate-300 rounded-xl bg-white p-6 my-4 shadow-sm">
          {field.label && (
            <h4 className="text-lg font-semibold text-slate-900 mb-3">{field.label}</h4>
          )}
          {field.helpText && (
            <div className="text-slate-600 whitespace-pre-wrap leading-relaxed">
              {field.helpText}
            </div>
          )}
        </div>
      );

    default:
      return null;
  }
}

// ============================================================
// RatingInput — Input สำหรับ field type 'rating' (ดาว)
// รับ: value (จำนวนดาวที่เลือก), max (ดาวสูงสุด), onChange
// ============================================================

function RatingInput({
  value,
  max,
  onChange
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [hoverValue, setHoverValue] = useState(0);

  return (
    <div className="flex flex-wrap gap-1 md:gap-2 select-none">
      {Array.from({ length: max }, (_, i) => i + 1).map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          onMouseEnter={() => setHoverValue(star)}
          onMouseLeave={() => setHoverValue(0)}
          className="p-1 transition-transform hover:scale-110"
        >
          <Star
            className={cn(
              "w-7 h-7 sm:w-8 sm:h-8 transition-colors",
              (hoverValue ? star <= hoverValue : star <= value)
                ? "fill-yellow-400 text-yellow-400"
                : "text-slate-300"
            )}
          />
        </button>
      ))}
    </div>
  );
}

// ============================================================
// ScaleInput — Input สำหรับ field type 'scale' (ตัวเลข min–max)
// รับ: value (ค่าที่เลือก), min, max, onChange
// ============================================================

function ScaleInput({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-3 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center justify-between sm:hidden px-1">
          <span className="text-sm text-slate-500">ไม่เห็นด้วยอย่างยิ่ง ({min})</span>
          <span className="text-sm text-slate-500">เห็นด้วยอย่างยิ่ง ({max})</span>
        </div>
        <span className="hidden sm:block text-sm text-slate-500 min-w-[2rem] text-center">{min}</span>
        <div className="flex-1 flex flex-wrap justify-center sm:justify-between gap-1 sm:gap-2">
          {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onChange(num)}
              className={cn(
                "w-8 h-8 sm:w-10 sm:h-10 rounded-lg text-sm sm:text-base font-medium transition-all",
                value === num
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 shadow-sm"
              )}
            >
              {num}
            </button>
          ))}
        </div>
        <span className="hidden sm:block text-sm text-slate-500 min-w-[2rem] text-center">{max}</span>
      </div>
      <div className="hidden sm:flex justify-between text-sm text-slate-400 select-none">
        <span>ไม่เห็นด้วยอย่างยิ่ง</span>
        <span>เห็นด้วยอย่างยิ่ง</span>
      </div>
    </div>
  );
}
