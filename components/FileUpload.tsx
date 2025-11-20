import React, { useState, useCallback } from 'react';
import { Upload, FileArchive } from 'lucide-react';
import shp from 'shpjs';
import { GeoJsonFeatureCollection } from '../types';

interface FileUploadProps {
  onDataLoaded: (data: GeoJsonFeatureCollection) => void;
  onLoading: (isLoading: boolean) => void;
  onError: (error: string | null) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onDataLoaded, onLoading, onError }) => {
  const [dragActive, setDragActive] = useState(false);

  const processFile = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.zip')) {
      onError("Please upload a .zip file containing your Shapefile (.shp, .dbf, .shx).");
      return;
    }

    try {
      onLoading(true);
      onError(null);

      const arrayBuffer = await file.arrayBuffer();
      
      // shp(buffer) parses the zip buffer returning a Promise that resolves to GeoJSON
      const parsed = await shp(arrayBuffer);

      let data: GeoJsonFeatureCollection;

      if (Array.isArray(parsed)) {
        // If multiple files, take the first one for this simple viewer
        data = parsed[0] as GeoJsonFeatureCollection;
      } else {
        data = parsed as GeoJsonFeatureCollection;
      }

      // Add filename for metadata
      data.fileName = file.name;

      onDataLoaded(data);
    } catch (err) {
      console.error("Shapefile parsing error:", err);
      onError("Failed to parse the Shapefile. Ensure the .zip contains valid .shp, .shx, and .dbf files.");
    } finally {
      onLoading(false);
    }
  }, [onDataLoaded, onLoading, onError]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className={`relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-xl transition-colors duration-300 ease-in-out
        ${dragActive ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300 bg-white hover:border-indigo-400'}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
          <div className="mb-4 p-3 bg-indigo-100 rounded-full text-indigo-600">
            <Upload size={32} />
          </div>
          <p className="mb-2 text-lg font-semibold text-gray-700">
            Upload your Shapefile
          </p>
          <p className="mb-4 text-sm text-gray-500">
            Drag and drop a <span className="font-mono font-medium text-gray-700">.zip</span> archive containing your .shp, .shx, and .dbf files.
          </p>
          
          <label htmlFor="file-upload" className="cursor-pointer inline-flex items-center px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-md shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all">
            <span>Browse Files</span>
            <input
              id="file-upload"
              name="file-upload"
              type="file"
              className="sr-only"
              accept=".zip"
              onChange={handleChange}
            />
          </label>
        </div>
      </div>
      
      <div className="mt-4 flex items-start space-x-2 text-sm text-gray-500 bg-blue-50 p-3 rounded-md border border-blue-100">
        <FileArchive size={16} className="mt-0.5 text-blue-500 flex-shrink-0" />
        <p>
          <strong>Tip:</strong> Ensure your zip file is not password protected and contains the required sidecar files (especially .dbf for attributes).
        </p>
      </div>
    </div>
  );
};