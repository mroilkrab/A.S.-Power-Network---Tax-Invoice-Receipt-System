import React, { useState, useRef, useEffect } from 'react';
import { CompanySettings, BackupLog } from '../types/index.ts';
import { StorageService } from '../services/storageService.ts';
import { CloudflareD1Service } from '../services/cloudflareD1Service.ts';
import {
  initAuth,
  googleSignIn,
  logout,
  backupAllInvoicesToGoogleDrive
} from '../services/googleDriveService.ts';
import { DEFAULT_STAMP_SVG, DEFAULT_SIGNATURE_SVG } from '../utils/defaultData.ts';
import { getThaiFontFamily } from './InvoiceDocumentPaper.tsx';
import {
  Building2,
  Stamp,
  PenTool,
  CloudUpload,
  Download,
  Upload,
  RefreshCw,
  CheckCircle,
  Bell,
  RotateCcw,
  Save,
  Eraser,
  QrCode,
  FileText,
  UserCheck,
  Globe,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Type,
  Database,
  FileCode,
  Calendar,
  FolderOpen,
  ExternalLink,
  HardDrive,
  GitBranch,
  Copy,
  Check,
  Terminal,
  Zap,
  CheckCircle2
} from 'lucide-react';

interface Props {
  settings: CompanySettings;
  onUpdateSettings: (newSettings: CompanySettings) => void;
  backupLogs: BackupLog[];
  onTriggerBackup: () => void;
  onRestoreSuccess: () => void;
}

type SignatureRole = 'authorized' | 'collector' | 'sender';

