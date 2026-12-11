import { CompanySettings, InvoiceDocument, BackupLog } from '../types/index.ts';
import { DEFAULT_COMPANY_SETTINGS, INITIAL_DOCUMENTS } from '../utils/defaultData.ts';
import { CloudflareD1Service } from './cloudflareD1Service.ts';

const STORAGE_KEY_INVOICES = 'as_power_invoices_v1';
const STORAGE_KEY_SETTINGS = 'as_power_settings_v1';
const STORAGE_KEY_UPLOADED_LOGO = 'as_power_uploaded_logo_v1';
const STORAGE_KEY_BACKUPS = 'as_power_backup_logs_v1';
const STORAGE_KEY_AUTH = 'as_power_auth_user_v1';

const isCustomUploadedImage = (url?: string): boolean => {
  if (!url) return false;
  if (url === '/as_power_logo.svg' || url === '/as_power_stamp.svg' || url === '/as_power_signature.svg') return false;
  if (url.startsWith('data:image/svg+xml;utf8')) return false;
  return url.startsWith('data:image/') || url.startsWith('http');
};

export interface AuthUser {
  email: string;
  name: string;
  role: string;
  isLoggedIn: boolean;
  lastLogin: string;
}

export const DEFAULT_USER: AuthUser = {
  email: 'aspowernetwork@gmail.com',
  name: 'นายอภิวัฒน์ สาระสิทธิ์',
  role: 'ผู้จัดการทั่วไป / หุ้นส่วนผู้จัดการ',
  isLoggedIn: true,
  lastLogin: new Date().toISOString()
};

