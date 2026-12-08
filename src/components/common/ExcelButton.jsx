import React from 'react';
import toast from 'react-hot-toast';
import { FaFileExcel } from 'react-icons/fa';

/**
 * "Excel" button: onExport() builds and downloads the file (see utils/excel.js).
 * count = rows that will be exported (button is disabled when 0).
 */
const ExcelButton = ({ onExport, count, label = 'Excel', className = '' }) => {
  const empty = count === 0;
  const handleClick = () => {
    try {
      onExport();
      toast.success('Excel file downloaded.');
    } catch {
      toast.error('Unable to make the Excel file.');
    }
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={empty}
      title={empty ? 'Nothing to download' : 'Download this list as an Excel file'}
      className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${className}`}
    >
      <FaFileExcel /> {label}
    </button>
  );
};

export default ExcelButton;
