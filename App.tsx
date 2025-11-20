import React, { useState } from 'react';
import { FileUpload } from './components/FileUpload';
import { AttributeTable } from './components/AttributeTable';
import { AnalysisChat } from './components/AnalysisChat';
import { MapView } from './components/MapView';
import { GeoJsonFeatureCollection, AppStatus } from './types';
import { Map, Table, MessageSquare, AlertTriangle, FileText, List } from 'lucide-react';
import clsx from 'clsx';

function App() {
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [data, setData] = useState<GeoJsonFeatureCollection | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Navigation State
  // activeView controls what is shown on mobile (Table vs Map vs Analysis)
  // visualizationMode controls what is shown on the left pane of desktop (Table vs Map)
  const [activeView, setActiveView] = useState<'table' | 'map' | 'analysis'>('table');
  const [visualizationMode, setVisualizationMode] = useState<'table' | 'map'>('table');

  const handleDataLoaded = (loadedData: GeoJsonFeatureCollection) => {
    setData(loadedData);
    setStatus(AppStatus.READY);
  };

  const handleUpdateData = (updatedData: GeoJsonFeatureCollection) => {
    setData(updatedData);
  };

  const handleLoading = (isLoading: boolean) => {
    if (isLoading) setStatus(AppStatus.PARSING);
  };

  const handleError = (error: string | null) => {
    setErrorMessage(error);
    if (error) setStatus(AppStatus.ERROR);
    else if (!data) setStatus(AppStatus.IDLE);
  };

  // Combined handlers for switching views to ensure desktop/mobile state syncs intuitively
  const switchToTable = () => {
    setActiveView('table');
    setVisualizationMode('table');
  };

  const switchToMap = () => {
    setActiveView('map');
    setVisualizationMode('map');
  };

  const switchToAnalysis = () => {
    setActiveView('analysis');
    // We don't change visualizationMode here, so desktop preserves the last visual state (map or table)
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <Map className="text-white h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">
              GeoShape <span className="text-indigo-600">Analyst</span>
            </h1>
          </div>
          <div className="flex items-center space-x-4 text-sm text-gray-500">
             {status === AppStatus.READY && data && (
               <span className="hidden sm:flex items-center px-3 py-1 bg-green-50 text-green-700 rounded-full border border-green-200">
                 <FileText size={14} className="mr-2" />
                 {data.fileName}
               </span>
             )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        
        {status === AppStatus.ERROR && errorMessage && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center text-red-700">
            <AlertTriangle className="h-5 w-5 mr-3 flex-shrink-0" />
            {errorMessage}
          </div>
        )}

        {status === AppStatus.IDLE && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] animate-fade-in">
            <div className="text-center mb-10 max-w-lg">
              <h2 className="text-3xl font-extrabold text-gray-900 mb-4">
                Visualize & Analyze Geospatial Data
              </h2>
              <p className="text-gray-600 text-lg">
                Upload your Shapefiles to instantly view attributes, visualize geometry, and use AI to extract insights.
              </p>
            </div>
            <FileUpload 
              onDataLoaded={handleDataLoaded} 
              onLoading={handleLoading}
              onError={handleError}
            />
          </div>
        )}

        {status === AppStatus.PARSING && (
          <div className="flex flex-col items-center justify-center min-h-[50vh]">
            <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-indigo-600 mb-4"></div>
            <p className="text-lg font-medium text-gray-700">Parsing Shapefile...</p>
            <p className="text-sm text-gray-500">This usually happens locally in your browser.</p>
          </div>
        )}

        {status === AppStatus.READY && data && (
          <div className="h-[calc(100vh-9rem)] flex flex-col gap-4">
            
            {/* Desktop View Switcher (Top Left) */}
            <div className="hidden lg:flex items-center space-x-2 mb-2">
                <div className="bg-white p-1 rounded-lg border border-gray-200 shadow-sm flex">
                    <button
                        onClick={switchToTable}
                        className={clsx(
                            "flex items-center px-3 py-1.5 text-sm font-medium rounded-md transition-all",
                            visualizationMode === 'table' ? "bg-indigo-100 text-indigo-700 shadow-sm" : "text-gray-600 hover:bg-gray-50"
                        )}
                    >
                        <List size={16} className="mr-2" /> Table
                    </button>
                    <button
                        onClick={switchToMap}
                        className={clsx(
                            "flex items-center px-3 py-1.5 text-sm font-medium rounded-md transition-all",
                            visualizationMode === 'map' ? "bg-indigo-100 text-indigo-700 shadow-sm" : "text-gray-600 hover:bg-gray-50"
                        )}
                    >
                        <Map size={16} className="mr-2" /> Map
                    </button>
                </div>
                <span className="text-sm text-gray-400">|</span>
                <span className="text-sm text-gray-500 font-medium">Analyzing: {data.fileName}</span>
            </div>

            {/* Mobile Tab Switcher */}
            <div className="lg:hidden flex mb-2 bg-white rounded-lg p-1 shadow-sm border border-gray-200">
              <button
                onClick={switchToTable}
                className={clsx(
                  "flex-1 flex items-center justify-center py-2 text-sm font-medium rounded-md transition-all",
                  activeView === 'table' ? "bg-indigo-100 text-indigo-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
                )}
              >
                <Table size={16} className="mr-2" /> Table
              </button>
              <button
                onClick={switchToMap}
                className={clsx(
                  "flex-1 flex items-center justify-center py-2 text-sm font-medium rounded-md transition-all",
                  activeView === 'map' ? "bg-indigo-100 text-indigo-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
                )}
              >
                <Map size={16} className="mr-2" /> Map
              </button>
              <button
                onClick={switchToAnalysis}
                className={clsx(
                  "flex-1 flex items-center justify-center py-2 text-sm font-medium rounded-md transition-all",
                  activeView === 'analysis' ? "bg-indigo-100 text-indigo-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
                )}
              >
                <MessageSquare size={16} className="mr-2" /> Chat
              </button>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-0">
                {/* Left Area (Table or Map) */}
                <div className={clsx(
                "flex-1 h-full transition-all duration-300 min-h-0",
                "lg:block", // On Desktop, this block is always rendered (its content changes based on visualizationMode)
                (activeView === 'table' || activeView === 'map') ? "block" : "hidden" // On Mobile, only show if Table or Map is active
                )}>
                    {/* On Desktop, we switch based on visualizationMode. On Mobile, activeView drives it (but they are synced) */}
                    {/* Since visualizationMode is synced to activeView for table/map, we can use visualizationMode for rendering content */}
                    {visualizationMode === 'table' ? (
                         <AttributeTable data={data} onUpdateData={handleUpdateData} />
                    ) : (
                         <MapView data={data} />
                    )}
                </div>

                {/* Right Area (Analysis) */}
                <div className={clsx(
                "w-full lg:w-96 h-full transition-all duration-300 min-h-0",
                "lg:block", // Always show on desktop
                activeView === 'analysis' ? "block" : "hidden" // Toggle on mobile
                )}>
                    <AnalysisChat data={data} />
                </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;