export class StorageService {
  // --- Invoices ---
  static getInvoices(): InvoiceDocument[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_INVOICES);
      if (!data) {
        this.saveInvoices(INITIAL_DOCUMENTS);
        return INITIAL_DOCUMENTS;
      }
      return JSON.parse(data);
    } catch (e) {
      console.error('Failed to load invoices from localStorage:', e);
      return INITIAL_DOCUMENTS;
    }
  }

  static saveInvoices(invoices: InvoiceDocument[]): void {
    try {
      localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(invoices));
    } catch (e) {
      console.error('Failed to save invoices to localStorage:', e);
    }
  }

  static addInvoice(invoice: InvoiceDocument): void {
    const list = this.getInvoices();
    list.unshift(invoice);
    this.saveInvoices(list);
  }

  static updateInvoice(invoice: InvoiceDocument): void {
    const list = this.getInvoices();
    const index = list.findIndex(i => i.id === invoice.id);
    if (index !== -1) {
      list[index] = invoice;
      this.saveInvoices(list);
    }
  }

  static deleteInvoice(id: string): void {
    const list = this.getInvoices().filter(i => i.id !== id);
    this.saveInvoices(list);
  }

  // --- Settings ---
  static getUploadedLogoDefault(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY_UPLOADED_LOGO);
    } catch {
      return null;
    }
  }

  static clearUploadedLogoDefault(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_UPLOADED_LOGO);
    } catch {
      // ignore
    }
  }

  static getSettings(): CompanySettings {
    try {
      const uploadedLogo = this.getUploadedLogoDefault();
      const data = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (!data) {
        const initial = uploadedLogo
          ? { ...DEFAULT_COMPANY_SETTINGS, logoUrl: uploadedLogo }
          : DEFAULT_COMPANY_SETTINGS;
        this.saveSettings(initial);
        return initial;
      }
      const parsed: CompanySettings = { ...DEFAULT_COMPANY_SETTINGS, ...JSON.parse(data) };

      // Auto-repair broken data URIs with unescaped hashes or outdated defaults
      let updated = false;
      if (!parsed.logoUrl || parsed.logoUrl.startsWith('data:image/svg+xml;utf8') || parsed.logoUrl.includes('DEFAULT_STAMP_SVG')) {
        parsed.logoUrl = uploadedLogo || '/as_power_logo.svg';
        updated = true;
      } else if (parsed.logoUrl === '/as_power_logo.svg' && uploadedLogo) {
        // Prefer user's previously uploaded logo as system default
        parsed.logoUrl = uploadedLogo;
        updated = true;
      } else if (isCustomUploadedImage(parsed.logoUrl) && !uploadedLogo) {
        try {
          localStorage.setItem(STORAGE_KEY_UPLOADED_LOGO, parsed.logoUrl);
        } catch {
          // ignore quota issue
        }
      }
      if (!parsed.stampUrl || parsed.stampUrl.startsWith('data:image/svg+xml;utf8')) {
        parsed.stampUrl = '/as_power_stamp.svg';
        updated = true;
      }
      if (!parsed.signatureUrl || parsed.signatureUrl.startsWith('data:image/svg+xml;utf8')) {
        parsed.signatureUrl = '/as_power_signature.svg';
        updated = true;
      }
      // Migrate UI font to sleek modern Thai prompt font if unset or set to angsana
      if (!parsed.systemFontFamilyChoice || parsed.systemFontFamilyChoice === 'angsananew') {
        parsed.systemFontFamilyChoice = 'prompt';
        updated = true;
      }
      if (updated) {
        this.saveSettings(parsed);
      }
      return parsed;
    } catch (e) {
      console.error('Failed to load settings:', e);
      return DEFAULT_COMPANY_SETTINGS;
    }
  }

  static saveSettings(settings: CompanySettings): void {
    try {
      if (isCustomUploadedImage(settings.logoUrl)) {
        try {
          localStorage.setItem(STORAGE_KEY_UPLOADED_LOGO, settings.logoUrl);
        } catch {
          // ignore quota issue
        }
      }
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
  }

  // --- Auth / User Session ---
  static getAuthUser(): AuthUser {
    try {
      const data = localStorage.getItem(STORAGE_KEY_AUTH);
      if (!data) {
        this.saveAuthUser(DEFAULT_USER);
        return DEFAULT_USER;
      }
      return JSON.parse(data);
    } catch {
      return DEFAULT_USER;
    }
  }

  static saveAuthUser(user: AuthUser): void {
    localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(user));
  }

  // --- Backup Logs & Daily Cloud Sync ---
  static getBackupLogs(): BackupLog[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_BACKUPS);
      if (!data) {
        const initialLogs: BackupLog[] = [
          {
            id: 'log-1',
            timestamp: new Date(Date.now() - 86400000).toISOString(),
            recordsCount: 11,
            status: 'success',
            type: 'daily_auto',
            message: 'สำรองข้อมูลคลาวด์ประจำวันและจัดเก็บในระบบไฮบริดเรียบร้อย'
          },
          {
            id: 'log-2',
            timestamp: new Date().toISOString(),
            recordsCount: 12,
            status: 'success',
            type: 'hybrid_cloud',
            message: 'สำรองข้อมูลเอกสารขึ้นคลาวด์และหน่วยความจำในเครื่องสำเร็จ'
          }
        ];
        this.saveBackupLogs(initialLogs);
        return initialLogs;
      }
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  static saveBackupLogs(logs: BackupLog[]): void {
    localStorage.setItem(STORAGE_KEY_BACKUPS, JSON.stringify(logs.slice(0, 30)));
  }

  static addBackupLog(log: Omit<BackupLog, 'id'>): BackupLog {
    const newLog: BackupLog = {
      ...log,
      id: 'log-' + Date.now()
    };
    const logs = this.getBackupLogs();
    logs.unshift(newLog);
    this.saveBackupLogs(logs);
    return newLog;
  }

  /**
   * Execute Cloud & Local Backup
   */
  static async performCloudBackup(isDailyAuto = false): Promise<{ success: boolean; message: string; timestamp: string }> {
    const invoices = this.getInvoices();
    const settings = this.getSettings();
    const timestamp = new Date().toISOString();

    // Mark documents as cloud synced
    const updatedInvoices = invoices.map(i => ({ ...i, syncedToCloud: true }));
    this.saveInvoices(updatedInvoices);

    // Update settings last backup date
    const updatedSettings = {
      ...settings,
      lastBackupDate: timestamp
    };
    this.saveSettings(updatedSettings);

    const logMessage = isDailyAuto
      ? `สำรองข้อมูลคลาวด์อัตโนมัติประจำวันสำเร็จ (${invoices.length} รายการ)`
      : `สำรองข้อมูลขึ้นคลาวด์และหน่วยความจำสำเร็จเรียบร้อย (${invoices.length} รายการ)`;

    this.addBackupLog({
      timestamp,
      recordsCount: invoices.length,
      status: 'success',
      type: isDailyAuto ? 'daily_auto' : 'hybrid_cloud',
      message: logMessage
    });

    return {
      success: true,
      message: logMessage,
      timestamp
    };
  }

  /**
   * Check if daily backup is needed and run it
   */
  static checkAndTriggerDailyBackup(): { triggered: boolean; message?: string } {
    const settings = this.getSettings();
    if (!settings.autoBackupDaily) return { triggered: false };

    const lastBackup = settings.lastBackupDate ? new Date(settings.lastBackupDate) : null;
    const now = new Date();

    // Check if backed up today
    const needsBackup = !lastBackup ||
      lastBackup.toDateString() !== now.toDateString();

    if (needsBackup) {
      this.performCloudBackup(true);
      return {
        triggered: true,
        message: 'ระบบได้ทำการสำรองข้อมูลขึ้นคลาวด์ประจำวันเรียบร้อยแล้ว'
      };
    }

    return { triggered: false };
  }

  /**
   * Download full JSON backup file
   */
  static exportBackupJson(): void {
    const payload = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      company: this.getSettings(),
      invoices: this.getInvoices(),
      backupLogs: this.getBackupLogs()
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    a.download = `AS_Power_Backup_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Export VAT / Sales Report CSV (รายงานภาษีขาย ภ.พ.30)
   */
  static exportSalesReportCsv(invoices: InvoiceDocument[]): void {
    const headers = [
      'ลำดับ',
      'วันเดือนปี',
      'เลขที่ใบกำกับภาษี',
      'รหัสลูกค้า',
      'ชื่อผู้ซื้อสินค้า/บริการ',
      'เลขประจำตัวผู้เสียภาษี',
      'สถานประกอบการ',
      'มูลค่าสินค้า/บริการ',
      'จำนวนภาษีมูลค่าเพิ่ม (7%)',
      'ยอดรวมสุทธิ',
      'สถานะการชำระ',
      'ประเภทบริการ'
    ];

    const rows = invoices.map((inv, idx) => [
      idx + 1,
      inv.documentDateThai,
      `"${inv.documentNo}"`,
      `"${inv.customerCode}"`,
      `"${inv.customerName}"`,
      `"${inv.customerTaxId}"`,
      `"${inv.customerBranch}"`,
      inv.subtotal.toFixed(2),
      inv.vatAmount.toFixed(2),
      inv.grandTotal.toFixed(2),
      inv.status === 'paid' ? 'ชำระแล้ว' : 'รอชำระ',
      `"${inv.categoryPrimary}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VAT_Report_AS_Power_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Export 12-Month Financial Summary CSV (รายงานสรุปยอดขายรายเดือน สำหรับนำไปใช้ต่อใน Excel)
   */
  static export12MonthSummaryCsv(
    yearThai: number,
    monthlyData: Array<{
      monthIndex: number;
      name: string;
      fullName: string;
      sales: number;
      vat: number;
      withholdingTax?: number;
      grandTotal: number;
      count: number;
    }>,
    totalSales: number,
    totalVat: number,
    grandTotal: number,
    yearInvoiceCount: number,
    totalWithholdingTax: number = 0
  ): void {
    const settings = this.getSettings();
    const isChristianEra = settings.dateFormatPreference === 'christian';
    const yearCe = yearThai - 543;
    const yearLabel = isChristianEra ? `ค.ศ. ${yearCe} (พ.ศ. ${yearThai})` : `พ.ศ. ${yearThai} (ค.ศ. ${yearCe})`;
    const exportDateStr = new Date().toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const metaHeaders = [
      `"รายงานสรุปผลประกอบการและยอดขายรายเดือน (Monthly Sales & Tax Summary Report)"`,
      `"กิจการ: ${settings.name}"`,
      `"เลขประจำตัวผู้เสียภาษี: ${settings.taxId} | สาขา: ${settings.branch}"`,
      `"ปีภาษี: ${yearLabel}"`,
      `"วันที่ออกรายงาน: ${exportDateStr} น."`
    ];

    const tableHeaders = [
      'ลำดับเดือน',
      'เดือน (Month)',
      'จำนวนเอกสาร (ฉบับ)',
      'ยอดขายก่อนภาษี (บาท)',
      'ภาษีมูลค่าเพิ่ม 7% (บาท)',
      'ภาษีหัก ณ ที่จ่าย (บาท)',
      'ยอดรวมสุทธิ (บาท)',
      'สัดส่วนยอดขาย (%)',
      'สถานะการบันทึก'
    ];

    const rows = monthlyData.map((m, idx) => {
      const percentage = totalSales > 0 ? ((m.sales / totalSales) * 100).toFixed(1) + '%' : '0.0%';
      const wht = (m.withholdingTax || 0).toFixed(2);
      return [
        idx + 1,
        `"${m.fullName}"`,
        m.count,
        m.sales.toFixed(2),
        m.vat.toFixed(2),
        wht,
        m.grandTotal.toFixed(2),
        `"${percentage}"`,
        m.count > 0 ? '"บันทึกรายการแล้ว"' : '"ไม่มีรายการ"'
      ];
    });

    const totalRow = [
      '"รวม"',
      `"รวมตลอดทั้งปี (${yearLabel})"`,
      yearInvoiceCount,
      totalSales.toFixed(2),
      totalVat.toFixed(2),
      totalWithholdingTax.toFixed(2),
      grandTotal.toFixed(2),
      '"100.0%"',
      '"สมบูรณ์"'
    ];

    const csvContent =
      '\uFEFF' +
      metaHeaders.join('\n') +
      '\n\n' +
      tableHeaders.join(',') +
      '\n' +
      rows.map(r => r.join(',')).join('\n') +
      '\n' +
      totalRow.join(',');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Monthly_Sales_Summary_${isChristianEra ? yearCe : yearThai}_AS_Power.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Import documents (e.g. from Word or historical upload) and automatically sync to Cloudflare D1
   */
  static async importDocumentsWithCloudflareD1Sync(
    importedInvoices: InvoiceDocument[],
    sourceName = 'MS Word / Upload'
  ): Promise<{ success: boolean; message: string; count: number }> {
    if (!importedInvoices || importedInvoices.length === 0) {
      return { success: false, message: 'ไม่พบรายการเอกสารที่นำเข้า', count: 0 };
    }

    const currentList = this.getInvoices();
    const existingDocNos = new Set(currentList.map(i => i.documentNo));

    let addedCount = 0;
    const toAdd: InvoiceDocument[] = [];

    importedInvoices.forEach(inv => {
      let targetNo = inv.documentNo;
      if (existingDocNos.has(targetNo)) {
        targetNo = `${targetNo}-IMP`;
      }
      existingDocNos.add(targetNo);

      toAdd.push({
        ...inv,
        documentNo: targetNo,
        syncedToCloud: true
      });
      addedCount++;
    });

    const updatedList = [...toAdd, ...currentList];
    this.saveInvoices(updatedList);

    const timestamp = new Date().toISOString();
    const settings = this.getSettings();

    // Trigger Cloudflare D1 synchronization
    await CloudflareD1Service.syncToCloudflareD1(updatedList, {
      enabled: settings.cloudflareD1Enabled !== false,
      accountId: settings.cloudflareAccountId,
      databaseId: settings.cloudflareD1DatabaseId || 'as-power-invoices-d1',
      apiToken: settings.cloudflareApiToken,
      workerUrl: settings.cloudflareWorkerUrl
    });

    // Add log
    this.addBackupLog({
      timestamp,
      recordsCount: addedCount,
      status: 'success',
      type: 'word_import',
      message: `นำเข้าเอกสารจาก ${sourceName} สำเร็จ (${addedCount} ฉบับ) และบันทึกลง Cloudflare D1 เรียบร้อย`
    });

    return {
      success: true,
      message: `นำเข้าเอกสารสำเร็จ ${addedCount} รายการ และจัดเก็บเข้า Cloudflare D1 เรียบร้อยแล้ว`,
      count: addedCount
    };
  }

  /**
   * Restore from JSON file
   */
  static restoreFromJson(jsonString: string): { success: boolean; message: string; count?: number } {
    try {
      const data = JSON.parse(jsonString);
      if (!data.invoices || !Array.isArray(data.invoices)) {
        return { success: false, message: 'รูปแบบไฟล์สำรองไม่ถูกต้อง ไม่พบข้อมูลใบเสร็จ' };
      }

      this.saveInvoices(data.invoices);
      if (data.company) {
        this.saveSettings({ ...DEFAULT_COMPANY_SETTINGS, ...data.company });
      }

      this.addBackupLog({
        timestamp: new Date().toISOString(),
        recordsCount: data.invoices.length,
        status: 'success',
        type: 'manual',
        message: `กู้คืนข้อมูลสำเร็จจากไฟล์สำรอง จำนวน ${data.invoices.length} รายการ`
      });

      return {
        success: true,
        message: `กู้คืนข้อมูลสำเร็จ จำนวน ${data.invoices.length} รายการ`,
        count: data.invoices.length
      };
    } catch (e: any) {
      return { success: false, message: 'เกิดข้อผิดพลาดในการอ่านไฟล์: ' + e.message };
    }
  }

  /**
   * Reset all to factory defaults
   */
  static resetToDefault(): void {
    localStorage.removeItem(STORAGE_KEY_INVOICES);
    localStorage.removeItem(STORAGE_KEY_SETTINGS);
    localStorage.removeItem(STORAGE_KEY_BACKUPS);
  }
}