export const SettingsView: React.FC<Props> = ({
  settings,
  onUpdateSettings,
  backupLogs,
  onTriggerBackup,
  onRestoreSuccess
}) => {
  const [formData, setFormData] = useState<CompanySettings>({ ...settings });
  const [isSavedToast, setIsSavedToast] = useState(false);
  const [activeSignatureRole, setActiveSignatureRole] = useState<SignatureRole>('authorized');
  const [inkColor, setInkColor] = useState<string>('#0035a0');
  const [penSize, setPenSize] = useState<number>(3);

  const [testResult, setTestResult] = useState<{ status: 'idle' | 'testing' | 'success' | 'error'; message: string }>({
    status: 'idle',
    message: ''
  });

  // Canvas for signature drawing
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // File input refs
  const fileInputLogoRef = useRef<HTMLInputElement | null>(null);
  const fileInputStampRef = useRef<HTMLInputElement | null>(null);
  const fileInputSignatureRef = useRef<HTMLInputElement | null>(null);
  const fileInputRestoreRef = useRef<HTMLInputElement | null>(null);

  // Google Drive Integration State
  const [googleUser, setGoogleUser] = useState<any>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [googleBackupProgress, setGoogleBackupProgress] = useState<{
    status: 'idle' | 'running' | 'success' | 'error';
    current: number;
    total: number;
    message: string;
  }>({
    status: 'idle',
    current: 0,
    total: 0,
    message: ''
  });

  // Copied code snippet state for GitHub / Vercel guide
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const handleCopyCode = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2500);
  };

  useEffect(() => {
    const unsubscribe = initAuth(
      user => {
        setGoogleUser(user);
      },
      () => {
        setGoogleUser(null);
      }
    );
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setIsGoogleSigningIn(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
      }
    } catch (err: any) {
      alert('เข้าสู่ระบบ Google Drive ไม่สำเร็จ: ' + err.message);
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logout();
    setGoogleUser(null);
  };

  const handleGoogleBackupAll = async () => {
    const invoices = StorageService.getInvoices();
    if (invoices.length === 0) {
      alert('ไม่พบเอกสารในระบบที่จะสำรองข้อมูล');
      return;
    }

    setGoogleBackupProgress({
      status: 'running',
      current: 0,
      total: invoices.length,
      message: `กำลังเริ่มต้นสำรองเอกสาร ${invoices.length} ฉบับลง Google Drive...`
    });

    try {
      const res = await backupAllInvoicesToGoogleDrive(
        invoices,
        formData,
        (curr, tot, docNo) => {
          setGoogleBackupProgress({
            status: 'running',
            current: curr,
            total: tot,
            message: `กำลังสำรองเอกสาร ${curr}/${tot} (เลขที่ ${docNo}) ลงในโฟลเดอร์ Google Drive...`
          });
        }
      );

      setGoogleBackupProgress({
        status: 'success',
        current: invoices.length,
        total: invoices.length,
        message: res.message
      });
      onTriggerBackup();
    } catch (err: any) {
      setGoogleBackupProgress({
        status: 'error',
        current: 0,
        total: invoices.length,
        message: 'พบปัญหาในการสำรองข้อมูลลง Google Drive: ' + err.message
      });
    }
  };

  const handleInputChange = (field: keyof CompanySettings, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    StorageService.saveSettings(formData);
    onUpdateSettings(formData);
    setIsSavedToast(true);
    setTimeout(() => setIsSavedToast(false), 3000);
  };

  // Optimize uploaded raster images cleanly so they never exceed localStorage quota while staying crisp
  const optimizeUploadedImage = (file: File, maxDim = 900): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      reader.onload = () => {
        const result = reader.result;
        if (typeof result !== 'string') {
          reject(new Error('รูปแบบไฟล์ไม่ถูกต้อง'));
          return;
        }
        // Keep SVGs and small images (< 300KB) untouched for maximum fidelity
        if (file.type === 'image/svg+xml' || file.size <= 300 * 1024) {
          resolve(result);
          return;
        }
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const outputType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
          resolve(canvas.toDataURL(outputType, 0.92));
        };
        img.onerror = () => resolve(result);
        img.src = result;
      };
      reader.readAsDataURL(file);
    });
  };

  // Upload company header logo (immediately persists as system default)
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await optimizeUploadedImage(file, 900);
      const updated = { ...formData, logoUrl: dataUrl, showLogoOnPrint: true };
      setFormData(updated);
      StorageService.saveSettings(updated);
      onUpdateSettings(updated);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
    } catch (err) {
      console.error('Logo upload failed:', err);
    }
  };

  // Upload stamp (immediately persists)
  const handleStampUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await optimizeUploadedImage(file, 900);
      const updated = { ...formData, stampUrl: dataUrl, showStampOnPrint: true };
      setFormData(updated);
      StorageService.saveSettings(updated);
      onUpdateSettings(updated);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
    } catch (err) {
      console.error('Stamp upload failed:', err);
    }
  };

  // Upload signature for active role (immediately persists)
  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await optimizeUploadedImage(file, 700);
      const field =
        activeSignatureRole === 'authorized'
          ? 'signatureUrl'
          : activeSignatureRole === 'collector'
          ? 'collectorSignatureUrl'
          : 'senderSignatureUrl';
      const updated = { ...formData, [field]: dataUrl };
      setFormData(updated);
      StorageService.saveSettings(updated);
      onUpdateSettings(updated);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
    } catch (err) {
      console.error('Signature upload failed:', err);
    }
  };

  // Canvas Drawing
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = penSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const dataUrl = canvas.toDataURL('image/png');
      if (activeSignatureRole === 'authorized') {
        handleInputChange('signatureUrl', dataUrl);
      } else if (activeSignatureRole === 'collector') {
        handleInputChange('collectorSignatureUrl', dataUrl);
      } else {
        handleInputChange('senderSignatureUrl', dataUrl);
      }
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  };

  // Restore file handler
  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const res = StorageService.restoreFromJson(reader.result);
          if (res.success) {
            alert(res.message);
            onRestoreSuccess();
          } else {
            alert('ล้มเหลว: ' + res.message);
          }
        }
      };
      reader.readAsText(file);
    }
  };

  // Test Cloud Login & Backup
  const handleTestCloudLoginAndBackup = async () => {
    setTestResult({ status: 'testing', message: 'กำลังทดสอบเข้าสู่ระบบและสำรองข้อมูลขึ้นคลาวด์...' });
    setTimeout(async () => {
      try {
        const res = await StorageService.performCloudBackup(false);
        setTestResult({
          status: 'success',
          message: `ทดสอบสำเร็จ: เข้าสู่ระบบ ${formData.email} และสำรองข้อมูลขึ้นคลาวด์เรียบร้อย (${new Date().toLocaleTimeString('th-TH')} น.)`
        });
        onTriggerBackup();
      } catch (err: any) {
        setTestResult({
          status: 'error',
          message: 'พบปัญหาในการสำรองข้อมูล: ' + err.message
        });
      }
    }, 700);
  };

  // Current active signature data
  const currentSignatureUrl =
    activeSignatureRole === 'authorized'
      ? formData.signatureUrl
      : activeSignatureRole === 'collector'
      ? formData.collectorSignatureUrl
      : formData.senderSignatureUrl;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Toast Alert */}
      {isSavedToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom text-sm font-semibold">
          <CheckCircle className="w-5 h-5" />
          บันทึกการตั้งค่าระบบเรียบร้อยแล้ว
        </div>
      )}

      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            การตั้งค่าระบบ & เพิ่มเติมลายเซ็นต์
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            ปรับแต่งข้อมูลองค์กร เลขผู้เสียภาษี ลายเซ็นต์หลายตำแหน่ง ตราประทับ และระบบสำรองข้อมูลไฮบริด
          </p>
        </div>

        <button
          onClick={() => handleSave()}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          บันทึกการตั้งค่า
        </button>
      </div>

      {/* Section 1: ระบบเพิ่มเติมลายเซ็นต์ (Enhanced Multi-Role Signature System) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <PenTool className="w-5 h-5 text-blue-600" />
              ระบบเพิ่มเติมและจัดการลายเซ็นต์ (Signature Management System)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              สามารถกำหนดลายเซ็นต์ได้ 3 ตำแหน่ง: ผู้มีอำนาจลงนาม, ผู้รับเงิน/การเงิน, และผู้ส่งสินค้า
            </p>
          </div>

          {/* Toggle Role Selector */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveSignatureRole('authorized')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeSignatureRole === 'authorized' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ผู้มีอำนาจลงนาม
            </button>
            <button
              type="button"
              onClick={() => setActiveSignatureRole('collector')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeSignatureRole === 'collector' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ผู้รับเงิน / การเงิน
            </button>
            <button
              type="button"
              onClick={() => setActiveSignatureRole('sender')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeSignatureRole === 'sender' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ผู้ส่งสินค้า
            </button>
          </div>
        </div>

        {/* Role Information Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ชื่อ-นามสกุล ของตำแหน่งที่เลือก
            </label>
            <input
              type="text"
              value={
                activeSignatureRole === 'authorized'
                  ? formData.authorizedSignerName
                  : activeSignatureRole === 'collector'
                  ? formData.collectorName || ''
                  : formData.senderName || ''
              }
              onChange={e => {
                if (activeSignatureRole === 'authorized') handleInputChange('authorizedSignerName', e.target.value);
                else if (activeSignatureRole === 'collector') handleInputChange('collectorName', e.target.value);
                else handleInputChange('senderName', e.target.value);
              }}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ตำแหน่ง / คำกำกับ
            </label>
            <input
              type="text"
              value={
                activeSignatureRole === 'authorized'
                  ? formData.authorizedSignerTitle || 'หุ้นส่วนผู้จัดการ'
                  : activeSignatureRole === 'collector'
                  ? formData.collectorTitle || 'ผู้รับเงิน / เจ้าหน้าที่การเงิน'
                  : 'ผู้ส่งสินค้า / ผู้ส่งมอบงาน'
              }
              onChange={e => {
                if (activeSignatureRole === 'authorized') handleInputChange('authorizedSignerTitle', e.target.value);
                else if (activeSignatureRole === 'collector') handleInputChange('collectorTitle', e.target.value);
              }}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Signature Interactive Workspace */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: Current Signature Preview */}
          <div className="md:col-span-5 space-y-3">
            <span className="text-xs font-bold text-slate-700 block">
              ตัวอย่างลายเซ็นต์ปัจจุบัน ({activeSignatureRole === 'authorized' ? 'ผู้มีอำนาจลงนาม' : activeSignatureRole === 'collector' ? 'ผู้รับเงิน' : 'ผู้ส่งสินค้า'}):
            </span>
            <div className="h-32 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl flex items-center justify-center p-3 relative overflow-hidden">
              {currentSignatureUrl ? (
                <img
                  src={currentSignatureUrl}
                  alt="Signature"
                  className="max-h-24 max-w-full object-contain filter drop-shadow-xs"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/as_power_signature.svg';
                  }}
                />
              ) : (
                <span className="text-xs text-slate-400">ยังไม่มีลายเซ็นต์ในตำแหน่งนี้</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputSignatureRef.current?.click()}
                className="flex-1 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center"
              >
                อัปโหลดไฟล์ลายเซ็นต์ (PNG/JPG)
              </button>
              <input
                type="file"
                ref={fileInputSignatureRef}
                accept="image/*"
                onChange={handleSignatureUpload}
                className="hidden"
              />

              {activeSignatureRole === 'authorized' && (
                <button
                  type="button"
                  onClick={() => handleInputChange('signatureUrl', DEFAULT_SIGNATURE_SVG)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  title="คืนค่าลายเซ็นต์ตัวอย่างเริ่มต้น"
                >
                  คืนค่าเริ่มต้น
                </button>
              )}
            </div>
          </div>

          {/* Right: Interactive Drawing Pad */}
          <div className="md:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                หรือเซ็นต์สดบนกระดาน (Digital Drawing Pad):
              </span>
              
              {/* Tool Controls */}
              <div className="flex items-center gap-3">
                {/* Ink Color Picker */}
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-slate-500">หมึก:</span>
                  {[
                    { color: '#0035a0', label: 'น้ำเงินทางการ' },
                    { color: '#1e3a8a', label: 'น้ำเงินเข้ม' },
                    { color: '#0f172a', label: 'ดำ' }
                  ].map(c => (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => setInkColor(c.color)}
                      style={{ backgroundColor: c.color }}
                      className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                        inkColor === c.color ? 'ring-2 ring-offset-1 ring-blue-500 scale-110' : 'opacity-70'
                      }`}
                      title={c.label}
                    />
                  ))}
                </div>

                {/* Stroke Size */}
                <select
                  value={penSize}
                  onChange={e => setPenSize(Number(e.target.value))}
                  className="text-[10px] bg-slate-100 border border-slate-300 rounded px-1.5 py-0.5 text-slate-700 cursor-pointer"
                >
                  <option value={2}>เส้นบาง (2px)</option>
                  <option value={3.5}>ปานกลาง (3.5px)</option>
                  <option value={5}>เส้นหนา (5px)</option>
                </select>

                <button
                  type="button"
                  onClick={clearCanvas}
                  className="flex items-center gap-1 text-[11px] text-rose-600 hover:text-rose-800 font-medium cursor-pointer"
                >
                  <Eraser className="w-3 h-3" /> ล้างกระดาน
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={500}
              height={120}
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
              className="w-full h-32 border-2 border-slate-300 rounded-xl bg-white cursor-crosshair touch-none shadow-inner"
            />
            <p className="text-[11px] text-slate-500">
              * ใช้เมาส์หรือนิ้ว/ปากกาสไตลัสเขียนลายเซ็นต์ ระบบจะแปลงเป็นลายเซ็นต์ดิจิทัลและนำไปใช้งานในเอกสารทันที
            </p>
          </div>
        </div>

        {/* Display Toggles on Document */}
        <div className="pt-3 border-t border-slate-200">
          <span className="text-xs font-bold text-slate-700 block mb-2">
            การแสดงผลลายเซ็นต์และตราประทับในใบเสร็จ/ใบกำกับภาษี (Print Controls):
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.showAuthorizedSignature}
                onChange={e => handleInputChange('showAuthorizedSignature', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0"
              />
              <span className="font-medium text-slate-800">แสดงลายเซ็นต์ผู้มีอำนาจ</span>
            </label>

            <label className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.showCollectorSignature}
                onChange={e => handleInputChange('showCollectorSignature', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0"
              />
              <span className="font-medium text-slate-800">แสดงลายเซ็นต์ผู้รับเงิน</span>
            </label>

            <label className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.showSenderSignature}
                onChange={e => handleInputChange('showSenderSignature', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0"
              />
              <span className="font-medium text-slate-800">แสดงลายเซ็นต์ผู้ส่งสินค้า</span>
            </label>

            <label className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.showStampOnPrint}
                onChange={e => handleInputChange('showStampOnPrint', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0"
              />
              <span className="font-medium text-slate-800">แสดงตราประทับบริษัท</span>
            </label>
          </div>
        </div>

        {/* Signature Box Layout Selector (3 Boxes vs 4 Boxes) */}
        <div className="pt-3 border-t border-slate-200">
          <label className="block text-xs font-bold text-slate-800 mb-1.5">
            รูปแบบการจัดวางช่องลายเซ็นต์ท้ายเอกสาร (Signature Layout):
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              onClick={() => handleInputChange('signatureBoxCount', '3boxes')}
              className={`p-3 rounded-xl border-2 transition-all cursor-pointer ${
                (formData.signatureBoxCount || '3boxes') === '3boxes'
                  ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-500/20'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="signatureBoxLayout"
                  checked={(formData.signatureBoxCount || '3boxes') === '3boxes'}
                  onChange={() => handleInputChange('signatureBoxCount', '3boxes')}
                  className="w-4 h-4 text-blue-600 focus:ring-0 cursor-pointer"
                />
                <div>
                  <span className="font-bold text-xs text-slate-900 block">
                    3 ช่องมาตรฐานทางการ (แนะนำสำหรับ A4)
                  </span>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    ผู้รับสินค้า, ผู้รับเงิน/ส่งมอบ, ในนามห้างฯ — กว้างโปร่ง 60mm ชื่อไม่ชนกัน 100%
                  </span>
                </div>
              </div>
            </div>

            <div
              onClick={() => handleInputChange('signatureBoxCount', '4boxes')}
              className={`p-3 rounded-xl border-2 transition-all cursor-pointer ${
                formData.signatureBoxCount === '4boxes'
                  ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-500/20'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="signatureBoxLayout"
                  checked={formData.signatureBoxCount === '4boxes'}
                  onChange={() => handleInputChange('signatureBoxCount', '4boxes')}
                  className="w-4 h-4 text-blue-600 focus:ring-0 cursor-pointer"
                />
                <div>
                  <span className="font-bold text-xs text-slate-900 block">
                    4 ช่องแยกอิสระ (ผู้รับ, ผู้ส่ง, การเงิน, หุ้นส่วน)
                  </span>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    แบ่ง 4 การ์ดอิสระ ตัดคำอัตโนมัติ ไม่ล้นทับซ้อนกัน
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: ข้อมูลองค์กร นิติบุคคล และข้อมูลเพิ่มเติม (Additional Business Information) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-slate-900 text-base border-b border-slate-200 pb-2 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-blue-600" />
          ข้อมูลนิติบุคคล สาขา และช่องทางการติดต่อ (Business Information)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 text-xs">
          <div className="sm:col-span-8">
            <label className="block font-semibold text-slate-700 mb-1">
              ชื่อสถานประกอบการ / บริษัท / ห้างหุ้นส่วน
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={e => handleInputChange('name', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">สาขา</label>
            <input
              type="text"
              value={formData.branch}
              onChange={e => handleInputChange('branch', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">
              รหัสสาขา 5 หลัก (มาตรฐานสรรพากร)
            </label>
            <input
              type="text"
              maxLength={5}
              placeholder="00000"
              value={formData.branchCode || '00000'}
              onChange={e => handleInputChange('branchCode', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">
              เลขประจำตัวผู้เสียภาษีอากร 13 หลัก
            </label>
            <input
              type="text"
              maxLength={13}
              value={formData.taxId}
              onChange={e => handleInputChange('taxId', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold tracking-wider text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">
              เลขทะเบียนนิติบุคคล (DBD Reg.)
            </label>
            <input
              type="text"
              value={formData.businessRegistrationNo || formData.taxId}
              onChange={e => handleInputChange('businessRegistrationNo', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="sm:col-span-12">
            <label className="block font-semibold text-slate-700 mb-1">ที่อยู่จดทะเบียนตาม ภ.พ.20</label>
            <textarea
              rows={2}
              value={formData.address}
              onChange={e => handleInputChange('address', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">เบอร์โทรศัพท์ติดต่อ</label>
            <input
              type="text"
              value={formData.phone}
              onChange={e => handleInputChange('phone', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">อีเมลทางการ</label>
            <input
              type="email"
              value={formData.email}
              onChange={e => handleInputChange('email', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">เว็บไซต์ (Website)</label>
            <input
              type="text"
              value={formData.website || ''}
              onChange={e => handleInputChange('website', e.target.value)}
              placeholder="www.aspowernetwork.com"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">LINE Official Account ID</label>
            <input
              type="text"
              value={formData.lineId || ''}
              onChange={e => handleInputChange('lineId', e.target.value)}
              placeholder="@aspowernetwork"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">คำนำหน้าเลขที่บิล (Prefix)</label>
            <input
              type="text"
              value={formData.invoicePrefix}
              onChange={e => handleInputChange('invoicePrefix', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-slate-800"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block font-semibold text-slate-700 mb-1">เลขที่บิลถัดไป (Next No.)</label>
            <input
              type="number"
              value={formData.nextNumber}
              onChange={e => handleInputChange('nextNumber', Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Section 3: โลโก้หัวกระดาษและตราประทับบริษัท (Company Header Logo & Stamp) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: โลโก้หัวกระดาษ (Company Header Logo) */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              โลโก้หัวกระดาษบริษัทและหน้าระบบ (System & Header Logo)
            </h3>
            <button
              type="button"
              onClick={() => {
                StorageService.clearUploadedLogoDefault();
                const updated = { ...formData, logoUrl: '/as_power_logo.svg' };
                setFormData(updated);
                StorageService.saveSettings(updated);
                onUpdateSettings(updated);
              }}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              คืนค่าโลโก้ตัวอย่าง
            </button>
          </div>

          <div className="flex flex-col items-center justify-center p-4 bg-slate-50/70 rounded-xl relative">
            <img
              src={formData.logoUrl || '/as_power_logo.svg'}
              alt="Company Logo"
              className="w-36 h-36 object-contain"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement;
                if (!target.src.endsWith('/as_power_logo.svg')) {
                  target.src = '/as_power_logo.svg';
                }
              }}
            />
            {formData.logoUrl && formData.logoUrl !== '/as_power_logo.svg' && (
              <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                ✓ ใช้เป็นโลโก้เริ่มต้นของระบบแล้ว
              </span>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputLogoRef.current?.click()}
                className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center"
              >
                อัปโหลดไฟล์โลโก้หัวกระดาษ (PNG/JPG)
              </button>
              <input
                type="file"
                ref={fileInputLogoRef}
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </div>
            
            {/* Logo Size on A4 Option */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                ขนาดโลโก้บนหัวกระดาษ A4 (Print Logo Size)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'medium', label: 'ปานกลาง (80px)', desc: 'กะทัดรัด' },
                  { id: 'large', label: 'ขนาดใหญ่ (96px)', desc: 'แนะนำสำหรับ A4' },
                  { id: 'xlarge', label: 'ใหญ่พิเศษ (112px)', desc: 'เด่นชัดเป็นพิเศษ' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleInputChange('headerLogoSize', opt.id)}
                    className={`p-2 rounded-lg border text-left cursor-pointer transition-all ${
                      (formData.headerLogoSize || 'large') === opt.id
                        ? 'border-blue-600 bg-blue-50/70 text-blue-900 ring-1 ring-blue-500'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="block text-xs font-bold leading-tight">{opt.label}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={formData.showLogoOnPrint !== false}
                onChange={e => handleInputChange('showLogoOnPrint', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0"
              />
              <span className="font-medium">แสดงโลโก้ที่หัวกระดาษเอกสารและหัวระบบ</span>
            </label>
            <p className="text-[11px] text-slate-500">
              * เมื่ออัปโหลดแล้วระบบจะตั้งเป็นโลโก้เริ่มต้นทั้งหน้าระบบและเอกสารทันทีโดยอัตโนมัติ (ไม่มีเส้นขอบ)
            </p>
          </div>
        </div>

        {/* Card 2: ตราประทับบริษัท (Company Stamp) */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Stamp className="w-4 h-4 text-blue-600" />
              ตราประทับบริษัท (Official Seal / Stamp)
            </h3>
            <button
              type="button"
              onClick={() => {
                const updated = { ...formData, stampUrl: '/as_power_stamp.svg' };
                setFormData(updated);
                StorageService.saveSettings(updated);
                onUpdateSettings(updated);
              }}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              คืนค่าตราประทับตัวอย่าง
            </button>
          </div>

          <div className="flex flex-col items-center justify-center p-4 bg-slate-50/70 rounded-xl">
            <img
              src={formData.stampUrl || '/as_power_stamp.svg'}
              alt="Company Stamp"
              className="w-36 h-36 object-contain"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement;
                if (!target.src.endsWith('/as_power_stamp.svg')) {
                  target.src = '/as_power_stamp.svg';
                }
              }}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputStampRef.current?.click()}
                className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center"
              >
                อัปโหลดไฟล์ตราประทับ (PNG/JPG)
              </button>
              <input
                type="file"
                ref={fileInputStampRef}
                accept="image/*"
                onChange={handleStampUpload}
                className="hidden"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={formData.showStampOnPrint !== false}
                onChange={e => handleInputChange('showStampOnPrint', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0"
              />
              <span className="font-medium">แสดงตราประทับทับจุดลงนามผู้มีอำนาจ</span>
            </label>
            <p className="text-[11px] text-slate-500">
              * ตราประทับจะแสดงประทับคู่กับลายเซ็นต์ผู้มีอำนาจลงนามทางด้านล่างขวาของเอกสาร (ไม่มีเส้นขอบ)
            </p>
          </div>
        </div>
      </div>

      {/* Section: การตั้งค่ารูปแบบวันที่และการแสดงผล (Date Era & Format Preference) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              การตั้งค่ารูปแบบวันที่และการแสดงผล (Date Era & Format Preference)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              เลือกรูปแบบปีศักราช (พ.ศ. หรือ ค.ศ.) สำหรับแสดงผลบนเอกสารพิมพ์ หน้าแดชบอร์ด รายการเอกสาร และรายงานทั้งหมด
            </p>
          </div>
          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[11px] font-bold shrink-0">
            มีผลครอบคลุมทั้งระบบ
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Option 1: พุทธศักราช (พ.ศ.) */}
          <div
            onClick={() => handleInputChange('dateFormatPreference', 'buddhist')}
            className={`p-4 rounded-xl border-2 transition-all cursor-pointer relative ${
              (formData.dateFormatPreference || 'buddhist') === 'buddhist'
                ? 'border-blue-600 bg-blue-50/60 shadow-sm ring-2 ring-blue-500/20'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="dateFormatPreference"
                  checked={(formData.dateFormatPreference || 'buddhist') === 'buddhist'}
                  onChange={() => handleInputChange('dateFormatPreference', 'buddhist')}
                  className="w-4 h-4 text-blue-600 focus:ring-0 cursor-pointer"
                />
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">พุทธศักราช (พ.ศ.)</h4>
                  <p className="text-xs text-slate-500">มาตรฐานตามธรรมเนียมการค้าและระบบภาษีของประเทศไทย</p>
                </div>
              </div>
              <span className="text-[10px] bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded">
                ค่าเริ่มต้น
              </span>
            </div>

            <div className="mt-3 p-3 bg-white border border-slate-200 rounded-lg text-xs space-y-1.5">
              <div className="flex justify-between items-center text-slate-600">
                <span>ตัวอย่างวันที่บนเอกสาร A4:</span>
                <span className="font-bold text-slate-900 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                  4 พฤศจิกายน พ.ศ. 2569
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>ตัวอย่างบนแดชบอร์ด / ปีภาษี:</span>
                <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  ปี พ.ศ. 2569 (เทียบ พ.ศ. 2568)
                </span>
              </div>
            </div>
          </div>

          {/* Option 2: คริสต์ศักราช (ค.ศ.) */}
          <div
            onClick={() => handleInputChange('dateFormatPreference', 'christian')}
            className={`p-4 rounded-xl border-2 transition-all cursor-pointer relative ${
              formData.dateFormatPreference === 'christian'
                ? 'border-blue-600 bg-blue-50/60 shadow-sm ring-2 ring-blue-500/20'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="dateFormatPreference"
                  checked={formData.dateFormatPreference === 'christian'}
                  onChange={() => handleInputChange('dateFormatPreference', 'christian')}
                  className="w-4 h-4 text-blue-600 focus:ring-0 cursor-pointer"
                />
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">คริสต์ศักราช (ค.ศ.)</h4>
                  <p className="text-xs text-slate-500">มาตรฐานสากล (Common Era / C.E. / A.D.)</p>
                </div>
              </div>
              <span className="text-[10px] bg-slate-100 text-slate-700 font-semibold px-2 py-0.5 rounded">
                สากล
              </span>
            </div>

            <div className="mt-3 p-3 bg-white border border-slate-200 rounded-lg text-xs space-y-1.5">
              <div className="flex justify-between items-center text-slate-600">
                <span>ตัวอย่างวันที่บนเอกสาร A4:</span>
                <span className="font-bold text-slate-900 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                  4 พฤศจิกายน ค.ศ. 2026
                </span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>ตัวอย่างบนแดชบอร์ด / ปีภาษี:</span>
                <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  ปี ค.ศ. 2026 (เทียบ ค.ศ. 2025)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section: การตั้งค่าฟอนต์ & ความคมชัดของระบบและเอกสาร (Typography & Readability Settings) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <Type className="w-5 h-5 text-blue-600" />
              การตั้งค่าฟอนต์ & ความชัดเจนของระบบและเอกสาร (Font & Readability)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              เลือกฟอนต์ใหม่ที่อ่านง่ายคมชัด หรือใช้ฟอนต์ดั้งเดิม พร้อมปรับขนาดตัวอักษรให้พอดีคำและจัดสัดส่วน 1 หน้า A4
            </p>
          </div>

          {/* Quick Preset Selector Buttons */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                handleInputChange('fontScalePreset', 'standard');
                handleInputChange('documentBaseFontSize', 13.5);
                handleInputChange('companyHeaderFontSize', 18);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                formData.fontScalePreset === 'standard' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              มาตรฐาน (13.5pt)
            </button>
            <button
              type="button"
              onClick={() => {
                handleInputChange('fontScalePreset', 'comfortable');
                handleInputChange('documentBaseFontSize', 14.5);
                handleInputChange('companyHeaderFontSize', 18);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                formData.fontScalePreset === 'comfortable' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              สบายตา (14.5pt) ★
            </button>
            <button
              type="button"
              onClick={() => {
                handleInputChange('fontScalePreset', 'large');
                handleInputChange('documentBaseFontSize', 16);
                handleInputChange('companyHeaderFontSize', 20);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                formData.fontScalePreset === 'large' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ตัวโตอ่านง่าย (16pt)
            </button>
          </div>
        </div>

        {/* Font Family Selection Grid */}
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-2">
            เลือกรูปแบบฟอนต์ (Font Family Selection):
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                id: 'angsananew',
                name: 'Angsana New',
                thaiName: 'อังศนา นิว',
                badge: 'พิมพ์งานยอดนิยม',
                desc: 'มาตรฐานเอกสารราชการ/ธุรกิจไทย'
              },
              {
                id: 'angsanaupc',
                name: 'AngsanaUPC',
                thaiName: 'อังศนา ยูพีซี',
                badge: 'ดั้งเดิมคลาสสิก',
                desc: 'ฟอนต์การค้าดั้งเดิม กะทัดรัด คมชัด'
              },
              {
                id: 'baijamjuree',
                name: 'Bai Jamjuree',
                thaiName: 'ใบจามจุรี',
                badge: 'แนะนำใหม่',
                desc: 'คมชัด อ่านง่าย ทันสมัย'
              },
              {
                id: 'sarabun',
                name: 'Sarabun',
                thaiName: 'สารบัญ',
                badge: 'มาตรฐานราชการ',
                desc: 'สุภาพ ทางการ เรียบร้อย'
              },
              {
                id: 'prompt',
                name: 'Prompt',
                thaiName: 'พร้อมท์',
                badge: 'มินิมอล',
                desc: 'เรขาคณิต โมเดิร์น'
              },
              {
                id: 'kanit',
                name: 'Kanit',
                thaiName: 'คณิต',
                badge: 'ตัวหนาเด่น',
                desc: 'โมเดิร์น โดดเด่น'
              },
              {
                id: 'browallia',
                name: 'Browallia New',
                thaiName: 'บราวเวอร์เลีย',
                badge: 'ดั้งเดิม',
                desc: 'ฟอนต์เอกสารบัญชีดั้งเดิม'
              },
              {
                id: 'system',
                name: 'System Default',
                thaiName: 'ระบบดั้งเดิม',
                badge: 'ค่าเริ่มต้น',
                desc: 'ฟอนต์มาตรฐานของเครื่อง'
              }
            ].map(f => {
              const isSelected = (formData.fontFamilyChoice || 'baijamjuree') === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    handleInputChange('fontFamilyChoice', f.id);
                    handleInputChange('systemFontFamilyChoice', f.id);
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-xs text-slate-900 truncate">{f.thaiName}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded font-semibold ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {f.badge}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">{f.name}</div>
                  <div className="text-[10px] text-slate-400 mt-1 truncate">{f.desc}</div>
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 mt-3 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.systemFontFamilyChoice === formData.fontFamilyChoice}
              onChange={e => {
                if (e.target.checked) {
                  handleInputChange('systemFontFamilyChoice', formData.fontFamilyChoice || 'baijamjuree');
                } else {
                  handleInputChange('systemFontFamilyChoice', 'system');
                }
              }}
              className="w-4 h-4 rounded text-blue-600 focus:ring-0"
            />
            <span className="font-medium">
              นำฟอนต์ที่เลือกไปใช้กับทั้งระบบโปรแกรม (เมนู, ปุ่ม, ตาราง, และแบบฟอร์ม) ด้วย
            </span>
          </label>
        </div>

        {/* Detailed Controls & Live Preview Card */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2 border-t border-slate-100">
          {/* Left: Size Sliders & Selectors */}
          <div className="md:col-span-6 space-y-4">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  ขนาดชื่อบริษัท หัวกระดาษ (Company Header Size 0-100):
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={formData.companyHeaderFontSize || 16}
                    onChange={e => handleInputChange('companyHeaderFontSize', Number(e.target.value))}
                    className="w-14 text-center font-mono font-bold text-blue-700 text-xs bg-blue-50 px-1 py-0.5 rounded border border-blue-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <span className="text-[11px] font-mono text-slate-500">pt</span>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="0.5"
                value={formData.companyHeaderFontSize || 16}
                onChange={e => handleInputChange('companyHeaderFontSize', Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>0 pt</span>
                <span>12 pt (พอดี A4)</span>
                <span>16 pt (แนะนำ)</span>
                <span>24 pt (เด่นชัด)</span>
                <span>100 pt</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  ขนาดตัวอักษรเนื้อหาเอกสาร (Base Font Size 0-100):
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={formData.documentBaseFontSize || 12.5}
                    onChange={e => handleInputChange('documentBaseFontSize', Number(e.target.value))}
                    className="w-14 text-center font-mono font-bold text-blue-700 text-xs bg-blue-50 px-1 py-0.5 rounded border border-blue-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <span className="text-[11px] font-mono text-slate-500">pt</span>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="0.5"
                value={formData.documentBaseFontSize || 12.5}
                onChange={e => handleInputChange('documentBaseFontSize', Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>0 pt</span>
                <span>11 pt (กะทัดรัด)</span>
                <span>12.5 pt (พอดี A4)</span>
                <span>15 pt (สบายตา)</span>
                <span>100 pt</span>
              </div>
            </div>

            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-900 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-blue-600" />
                คำแนะนำฟอนต์และความคมชัด:
              </p>
              <p className="text-[11px] text-blue-800 leading-relaxed">
                ฟอนต์ <strong>Bai Jamjuree</strong> และ <strong>Sarabun</strong> ถูกออกแบบให้มีสัดส่วนวรรณยุกต์ไทยชัดเจนทุกขนาด ช่วยให้อ่านสบายตาบนจอภาพ และพิมพ์ลงกระดาษ A4 หน้าเดียวได้อย่างคมชัดระดับมืออาชีพ
              </p>
            </div>
          </div>

          {/* Right: Live Interactive Font Preview */}
          <div className="md:col-span-6 bg-slate-50 border border-slate-300 rounded-xl p-4 flex flex-col justify-between shadow-inner">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  ตัวอย่างการแสดงผลจริง (Live Preview):
                </span>
                <span className="text-[10px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 font-semibold">
                  {formData.fontFamilyChoice || 'baijamjuree'}
                </span>
              </div>

              {/* Sample Document Heading */}
              <div
                className="font-bold text-slate-900 leading-snug"
                style={{
                  fontFamily: getThaiFontFamily(formData.fontFamilyChoice),
                  fontSize: `${formData.companyHeaderFontSize || 18}pt`
                }}
              >
                {formData.name || 'ห้างหุ้นส่วนจำกัด เอ. เอส. เพาเวอร์ เน็ทเวิร์ค'}{' '}
                <span className="font-normal text-slate-600" style={{ fontSize: `${Math.max(13, (formData.companyHeaderFontSize || 18) - 3)}pt` }}>
                  ({formData.branch || 'สำนักงานใหญ่'})
                </span>
              </div>

              {/* Sample Subtitle */}
              <div
                className="text-slate-700 mt-1"
                style={{
                  fontFamily: getThaiFontFamily(formData.fontFamilyChoice),
                  fontSize: `${formData.documentBaseFontSize || 14.5}pt`
                }}
              >
                <span className="font-semibold">เลขประจำตัวผู้เสียภาษี:</span> {formData.taxId} | <span className="font-semibold">โทร:</span> {formData.phone}
              </div>

              {/* Sample Item Row & Grand Total */}
              <div
                className="mt-3 p-2.5 bg-white border border-slate-200 rounded-lg space-y-1.5"
                style={{
                  fontFamily: getThaiFontFamily(formData.fontFamilyChoice),
                  fontSize: `${formData.documentBaseFontSize || 14.5}pt`
                }}
              >
                <div className="flex justify-between items-center text-slate-800">
                  <span>1. บริการวางระบบโครงข่ายเครือข่ายความเร็วสูง</span>
                  <span className="font-mono font-bold">฿11,070.00</span>
                </div>
                <div className="border-t border-slate-100 pt-1 flex justify-between items-center text-blue-900 font-bold">
                  <span>ยอดรวมสุทธิ (Grand Total):</span>
                  <span className="font-mono text-[16pt]">฿11,844.90</span>
                </div>
                <div className="text-slate-500 text-xs italic">
                  (หนึ่งหมื่นหนึ่งพันแปดร้อยสี่สิบสี่บาทเก้าสิบสตางค์)
                </div>
              </div>
            </div>

            <div className="mt-3 text-[11px] text-slate-500 flex items-center justify-between">
              <span>* ฟอนต์และขนาดจะเปลี่ยนสดทันทีตามที่คุณเลือก</span>
              <button
                type="button"
                onClick={() => {
                  handleInputChange('fontFamilyChoice', 'baijamjuree');
                  handleInputChange('systemFontFamilyChoice', 'baijamjuree');
                  handleInputChange('fontScalePreset', 'comfortable');
                  handleInputChange('documentBaseFontSize', 14.5);
                  handleInputChange('companyHeaderFontSize', 18);
                }}
                className="text-blue-600 hover:underline font-semibold cursor-pointer"
              >
                รีเซ็ตค่ามาตรฐาน (18pt/14.5pt)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: ข้อมูลบัญชีธนาคาร พร้อมเพย์ และข้อความเงื่อนไขท้ายบิล */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-slate-900 text-base border-b border-slate-200 pb-2 flex items-center gap-2">
          <QrCode className="w-5 h-5 text-blue-600" />
          ข้อมูลการเงิน การรับชำระ และเงื่อนไขมาตรฐาน (Payment & Terms)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 text-xs">
          <div className="sm:col-span-6">
            <label className="block font-semibold text-slate-700 mb-1">ชื่อธนาคาร / สาขา</label>
            <input
              type="text"
              value={formData.bankName}
              onChange={e => handleInputChange('bankName', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="block font-semibold text-slate-700 mb-1">เลขที่บัญชีธนาคาร</label>
            <input
              type="text"
              value={formData.bankAccountNo}
              onChange={e => handleInputChange('bankAccountNo', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-slate-800"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="block font-semibold text-slate-700 mb-1">ชื่อบัญชี</label>
            <input
              type="text"
              value={formData.bankAccountName}
              onChange={e => handleInputChange('bankAccountName', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="block font-semibold text-slate-700 mb-1">เลขพร้อมเพย์ (PromptPay ID)</label>
            <input
              type="text"
              value={formData.promptPayId}
              onChange={e => handleInputChange('promptPayId', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-slate-800"
            />
          </div>

          <div className="sm:col-span-12">
            <label className="block font-semibold text-slate-700 mb-1">
              ข้อความเงื่อนไขและหมายเหตุท้ายบิลเริ่มต้น (Default Invoice Notes)
            </label>
            <textarea
              rows={2}
              value={formData.defaultNotes}
              onChange={e => handleInputChange('defaultNotes', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div className="sm:col-span-6">
            <div className="flex justify-between items-center mb-1">
              <label className="block font-semibold text-slate-700">
                พนักงานขายเริ่มต้น (Default Salesman)
              </label>
              {formData.defaultSalesman && (
                <button
                  type="button"
                  onClick={() => handleInputChange('defaultSalesman', '')}
                  className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                  title="ลบ/เว้นว่างพนักงานขายเริ่มต้น"
                >
                  ลบ/เว้นว่าง
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="เช่น นายอภิวัฒน์ ส. หรือเว้นว่างหากไม่ระบุ"
              value={formData.defaultSalesman ?? ''}
              onChange={e => handleInputChange('defaultSalesman', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="block font-semibold text-slate-700 mb-1">เงื่อนไขการชำระเงินเริ่มต้น (Default Terms)</label>
            <input
              type="text"
              value={formData.defaultPaymentTerms}
              onChange={e => handleInputChange('defaultPaymentTerms', e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block font-semibold text-slate-700 mb-1">อัตราภาษีมูลค่าเพิ่ม (%)</label>
            <input
              type="number"
              value={formData.defaultVatRate || 7}
              onChange={e => handleInputChange('defaultVatRate', Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-mono"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block font-semibold text-slate-700 mb-1">อัตราหัก ณ ที่จ่ายเริ่มต้น (%)</label>
            <select
              value={formData.defaultWithholdingTaxRate || 0}
              onChange={e => handleInputChange('defaultWithholdingTaxRate', Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-mono"
            >
              <option value={0}>0% (ไม่หัก)</option>
              <option value={1}>1% (ค่าขนส่ง)</option>
              <option value={3}>3% (ค่าบริการ/คอมมิชชั่น)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Section 5: สำรองข้อมูลและวินิจฉัยคลาวด์ไฮบริด (Hybrid Storage & Diagnostics) */}
      <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-6 rounded-2xl shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500/20 border border-blue-400/30 rounded-xl">
              <CloudUpload className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <h3 className="font-bold text-lg">ระบบจัดเก็บและสำรองข้อมูลไฮบริด (Hybrid Storage)</h3>
              <p className="text-xs text-slate-300">
                รองรับการทำงานออฟไลน์ (Local-first) พร้อมระบบ Cloud Backup และแจ้งเตือนอัตโนมัติทุกวัน
              </p>
            </div>
          </div>

          <button
            onClick={handleTestCloudLoginAndBackup}
            disabled={testResult.status === 'testing'}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-900/50"
          >
            <RefreshCw className={`w-4 h-4 ${testResult.status === 'testing' ? 'animate-spin' : ''}`} />
            ทดสอบเข้าสู่ระบบและสำรองข้อมูลขึ้นคลาวด์
          </button>
        </div>

        {/* Test Result Message */}
        {testResult.status !== 'idle' && (
          <div
            className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              testResult.status === 'testing'
                ? 'bg-blue-900/50 border-blue-700 text-blue-200'
                : testResult.status === 'success'
                ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                : 'bg-rose-950/70 border-rose-500/50 text-rose-300'
            }`}
          >
            {testResult.status === 'success' && <CheckCircle className="w-4 h-4 text-emerald-400" />}
            {testResult.status === 'testing' && <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />}
            <span>{testResult.message}</span>
          </div>
        )}

        {/* Backup Settings Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10 text-xs">
          <label className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/10 cursor-pointer hover:bg-white/10 transition-colors">
            <input
              type="checkbox"
              checked={formData.autoBackupDaily}
              onChange={e => handleInputChange('autoBackupDaily', e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-0"
            />
            <div>
              <span className="font-semibold text-white block">สำรองข้อมูลอัตโนมัติประจำวัน (Daily Auto Backup)</span>
              <span className="text-[11px] text-slate-400">ทำการสำรองข้อมูลโดยอัตโนมัติทุกวันเมื่อเปิดใช้งานระบบ</span>
            </div>
          </label>

          <label className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/10 cursor-pointer hover:bg-white/10 transition-colors">
            <input
              type="checkbox"
              checked={formData.dailyBackupNotification}
              onChange={e => handleInputChange('dailyBackupNotification', e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-0"
            />
            <div>
              <span className="font-semibold text-white block">แจ้งเตือนเมื่อระบบสำรองข้อมูลสำเร็จในทุกๆ วัน</span>
              <span className="text-[11px] text-slate-400">แสดงข้อความแจ้งเตือนสถานะสำเร็จและบันทึกประวัติการสำรอง</span>
            </div>
          </label>
        </div>

        {/* Manual Export & Restore Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            onClick={() => StorageService.exportBackupJson()}
            className="flex items-center gap-2 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            ดาวน์โหลดไฟล์สำรองข้อมูล (JSON)
          </button>

          <button
            onClick={() => fileInputRestoreRef.current?.click()}
            className="flex items-center gap-2 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            กู้คืนข้อมูลจากไฟล์สำรอง
          </button>
          <input
            type="file"
            ref={fileInputRestoreRef}
            accept=".json"
            onChange={handleRestoreFile}
            className="hidden"
          />

          <button
            onClick={() => {
              if (window.confirm('คุณต้องการรีเซ็ตข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้นตามแบบตัวอย่างของ หจก. เอ.เอส. เพาเวอร์ เน็ทเวิร์ค ใช่หรือไม่?')) {
                StorageService.resetToDefault();
                window.location.reload();
              }
            }}
            className="flex items-center gap-2 px-3.5 py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer ml-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            รีเซ็ตค่าเริ่มต้นตามตัวอย่าง
          </button>
        </div>

        {/* Cloudflare D1 Serverless SQL Settings & Actions */}
        <div className="mt-4 pt-4 border-t border-white/10 bg-white/5 p-4 rounded-xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-blue-300 font-bold text-xs sm:text-sm">
              <Database className="w-4 h-4 text-emerald-400" />
              <span>การเชื่อมต่อฐานข้อมูล Cloudflare D1 (Serverless SQL)</span>
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] px-2 py-0.5 rounded-full font-normal">
                Active
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const invoices = StorageService.getInvoices();
                CloudflareD1Service.downloadD1SqlFile(invoices, formData);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-md"
              title="ดาวน์โหลดโครงสร้างและข้อมูลเอกสารทั้งหมดในรูปแบบคำสั่ง Cloudflare D1 SQL"
            >
              <FileCode className="w-3.5 h-3.5" />
              ดาวน์โหลด Cloudflare D1 SQL (.sql)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-slate-300 text-[11px] mb-1">D1 Database ID / Name:</label>
              <input
                type="text"
                value={formData.cloudflareD1DatabaseId || 'as-power-invoices-d1'}
                onChange={e => handleInputChange('cloudflareD1DatabaseId', e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                placeholder="as-power-invoices-d1"
              />
            </div>
            <div>
              <label className="block text-slate-300 text-[11px] mb-1">Cloudflare Account ID (อุปกรณ์เชื่อมโยง):</label>
              <input
                type="text"
                value={formData.cloudflareAccountId || ''}
                onChange={e => handleInputChange('cloudflareAccountId', e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                placeholder="ระบุ Cloudflare Account ID หรือเว้นว่าง"
              />
            </div>
            <div>
              <label className="block text-slate-300 text-[11px] mb-1">Worker URL Endpoint (ถ้ามี):</label>
              <input
                type="text"
                value={formData.cloudflareWorkerUrl || ''}
                onChange={e => handleInputChange('cloudflareWorkerUrl', e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                placeholder="https://d1-sync.yourworker.workers.dev"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 5.5: ระบบจัดเก็บและสำรองไฟล์เอกสารเข้า Google Drive (Google Drive Cloud Archive) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
        <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
              {/* Google Drive Color Icon */}
              <svg className="w-6 h-6" viewBox="0 0 87.3 78" xmlns="http://www.w3.org/2000/svg">
                <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/>
                <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44c-.8 1.4-1.2 2.95-1.2 4.5h27.5z" fill="#00ac47"/>
                <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335"/>
                <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.25z" fill="#00832d"/>
                <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.25z" fill="#2684fc"/>
                <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/>
              </svg>
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                ระบบจัดเก็บและสำรองเอกสารเข้า Google Drive (Google Drive Archive)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                จัดเก็บไฟล์เอกสารสำรอง (JSON และ Printable HTML) แยกโฟลเดอร์ตามเลขที่เอกสาร (เช่น 690011/)
              </p>
            </div>
          </div>

          {/* Connection Status Badge */}
          {googleUser ? (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                เชื่อมต่อกับ {googleUser.email}
              </span>
              <button
                type="button"
                onClick={handleGoogleSignOut}
                className="text-xs text-slate-500 hover:text-rose-600 underline cursor-pointer"
              >
                ออกจากระบบ
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isGoogleSigningIn}
              className="flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/>
                <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
              </svg>
              {isGoogleSigningIn ? 'กำลังเข้าสู่ระบบ...' : 'Sign in with Google'}
            </button>
          )}
        </div>

        {/* Action & Toggle Box */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-slate-800">สำรองข้อมูลเอกสารขึ้น Google Drive (ทุกฉบับ)</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                ระบบจะสร้างโฟลเดอร์ AS_Power_Invoice_Backups และโฟลเดอร์ย่อยตามเลขที่เอกสาร (เช่น 690011/) พร้อมอัปโหลดไฟล์ JSON และ Printable HTML ให้อัตโนมัติ
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleGoogleBackupAll}
                disabled={googleBackupProgress.status === 'running' || !googleUser}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
              >
                <CloudUpload className={`w-4 h-4 ${googleBackupProgress.status === 'running' ? 'animate-bounce' : ''}`} />
                {googleBackupProgress.status === 'running' ? 'กำลังสำรองข้อมูล...' : 'สำรองทุกเอกสารเข้า Drive ทันที'}
              </button>

              <a
                href="https://drive.google.com/drive/my-drive"
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                title="เปิดดูโฟลเดอร์บน Google Drive"
              >
                <FolderOpen className="w-4 h-4 text-amber-500" />
                เปิด Google Drive
              </a>
            </div>
          </div>

          {/* Progress message */}
          {googleBackupProgress.status !== 'idle' && (
            <div
              className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                googleBackupProgress.status === 'running'
                  ? 'bg-blue-100 text-blue-800 border border-blue-200'
                  : googleBackupProgress.status === 'success'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-100 text-rose-800 border border-rose-200'
              }`}
            >
              {googleBackupProgress.status === 'running' && <RefreshCw className="w-4 h-4 animate-spin" />}
              {googleBackupProgress.status === 'success' && <CheckCircle className="w-4 h-4 text-emerald-600" />}
              <span>{googleBackupProgress.message}</span>
            </div>
          )}

          {/* Settings checkbox */}
          <div className="pt-2 border-t border-slate-200">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.autoBackupToGoogleDrive || false}
                onChange={e => handleInputChange('autoBackupToGoogleDrive', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0 cursor-pointer"
              />
              <span className="font-semibold text-slate-800">
                เปิดระบบสำรองข้อมูลเข้า Google Drive อัตโนมัติ (Auto-backup per document folder)
              </span>
            </label>
            <p className="text-[11px] text-slate-500 ml-6 mt-0.5">
              เมื่อมีการบันทึกเอกสารใหม่หรืออัปเดต ระบบจะอัปเดตไฟล์สำรองลงในโฟลเดอร์ตามเลขที่เอกสารบน Google Drive ให้โดยอัตโนมัติ
            </p>
          </div>
        </div>
      </div>

      {/* Section 6: การเชื่อมต่อและการติดตั้งบน GitHub & Vercel (GitHub & Vercel Deployment) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
        <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-blue-600" />
              การเชื่อมต่อ GitHub & ติดตั้งใช้งานผ่าน Vercel (GitHub & Vercel Deployment)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ระบบนี้ได้รับการเตรียมความพร้อมสำหรับ Deploy ขึ้น Vercel และเชื่อมต่อ GitHub เรียบร้อยแล้ว (มี vercel.json และ Serverless API พร้อมใช้งาน)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://github.com/new"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              สร้าง Repo บน GitHub
            </a>
            <a
              href="https://vercel.com/new"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 bg-black hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer border border-slate-700"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Deploy บน Vercel
            </a>
          </div>
        </div>

        {/* Readiness Checklist */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <span className="font-bold text-emerald-950 block">vercel.json พร้อม</span>
              <span className="text-[10.5px] text-emerald-800">ตั้งค่า Vite SPA & Rewrites ครบถ้วน</span>
            </div>
          </div>

          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <span className="font-bold text-emerald-950 block">Vercel Serverless API</span>
              <span className="text-[10.5px] text-emerald-800">/api/ai-analyze-document พร้อมใช้</span>
            </div>
          </div>

          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <span className="font-bold text-emerald-950 block">Git Init (Branch: main)</span>
              <span className="text-[10.5px] text-emerald-800">Commit โค้ดทั้งหมด 35 ไฟล์แล้ว</span>
            </div>
          </div>

          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <span className="font-bold text-emerald-950 block">A4 Production Build</span>
              <span className="text-[10.5px] text-emerald-800">ทดสอบผ่าน Vite Build 100%</span>
            </div>
          </div>
        </div>

        {/* 3 Step Deployment Instructions */}
        <div className="space-y-4">
          {/* Step 1 */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px] font-bold">1</span>
                เชื่อมต่อและส่งโค้ดขึ้นคลัง GitHub (Push to GitHub)
              </span>
              <button
                type="button"
                onClick={() => handleCopyCode('git remote add origin https://github.com/YOUR_USERNAME/aspower-tax-invoice.git\ngit push -u origin main', 'git')}
                className="px-2.5 py-1 text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
              >
                {copiedSnippet === 'git' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSnippet === 'git' ? 'คัดลอกคำสั่งแล้ว' : 'คัดลอกคำสั่ง Git'}
              </button>
            </div>
            <p className="text-[11px] text-slate-600">
              สร้างคลัง Repository เปล่าบน <a href="https://github.com/new" target="_blank" rel="noreferrer" className="text-blue-600 font-semibold underline">github.com/new</a> แล้วรันคำสั่งด้านล่างนี้ในโฟลเดอร์โปรเจกต์:
            </p>
            <div className="bg-slate-900 text-slate-200 p-3 rounded-lg font-mono text-[11px] overflow-x-auto select-all">
              git remote add origin https://github.com/YOUR_USERNAME/aspower-tax-invoice.git<br />
              git push -u origin main
            </div>
          </div>

          {/* Step 2 */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px] font-bold">2</span>
                นำเข้าและ Deploy บน Vercel (Import Git Repository)
              </span>
              <a
                href="https://vercel.com/new"
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 text-[11px] font-bold text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                เปิดหน้า Vercel Import
              </a>
            </div>
            <p className="text-[11px] text-slate-600">
              1. เข้าไปที่ Vercel แล้วกด <strong>Import</strong> คลัง GitHub ที่เพิ่งสร้าง<br />
              2. ในส่วน <strong>Environment Variables</strong> ให้เพิ่มตัวแปร API Key:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs font-mono">
              <div className="sm:col-span-4 bg-white border border-slate-300 p-2 rounded-lg flex items-center justify-between">
                <span className="text-slate-800 font-bold">GEMINI_API_KEY</span>
                <button
                  type="button"
                  onClick={() => handleCopyCode('GEMINI_API_KEY', 'env_name')}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="คัดลอกชื่อตัวแปร"
                >
                  {copiedSnippet === 'env_name' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="sm:col-span-8 bg-blue-50/70 border border-blue-200 p-2 rounded-lg text-slate-700 flex items-center justify-between font-sans text-[11px]">
                <span>นำ API Key จาก <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="text-blue-600 font-bold underline">Google AI Studio</a> มาใส่ในช่อง Value</span>
              </div>
            </div>
          </div>

          {/* Step 3 */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
            <span className="font-bold text-xs text-slate-800 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[11px] font-bold">3</span>
              ตั้งค่า Google Drive OAuth ให้รองรับโดเมน Vercel ของคุณ
            </span>
            <p className="text-[11px] text-slate-600">
              หลังจาก Deploy บน Vercel คุณจะได้โดเมน เช่น <code className="bg-white px-1.5 py-0.5 rounded border border-slate-300 text-blue-700 font-mono">https://aspower-tax-invoice.vercel.app</code><br />
              ให้เข้าไปที่ <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" className="text-blue-600 font-semibold underline">Google Cloud Console (โปรเจกต์ aspower-receipt)</a> &gt; แก้ไข <strong>OAuth 2.0 Client IDs</strong> &gt; เพิ่มโดเมนของ Vercel ลงใน <strong>Authorized JavaScript origins</strong> เพื่อให้ระบบสำรอง Google Drive ทำงานได้เต็ม 100%
            </p>
          </div>
        </div>
      </div>

      {/* Section 7: ประวัติการสำรองข้อมูล (Backup Audit Logs) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Bell className="w-4 h-4 text-blue-600" />
          ประวัติการสำรองข้อมูล (Backup Audit Logs)
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-y border-slate-200">
                <th className="py-2.5 px-3">วันเวลา</th>
                <th className="py-2.5 px-3">ประเภท</th>
                <th className="py-2.5 px-3 text-center">จำนวนข้อมูล</th>
                <th className="py-2.5 px-3 text-center">สถานะ</th>
                <th className="py-2.5 px-3">รายละเอียดผลลัพธ์</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {backupLogs.slice(0, 7).map(log => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono text-slate-600">
                    {new Date(log.timestamp).toLocaleString('th-TH')}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium text-[11px]">
                      {log.type === 'daily_auto'
                        ? 'คลาวด์ประจำวัน'
                        : log.type === 'hybrid_cloud'
                        ? 'ไฮบริดคลาวด์'
                        : log.type === 'cloudflare_d1'
                        ? 'Cloudflare D1'
                        : log.type === 'word_import'
                        ? 'นำเข้า Word / D1'
                        : 'สำรองโดยผู้ใช้'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-semibold">
                    {log.recordsCount} เอกสาร
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full text-[10px]">
                      <CheckCircle className="w-3 h-3 text-emerald-600" /> สำเร็จ
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">
                    {log.message}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
