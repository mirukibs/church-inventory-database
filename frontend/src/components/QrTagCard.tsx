import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer } from 'lucide-react';

interface QrTagCardProps {
  assetNumber: string;
  assetTag: string | null;
  equipmentName: string;
  departmentName: string | null;
}

export function QrTagCard({
  assetNumber,
  assetTag,
  equipmentName,
  departmentName,
}: QrTagCardProps) {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    const payload = JSON.stringify({
      assetNumber,
      assetTag: assetTag ?? undefined,
      name: equipmentName,
    });
    QRCode.toDataURL(payload, { width: 160, margin: 1 }).then(setQrUrl).catch(() => setQrUrl(''));
  }, [assetNumber, assetTag, equipmentName]);

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=420,height=320');
    if (!win) return;
    win.document.write(`
      <html>
        <head><title>Asset Tag - ${assetNumber}</title></head>
        <body style="font-family: sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; margin:0;">
          <div style="border:2px solid #0f172a; border-radius:12px; padding:16px; display:flex; gap:16px; align-items:center;">
            <img src="${qrUrl}" width="110" height="110" />
            <div>
              <div style="font-size:11px; color:#475569; text-transform:uppercase; font-weight:700;">Church Asset Tag</div>
              <div style="font-size:20px; font-weight:800; color:#0f172a; margin:4px 0;">${assetNumber}</div>
              <div style="font-size:13px; font-weight:600; color:#1e293b;">${equipmentName}</div>
              <div style="font-size:11px; color:#64748b; margin-top:4px;">${departmentName ?? 'General Custody'}${assetTag ? ` • Tag: ${assetTag}` : ''}</div>
            </div>
          </div>
          <script>window.onload = () => { window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="flex items-center gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
      {qrUrl ? (
        <img
          src={qrUrl}
          alt={`QR code for ${assetNumber}`}
          className="w-20 h-20 rounded-lg border border-slate-200 bg-white p-1"
        />
      ) : (
        <div className="w-20 h-20 rounded-lg bg-slate-200 animate-pulse" />
      )}
      <div className="flex-1 min-w-0">
        <div className="text-[11px] uppercase tracking-wider font-semibold text-indigo-600">
          Physical Asset QR Label
        </div>
        <div className="text-base font-bold text-slate-900 font-mono">{assetNumber}</div>
        <div className="text-xs text-slate-600 truncate">
          {assetTag ? `Physical Tag: ${assetTag}` : 'Physical tag not assigned yet'}
        </div>
        <button
          type="button"
          onClick={handlePrint}
          className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <Printer className="h-3.5 w-3.5" />
          Print Asset Label
        </button>
      </div>
    </div>
  );
}

