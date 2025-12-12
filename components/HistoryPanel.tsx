import React from 'react';
import { HistoryItem } from '../types';
import { X, Trash2, Clock, Calendar, FileText, Table } from 'lucide-react';

interface HistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  history: HistoryItem[];
  isLoading?: boolean;
  onSelect: (item: HistoryItem) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onClear: () => void;
}

const HistoryPanel: React.FC<HistoryPanelProps> = ({ 
  isOpen, 
  onClose, 
  history, 
  isLoading = false,
  onSelect, 
  onDelete,
  onClear
}) => {
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Panel */}
      <div 
        className={`fixed inset-y-0 right-0 w-full sm:w-80 bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Clock size={20} className="text-blue-600" />
            History
          </h2>
          <div className="flex items-center gap-2">
            {history.length > 0 && !isLoading && (
              <button 
                onClick={onClear}
                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                title="Clear All History"
              >
                <Trash2 size={18} />
              </button>
            )}
            <button 
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-full transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
          {isLoading ? (
            // Skeleton Loader
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl p-3 flex gap-3 animate-pulse">
                <div className="w-16 h-16 bg-slate-200 rounded-lg shrink-0" />
                <div className="flex-1 min-w-0 py-1 space-y-2">
                  <div className="h-3 bg-slate-200 rounded w-1/3" />
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="flex gap-2 pt-1">
                    <div className="h-4 w-10 bg-slate-200 rounded" />
                    <div className="h-4 w-10 bg-slate-200 rounded" />
                  </div>
                </div>
              </div>
            ))
          ) : history.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-3">
              <Calendar size={48} className="opacity-20" />
              <p className="text-sm">No history yet</p>
            </div>
          ) : (
            history.map((item) => (
              <div 
                key={item.id}
                onClick={() => onSelect(item)}
                className="group relative bg-white border border-slate-200 rounded-xl p-3 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer overflow-hidden"
              >
                <div className="flex gap-3">
                  {/* Thumbnail */}
                  <div className="w-16 h-16 shrink-0 bg-slate-100 rounded-lg overflow-hidden border border-slate-100">
                    <img 
                      src={item.imageData} 
                      alt="Thumbnail" 
                      className="w-full h-full object-cover"
                    />
                  </div>
                  
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-400 font-medium mb-1">
                      {formatDate(item.timestamp)}
                    </p>
                    <h4 className="text-sm font-semibold text-slate-700 truncate mb-2" title={item.fileName}>
                      {item.fileName}
                    </h4>
                    
                    <div className="flex gap-2">
                      {item.result.tables && item.result.tables.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-green-50 text-green-700 text-[10px] font-medium rounded border border-green-100">
                          <Table size={10} /> Table
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-medium rounded border border-blue-100">
                        <FileText size={10} /> Text
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delete Button (visible on hover) */}
                <button
                  onClick={(e) => onDelete(item.id, e)}
                  className="absolute top-2 right-2 p-1.5 bg-white/90 text-slate-400 hover:text-red-600 rounded-full shadow-sm opacity-0 group-hover:opacity-100 transition-opacity border border-slate-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
};

export default HistoryPanel;