import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Settings, UploadCloud, Image as ImageIcon, WifiOff, Loader2, FileSpreadsheet, History as HistoryIcon, X, CheckCircle, AlertCircle, Trash2, Plus, Clock } from 'lucide-react';
import SettingsModal from './components/SettingsModal';
import ResultDisplay from './components/ResultDisplay';
import HistoryPanel from './components/HistoryPanel';
import { extractTextFromImage } from './services/geminiService';
import { AppSettings, OcrResult, ProcessingStatus, HistoryItem, BatchItem } from './types';

function App() {
  // --- State: Settings ---
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('gemini-ocr-settings');
    return saved ? JSON.parse(saved) : { apiKey: process.env.API_KEY || '', baseUrl: '' };
  });
  
  // --- State: History ---
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // --- State: Batch Processing ---
  const [queue, setQueue] = useState<BatchItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  
  // History Item View Mode (Overlays the batch view)
  const [viewingHistoryItem, setViewingHistoryItem] = useState<BatchItem | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Effects: Persistence ---
  useEffect(() => {
    localStorage.setItem('gemini-ocr-settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    const loadHistory = async () => {
      await new Promise(resolve => setTimeout(resolve, 600)); 
      try {
        const saved = localStorage.getItem('gemini-ocr-history');
        if (saved) setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load history", e);
      } finally {
        setIsHistoryLoading(false);
      }
    };
    loadHistory();
  }, []);

  useEffect(() => {
    if (isHistoryLoading) return;
    try {
      localStorage.setItem('gemini-ocr-history', JSON.stringify(history));
    } catch (e) {
      if (history.length > 1) {
        const reduced = history.slice(0, 5);
        setHistory(reduced);
      }
    }
  }, [history, isHistoryLoading]);

  // --- Effects: Batch Processing Queue ---
  useEffect(() => {
    const processNext = async () => {
      // Check if any item is currently processing
      if (queue.some(i => i.status === ProcessingStatus.PROCESSING)) return;
      
      // Find next IDLE item
      const nextItem = queue.find(i => i.status === ProcessingStatus.IDLE);
      if (!nextItem || !nextItem.file) return;

      // Mark as PROCESSING
      setQueue(prev => prev.map(i => i.id === nextItem.id ? { ...i, status: ProcessingStatus.PROCESSING } : i));

      try {
        const result = await extractTextFromImage(nextItem.file, settings);
        
        // Update Queue with SUCCESS
        setQueue(prev => prev.map(i => i.id === nextItem.id ? { 
          ...i, 
          status: ProcessingStatus.SUCCESS, 
          result 
        } : i));

        // Add to History
        addToHistory(nextItem.file, result);

      } catch (error) {
        console.error("Processing failed", error);
        // Update Queue with LOCAL_FALLBACK (Network Interruption / Error)
        setQueue(prev => prev.map(i => i.id === nextItem.id ? { 
          ...i, 
          status: ProcessingStatus.LOCAL_FALLBACK,
          error: "Processing failed"
        } : i));
      }
    };

    processNext();
  }, [queue, settings]);

  // --- Helpers ---
  const blobToDataURL = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const addToHistory = async (file: File, resultData: OcrResult) => {
    try {
      const base64Image = await blobToDataURL(file);
      const newItem: HistoryItem = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        imageData: base64Image,
        result: resultData,
        fileName: file.name
      };
      setHistory(prev => [newItem, ...prev].slice(0, 20));
    } catch (e) {
      console.error("Failed to add history", e);
    }
  };

  // --- Handlers ---
  const handleFiles = useCallback((files: FileList | File[]) => {
    const newItems: BatchItem[] = [];
    
    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) return;
      
      newItems.push({
        id: crypto.randomUUID(),
        file: file,
        fileName: file.name,
        previewUrl: URL.createObjectURL(file),
        status: ProcessingStatus.IDLE,
        timestamp: Date.now()
      });
    });

    if (newItems.length > 0) {
      setViewingHistoryItem(null); // Exit history view
      setQueue(prev => [...prev, ...newItems]);
      // If nothing selected, select the first new item
      if (!selectedId) {
        setSelectedId(newItems[0].id);
      }
    }
  }, [selectedId]);

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
  };

  const removeFromQueue = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setQueue(prev => {
      const newQ = prev.filter(i => i.id !== id);
      // If we removed the selected item, select another or none
      if (id === selectedId) {
        setSelectedId(newQ.length > 0 ? newQ[0].id : null);
      }
      return newQ;
    });
  };

  const handleHistorySelect = (item: HistoryItem) => {
    // Convert HistoryItem to BatchItem format for display
    const viewItem: BatchItem = {
      id: item.id,
      fileName: item.fileName,
      previewUrl: item.imageData,
      status: ProcessingStatus.SUCCESS,
      result: item.result,
      timestamp: item.timestamp
    };
    setViewingHistoryItem(viewItem);
    setIsHistoryOpen(false);
  };

  const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setHistory(prev => prev.filter(item => item.id !== id));
    // If viewing this item, clear view
    if (viewingHistoryItem?.id === id) setViewingHistoryItem(null);
  };

  // --- Render Logic ---
  const activeItem = viewingHistoryItem || queue.find(i => i.id === selectedId);

  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-900 relative">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center shadow-sm z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg text-white">
             <ImageIcon size={20} />
          </div>
          <h1 className="text-xl font-bold bg-gradient-to-r from-blue-700 to-blue-500 bg-clip-text text-transparent">
            Gemini Vision OCR
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsHistoryOpen(true)}
            className="p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-all flex items-center gap-2"
            title="History"
          >
            <HistoryIcon size={22} />
          </button>
          <div className="w-px h-6 bg-slate-200 mx-1"></div>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-all"
            title="Settings"
          >
            <Settings size={22} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden p-4 sm:p-6">
        <div className="max-w-7xl mx-auto h-full flex flex-col lg:flex-row gap-6">
          
          {/* Left Panel: Upload & Queue */}
          <div className="flex-1 lg:max-w-md flex flex-col gap-4 h-full min-h-[300px]">
            
            {/* Drop Zone (Collapsible if queue exists) */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`
                relative rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center
                ${isDragging ? 'border-blue-500 bg-blue-50/50' : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50'}
                ${queue.length > 0 ? 'h-32 shrink-0' : 'flex-1'}
              `}
            >
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                multiple
                onChange={(e) => e.target.files && handleFiles(e.target.files)}
              />
              <div className="text-center">
                {queue.length > 0 ? (
                  <div className="flex flex-col items-center">
                    <Plus size={24} className="text-blue-500 mb-1" />
                    <span className="text-sm font-medium text-slate-600">Add more images</span>
                  </div>
                ) : (
                  <>
                    <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce-subtle">
                      <UploadCloud size={32} />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-700">Batch Upload</h3>
                    <p className="text-slate-500 text-sm mt-1">Drag & drop multiple images here</p>
                  </>
                )}
              </div>
            </div>

            {/* Queue List */}
            {queue.length > 0 && (
              <div className="flex-1 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col shadow-sm">
                <div className="p-3 border-b border-slate-100 bg-slate-50 font-medium text-slate-600 text-sm flex justify-between items-center">
                   <span>Processing Queue ({queue.length})</span>
                   <button 
                      onClick={() => { if(window.confirm('Clear all?')) { setQueue([]); setSelectedId(null); } }}
                      className="text-xs text-red-500 hover:underline"
                   >
                     Clear All
                   </button>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                   {queue.map(item => (
                     <div 
                       key={item.id}
                       onClick={() => {
                         setViewingHistoryItem(null);
                         setSelectedId(item.id);
                       }}
                       className={`
                         flex items-center gap-3 p-2 rounded-lg border transition-all cursor-pointer relative group
                         ${(selectedId === item.id && !viewingHistoryItem) 
                            ? 'bg-blue-50 border-blue-400 shadow-sm' 
                            : 'bg-white border-slate-200 hover:border-blue-200'
                         }
                       `}
                     >
                        <div className="w-12 h-12 bg-slate-100 rounded overflow-hidden shrink-0 border border-slate-100">
                          <img src={item.previewUrl} className="w-full h-full object-cover" alt="" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-slate-700 truncate" title={item.fileName}>
                            {item.fileName}
                          </div>
                          <div className="text-xs mt-1 flex items-center gap-1.5">
                             {item.status === ProcessingStatus.IDLE && (
                               <span className="text-slate-400 flex items-center gap-1"><Clock size={12}/> Pending</span>
                             )}
                             {item.status === ProcessingStatus.PROCESSING && (
                               <span className="text-blue-600 flex items-center gap-1"><Loader2 size={12} className="animate-spin"/> Processing...</span>
                             )}
                             {item.status === ProcessingStatus.SUCCESS && (
                               <span className="text-green-600 flex items-center gap-1"><CheckCircle size={12}/> Done</span>
                             )}
                             {(item.status === ProcessingStatus.LOCAL_FALLBACK || item.status === ProcessingStatus.ERROR) && (
                               <span className="text-amber-600 flex items-center gap-1"><WifiOff size={12}/> Local Fallback</span>
                             )}
                          </div>
                        </div>
                        <button 
                          onClick={(e) => removeFromQueue(item.id, e)}
                          className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <X size={16} />
                        </button>
                     </div>
                   ))}
                </div>
              </div>
            )}
            
            {/* Empty State Helper Text */}
            {queue.length === 0 && (
               <div className="p-4 bg-slate-100/50 rounded-xl border border-dashed border-slate-200 text-center text-slate-400 text-sm">
                  Processed files will appear here
               </div>
            )}
          </div>

          {/* Right Panel: Results & Preview */}
          <div className="flex-1 h-full min-h-[400px] flex flex-col">
             {activeItem ? (
                <div className="h-full flex flex-col gap-4">
                  {/* Active Item Preview Header */}
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between shrink-0">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-10 h-10 bg-slate-100 rounded-lg overflow-hidden shrink-0 border border-slate-200">
                           <img src={activeItem.previewUrl} className="w-full h-full object-cover" alt="Active" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-slate-800 truncate text-sm">{activeItem.fileName}</h3>
                          {viewingHistoryItem && (
                            <span className="inline-block text-[10px] bg-amber-100 text-amber-800 px-1.5 rounded">History View</span>
                          )}
                        </div>
                      </div>
                      
                      {/* Status Message Display for Active Item */}
                      {activeItem.status === ProcessingStatus.LOCAL_FALLBACK && (
                         <div className="flex items-center gap-2 text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg text-xs font-medium border border-amber-100">
                           <WifiOff size={14} />
                           <span>网络中断，正在使用本地资源 (Network interrupted)</span>
                         </div>
                      )}
                  </div>

                  <div className="flex-1 min-h-0">
                     {activeItem.status === ProcessingStatus.SUCCESS || activeItem.status === ProcessingStatus.LOCAL_FALLBACK ? (
                       activeItem.result ? (
                         <ResultDisplay result={activeItem.result} imageUrl={activeItem.previewUrl} />
                       ) : (
                         // Fallback UI if result is missing despite status
                         <div className="h-full bg-white rounded-xl border border-slate-200 flex items-center justify-center text-slate-400">
                            No data available
                         </div>
                       )
                     ) : (
                       // Loading / Pending State for Right Panel
                       <div className="h-full bg-white rounded-xl border border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-4">
                          {activeItem.status === ProcessingStatus.PROCESSING ? (
                             <>
                               <Loader2 size={40} className="animate-spin text-blue-500" />
                               <p className="animate-pulse">Analyzing image...</p>
                             </>
                          ) : (
                             <>
                               <Clock size={40} className="opacity-20" />
                               <p>Waiting in queue...</p>
                             </>
                          )}
                       </div>
                     )}
                  </div>
                </div>
             ) : (
               <div className="h-full bg-slate-100/50 rounded-2xl border-2 border-dashed border-slate-200 flex items-center justify-center text-slate-400">
                 <div className="text-center">
                   <FileSpreadsheet size={48} className="mx-auto mb-2 opacity-50" />
                   <p>Select or upload an image to view results</p>
                 </div>
               </div>
             )}
          </div>

        </div>
      </main>

      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)}
        currentSettings={settings}
        onSave={setSettings}
      />
      
      <HistoryPanel 
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        isLoading={isHistoryLoading}
        onSelect={handleHistorySelect}
        onDelete={deleteHistoryItem}
        onClear={() => { if(window.confirm("Clear all history?")) setHistory([]); }}
      />
    </div>
  );
}

export default App;