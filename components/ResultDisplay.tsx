import React, { useState, useEffect, useMemo } from 'react';
import { OcrResult } from '../types';
import { Copy, FileSpreadsheet, Check, Table as TableIcon, FileText, ArrowUpDown, ArrowUp, ArrowDown, FileJson, Image as ImageIcon, RotateCw, RotateCcw } from 'lucide-react';

interface ResultDisplayProps {
  result: OcrResult;
  imageUrl?: string;
}

const ResultDisplay: React.FC<ResultDisplayProps> = ({ result, imageUrl }) => {
  const [copied, setCopied] = useState(false);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const [rotation, setRotation] = useState(0);
  
  const hasTables = Boolean(result.tables && result.tables.length > 0);
  
  // Initialize state based on content to avoid flash. 
  const [activeTab, setActiveTab] = useState<'table' | 'markdown' | 'image'>(() => 
    hasTables ? 'table' : 'markdown'
  );

  // Sync tab state if the result object changes while mounted
  useEffect(() => {
    setActiveTab(hasTables ? 'table' : 'markdown');
    setSortConfig(null); // Reset sort when result changes
    setRotation(0); // Reset rotation when result/image changes
  }, [result, hasTables, imageUrl]);

  // Memoize sorted data to avoid recalculation on every render and for use in export
  const sortedTables = useMemo(() => {
    if (!hasTables) return [];
    
    const data = [...result.tables];
    
    if (sortConfig) {
      data.sort((a, b) => {
        const key = sortConfig.key;
        const aVal = a[key] !== undefined && a[key] !== null ? String(a[key]) : '';
        const bVal = b[key] !== undefined && b[key] !== null ? String(b[key]) : '';

        // Use localeCompare with numeric option for smart sorting (e.g. "Item 2" before "Item 10")
        const comparison = aVal.localeCompare(bVal, undefined, { numeric: true, sensitivity: 'base' });

        return sortConfig.direction === 'asc' ? comparison : -comparison;
      });
    }
    
    return data;
  }, [result.tables, hasTables, sortConfig]);

  const handleSort = (key: string) => {
    setSortConfig((current) => {
      if (current?.key === key && current.direction === 'asc') {
        return { key, direction: 'desc' };
      }
      return { key, direction: 'asc' };
    });
  };

  const handleCopy = () => {
    // Always copy markdown as it contains the comprehensive text
    navigator.clipboard.writeText(result.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportExcel = () => {
    let csvContent = "";
    // Byte Order Mark for Excel UTF-8 compatibility
    const bom = "\uFEFF"; 

    if (hasTables) {
      // Use sorted data for export so it matches view
      const dataToExport = sortedTables;
      const allKeys = Array.from(new Set(result.tables.flatMap(Object.keys)));
      
      csvContent += allKeys.join(",") + "\r\n";
      
      dataToExport.forEach(row => {
        const rowStr = allKeys.map(key => {
          const val = row[key] !== undefined ? row[key] : "";
          // Escape double quotes by doubling them, then wrap in quotes
          const escapedVal = String(val).replace(/"/g, '""');
          return `"${escapedVal}"`; 
        }).join(",");
        csvContent += rowStr + "\r\n";
      });
    } else {
      // Fallback: just put the markdown text in one column
      csvContent = "Content\r\n" + `"${result.markdown.replace(/"/g, '""')}"`;
    }

    const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `ocr_result_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJSON = () => {
    const dataToExport = hasTables ? sortedTables : [{ Content: result.markdown }];
    const jsonContent = JSON.stringify(dataToExport, null, 2);
    
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `ocr_result_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderTable = () => {
    if (!hasTables) return null;

    const allKeys = Array.from(new Set(result.tables.flatMap(Object.keys)));

    return (
      <div className="border border-slate-200 rounded-lg overflow-hidden h-full flex flex-col bg-white shadow-inner">
        <div className="overflow-auto flex-1 custom-scrollbar">
          <table className="min-w-full text-sm text-left border-collapse">
            <thead className="bg-slate-50 text-slate-700 font-semibold sticky top-0 z-10 shadow-sm ring-1 ring-slate-900/5">
              <tr>
                <th className="px-4 py-3 bg-slate-50 border-b border-slate-200 w-12 text-center text-slate-400 font-normal select-none">#</th>
                {allKeys.map((header) => (
                  <th 
                    key={header} 
                    onClick={() => handleSort(header)}
                    className="px-4 py-3 bg-slate-50 border-b border-slate-200 whitespace-nowrap min-w-[120px] cursor-pointer hover:bg-slate-100 transition-colors group select-none"
                    title={`Sort by ${header}`}
                  >
                    <div className="flex items-center gap-1.5">
                      {header}
                      <span className="text-slate-400 shrink-0">
                        {sortConfig?.key === header ? (
                          sortConfig.direction === 'asc' ? <ArrowUp size={14} className="text-blue-600" /> : <ArrowDown size={14} className="text-blue-600" />
                        ) : (
                          <ArrowUpDown size={14} className="opacity-0 group-hover:opacity-50 transition-opacity" />
                        )}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {sortedTables.map((row, i) => (
                <tr key={i} className="hover:bg-blue-50/30 transition-colors group">
                  <td className="px-4 py-3 text-slate-400 text-xs text-center border-r border-slate-100 select-none bg-slate-50/30">
                    {i + 1}
                  </td>
                  {allKeys.map((key) => (
                    <td 
                      key={`${i}-${key}`} 
                      className="px-4 py-3 text-slate-700 border-r border-slate-100 last:border-r-0 align-top"
                    >
                      {row[key] !== undefined && row[key] !== null && row[key] !== '' ? (
                         <span className="break-words">{String(row[key])}</span>
                      ) : (
                        <span className="text-slate-300 select-none">-</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bg-slate-50 p-2 text-xs text-slate-500 border-t border-slate-200 flex justify-between items-center px-4 shrink-0">
          <span>{sortedTables.length} rows</span>
          <span>{allKeys.length} columns</span>
        </div>
      </div>
    );
  };

  const renderImageTab = () => {
    if (!imageUrl) return null;
    return (
      <div className="absolute inset-0 flex flex-col bg-slate-100">
          <div className="flex items-center justify-center gap-4 p-2 bg-white border-b border-slate-200 shrink-0 z-10 shadow-sm">
              <button 
                onClick={() => setRotation(r => r - 90)} 
                className="p-2 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-colors"
                title="Rotate Left"
              >
                  <RotateCcw size={18} />
              </button>
              <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 rounded text-xs font-mono text-slate-500 border border-slate-200 min-w-[60px] justify-center">
                 <span>{(rotation % 360 + 360) % 360}°</span>
              </div>
              <button 
                onClick={() => setRotation(r => r + 90)} 
                className="p-2 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-colors"
                title="Rotate Right"
              >
                  <RotateCw size={18} />
              </button>
          </div>
          <div className="flex-1 overflow-auto flex items-center justify-center p-8 bg-slate-100/50">
             <img 
                src={imageUrl} 
                alt="Source"
                style={{ 
                    transform: `rotate(${rotation}deg)`, 
                    transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    maxWidth: rotation % 180 === 0 ? '100%' : 'none',
                    maxHeight: rotation % 180 === 0 ? '100%' : 'none'
                }}
                className="shadow-xl rounded-lg bg-white"
             />
          </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Header Section */}
      <div className="flex flex-col border-b border-slate-200 bg-slate-50/50 shrink-0">
        <div className="flex items-center justify-between p-4 pb-2">
          <h3 className="font-semibold text-slate-700 flex items-center gap-2">
            识别结果 <span className="text-slate-400 font-normal text-xs">| Result</span>
          </h3>
          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all border ${
                copied 
                  ? 'bg-green-50 text-green-700 border-green-200' 
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50 hover:border-slate-400'
              }`}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? '已复制' : '复制文本'}
            </button>
            
            <button
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-all shadow-sm active:scale-95"
            >
              <FileSpreadsheet size={14} />
              导出 Excel
            </button>

            <button
              onClick={handleExportJSON}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-md hover:bg-amber-700 transition-all shadow-sm active:scale-95"
            >
              <FileJson size={14} />
              导出 JSON
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex px-4 gap-6 mt-1 overflow-x-auto no-scrollbar">
          {hasTables && (
            <button
              onClick={() => setActiveTab('table')}
              className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-all px-1 whitespace-nowrap ${
                activeTab === 'table' 
                  ? 'text-blue-600 border-blue-600' 
                  : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <TableIcon size={16} /> 表格数据 (Table)
            </button>
          )}
          
          <button
            onClick={() => setActiveTab('markdown')}
            className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-all px-1 whitespace-nowrap ${
              activeTab === 'markdown' 
                ? 'text-blue-600 border-blue-600' 
                : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <FileText size={16} /> 原始文本 (Text)
          </button>

          {imageUrl && (
            <button
              onClick={() => setActiveTab('image')}
              className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-all px-1 whitespace-nowrap ${
                activeTab === 'image' 
                  ? 'text-blue-600 border-blue-600' 
                  : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <ImageIcon size={16} /> 原图 (Image)
            </button>
          )}
        </div>
      </div>
      
      {/* Content Area */}
      <div className="flex-1 overflow-hidden relative bg-white">
        {activeTab === 'image' && renderImageTab()}
        
        {activeTab === 'table' && hasTables && (
          <div className="absolute inset-0 p-4 bg-slate-50/30">
             {renderTable()}
          </div>
        )}
        
        {activeTab === 'markdown' && (
          <div className="absolute inset-0 overflow-y-auto p-4 custom-scrollbar">
            <div className="max-w-none prose prose-sm prose-slate">
              <pre className="whitespace-pre-wrap text-sm text-slate-700 font-mono bg-slate-50 p-6 rounded-xl border border-slate-200 shadow-sm leading-relaxed">
                {result.markdown}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ResultDisplay;