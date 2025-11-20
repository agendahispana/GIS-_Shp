import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Search, Download, Edit2, Save, Type, Hash, ToggleLeft } from 'lucide-react';
import { GeoJsonFeatureCollection, GeoJsonFeature } from '../types';

interface AttributeTableProps {
  data: GeoJsonFeatureCollection;
  onUpdateData: (data: GeoJsonFeatureCollection) => void;
}

interface EditingCell {
  rowId: number; // We use the index in the full data array as ID
  key: string;
}

export const AttributeTable: React.FC<AttributeTableProps> = ({ data, onUpdateData }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [isEdited, setIsEdited] = useState(false);
  const editInputRef = useRef<HTMLInputElement>(null);
  const rowsPerPage = 10;

  // Extract all unique keys and infer their types (string, number, boolean)
  const { columns, columnTypes } = useMemo(() => {
    if (!data.features.length) return { columns: [], columnTypes: {} };
    
    const types: Record<string, 'string' | 'number' | 'boolean'> = {};
    const keys = new Set<string>();
    
    // Scan up to 200 rows for better type coverage
    const sample = data.features.slice(0, 200);
    
    sample.forEach(f => {
      Object.entries(f.properties).forEach(([k, v]) => {
        keys.add(k);
        
        // Infer type if valid value is found
        if (v !== null && v !== undefined) {
           const t = typeof v;
           // If we previously saw a number but now see a string, promote to string (handling messy data)
           if (types[k] === 'number' && t === 'string') {
             types[k] = 'string';
           } else if (!types[k]) {
             if (t === 'string' || t === 'number' || t === 'boolean') {
               types[k] = t;
             } else {
               types[k] = 'string'; // Default for objects/arrays
             }
           }
        }
      });
    });

    // Default any undetermined to string
    keys.forEach(k => {
        if (!types[k]) types[k] = 'string';
    });

    return { 
      columns: Array.from(keys).sort(), 
      columnTypes: types 
    };
  }, [data]);

  // Filter data based on search
  const filteredFeatures = useMemo(() => {
    if (!searchTerm) return data.features;
    const lowerTerm = searchTerm.toLowerCase();
    return data.features.filter(feature => {
      return Object.values(feature.properties).some(val => 
        String(val).toLowerCase().includes(lowerTerm)
      );
    });
  }, [data, searchTerm]);

  const totalPages = Math.ceil(filteredFeatures.length / rowsPerPage);

  const currentRows = useMemo(() => {
    const indexOfLastRow = currentPage * rowsPerPage;
    const indexOfFirstRow = indexOfLastRow - rowsPerPage;
    return filteredFeatures.slice(indexOfFirstRow, indexOfLastRow);
  }, [currentPage, filteredFeatures, rowsPerPage]);

  useEffect(() => {
    if (editingCell && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingCell]);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  const startEditing = (feature: GeoJsonFeature, key: string) => {
    const index = data.features.indexOf(feature);
    if (index === -1) return;

    setEditingCell({ rowId: index, key });
    setEditValue(String(feature.properties[key] ?? ''));
  };

  const saveEdit = () => {
    if (!editingCell) return;

    const featureIndex = editingCell.rowId;
    const feature = data.features[featureIndex];
    
    if (!feature) {
      setEditingCell(null);
      return;
    }

    const key = editingCell.key;
    const originalValue = feature.properties[key];
    const currentValueString = String(originalValue ?? '');
    
    // If no change, just close
    if (editValue === currentValueString) {
      setEditingCell(null);
      return;
    }

    const colType = columnTypes[key];
    let newValue: any = editValue;
    
    // Validation & Type Conversion Logic
    if (colType === 'number') {
        if (editValue.trim() === '') {
            newValue = null;
        } else {
            const num = Number(editValue);
            if (isNaN(num)) {
                alert(`Invalid input for column '${key}'.\n\nExpected a Number.\nYour change has been discarded.`);
                setEditingCell(null);
                return;
            }
            newValue = num;
        }
    } else if (colType === 'boolean') {
        if (editValue.trim() === '') {
            newValue = null;
        } else {
            const lower = editValue.trim().toLowerCase();
            if (['true', 't', '1', 'yes', 'y'].includes(lower)) newValue = true;
            else if (['false', 'f', '0', 'no', 'n'].includes(lower)) newValue = false;
            else {
                alert(`Invalid input for column '${key}'.\n\nExpected Boolean (true/false).\nYour change has been discarded.`);
                setEditingCell(null);
                return;
            }
        }
    }
    // For strings, we accept anything.

    const newFeatures = [...data.features];
    newFeatures[featureIndex] = {
      ...feature,
      properties: {
        ...feature.properties,
        [key]: newValue
      }
    };

    onUpdateData({
      ...data,
      features: newFeatures
    });

    setIsEdited(true);
    setEditingCell(null);
    setEditValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      // Blur triggers saveEdit via onBlur handler
      editInputRef.current?.blur();
    } else if (e.key === 'Escape') {
      setEditingCell(null);
      setEditValue('');
    }
  };

  const handleDownload = () => {
    try {
      if (window.shpwrite) {
        const options = {
          folder: data.fileName ? data.fileName.replace('.zip', '') + '_edited' : 'shapefile_edited',
          types: {
            point: 'points',
            polygon: 'polygons',
            line: 'lines'
          }
        };
        window.shpwrite.download(data, options);
      } else {
        alert("Shapefile writer library not loaded. Please reload the page.");
      }
    } catch (e) {
      console.error("Download failed", e);
      alert("Failed to generate download. See console for details.");
    }
  };

  const getColumnIcon = (type: string) => {
    switch (type) {
      case 'number': return <Hash size={12} className="ml-1 text-gray-400" />;
      case 'boolean': return <ToggleLeft size={12} className="ml-1 text-gray-400" />;
      default: return <Type size={12} className="ml-1 text-gray-400" />;
    }
  };

  if (!data.features.length) {
    return <div className="p-8 text-center text-gray-500">No features found in this Shapefile.</div>;
  }

  return (
    <div className="bg-white shadow-sm rounded-xl border border-gray-200 flex flex-col h-full">
      {/* Table Header & Controls */}
      <div className="p-4 border-b border-gray-200 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-gray-800 flex items-center">
              Attribute Table
              <span className="ml-2 px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 text-indigo-600 border border-indigo-100">
                Editable
              </span>
            </h2>
            <p className="text-sm text-gray-500">{filteredFeatures.length} features found</p>
          </div>
          
          <div className="flex gap-2">
             <button 
               onClick={handleDownload}
               className={`flex items-center px-3 py-2 text-white text-sm font-medium rounded-lg transition-colors shadow-sm ${isEdited ? 'bg-green-600 hover:bg-green-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}
               title="Download as Shapefile (.zip)"
             >
               <Download size={16} className="mr-2" />
               {isEdited ? 'Download Edited Shapefile' : 'Export Shapefile'}
             </button>
          </div>
        </div>

        <div className="relative w-full">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg leading-5 bg-gray-50 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm transition-colors"
            placeholder="Search attributes..."
            value={searchTerm}
            onChange={handleSearch}
          />
        </div>
      </div>

      {/* Scrollable Table Container */}
      <div className="overflow-auto flex-1 w-full">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-200 w-16 bg-gray-50">
                #
              </th>
              {columns.map((col) => (
                <th key={col} scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-200 whitespace-nowrap bg-gray-50 group" title={`Type: ${columnTypes[col]}`}>
                  <div className="flex items-center">
                    {col}
                    {getColumnIcon(columnTypes[col])}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {currentRows.map((feature, idx) => {
              const globalIndex = data.features.indexOf(feature);
              
              return (
                <tr key={globalIndex} className="hover:bg-indigo-50/30 transition-colors group">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400 font-mono select-none">
                    {(currentPage - 1) * rowsPerPage + idx + 1}
                  </td>
                  {columns.map((col) => {
                    const isEditing = editingCell?.rowId === globalIndex && editingCell?.key === col;
                    const cellValue = feature.properties[col];
                    const displayValue = cellValue !== undefined && cellValue !== null ? String(cellValue) : '';

                    return (
                      <td 
                        key={`${globalIndex}-${col}`} 
                        className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 cursor-pointer relative min-w-[120px]"
                        onClick={() => !isEditing && startEditing(feature, col)}
                      >
                        {isEditing ? (
                          <div className="absolute inset-0 p-2">
                            <input
                              ref={editInputRef}
                              type="text"
                              className="w-full h-full px-2 py-1 border-2 border-indigo-500 rounded focus:outline-none text-sm"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={saveEdit}
                              onKeyDown={handleKeyDown}
                              placeholder={columnTypes[col] === 'boolean' ? 'true/false' : ''}
                            />
                          </div>
                        ) : (
                          <div className="flex items-center justify-between group-hover/cell min-h-[20px]">
                             <span className={!displayValue ? "text-gray-300 italic" : ""}>
                               {displayValue || "null"}
                             </span>
                             <Edit2 size={12} className="text-indigo-300 opacity-0 group-hover:opacity-100 transition-opacity ml-2 flex-shrink-0" />
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="bg-white px-4 py-3 border-t border-gray-200 flex items-center justify-between rounded-b-xl">
        <div className="flex-1 flex justify-between sm:hidden">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            Previous
          </button>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            Next
          </button>
        </div>
        <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-gray-700">
              Showing <span className="font-medium">{(currentPage - 1) * rowsPerPage + 1}</span> to <span className="font-medium">{Math.min(currentPage * rowsPerPage, filteredFeatures.length)}</span> of <span className="font-medium">{filteredFeatures.length}</span> results
            </p>
          </div>
          <div>
            <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
              >
                <span className="sr-only">Previous</span>
                <ChevronLeft className="h-5 w-5" />
              </button>
              
              <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                Page {currentPage} of {totalPages}
              </span>

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
              >
                <span className="sr-only">Next</span>
                <ChevronRight className="h-5 w-5" />
              </button>
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
};
