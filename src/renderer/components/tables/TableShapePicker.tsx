import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  TABLE_SHAPES,
  normalizeTableShape,
  type TableShape,
} from '../../../shared/tableShapes';

interface TableShapeIconProps {
  shape: TableShape;
  className?: string;
}

export const TableShapeIcon: React.FC<TableShapeIconProps> = ({ shape, className = 'w-6 h-5' }) => {
  switch (shape) {
    case 'round':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
        </svg>
      );
    case 'square':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
        </svg>
      );
    case 'oval':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="14" cy="12" rx="11.5" ry="7.5" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
        </svg>
      );
    case 'hexagon':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <polygon
            points="9,4 19,4 24,12 19,20 9,20 4,12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            fill="currentColor"
            fillOpacity="0.14"
          />
        </svg>
      );
    case 'couple':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <rect x="2" y="9" width="4" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.22" />
          <circle cx="14" cy="12" r="6" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <rect x="22" y="9" width="4" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );
    case 'banquet':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="7" width="20" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.9" fill="currentColor" fillOpacity="0.14" />
          <circle cx="8" cy="3.5" r="1.4" fill="currentColor" />
          <circle cx="14" cy="3.5" r="1.4" fill="currentColor" />
          <circle cx="20" cy="3.5" r="1.4" fill="currentColor" />
          <circle cx="8" cy="20.5" r="1.4" fill="currentColor" />
          <circle cx="14" cy="20.5" r="1.4" fill="currentColor" />
          <circle cx="20" cy="20.5" r="1.4" fill="currentColor" />
          <circle cx="1.8" cy="12" r="1.4" fill="currentColor" />
          <circle cx="26.2" cy="12" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'sofa':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 11V8.5C4 6.567 5.567 5 7.5 5H20.5C22.433 5 24 6.567 24 8.5V11"
            stroke="currentColor"
            strokeWidth="2"
            fill="currentColor"
            fillOpacity="0.22"
          />
          <rect x="2" y="10.5" width="4" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.2" />
          <rect x="22" y="10.5" width="4" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.2" />
          <rect x="6" y="11" width="16" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.1" />
        </svg>
      );
    case 'double_booth':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="2.5" width="22" height="5" rx="2" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.24" />
          <rect x="5" y="9.5" width="18" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.1" />
          <rect x="3" y="16.5" width="22" height="5" rx="2" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.24" />
        </svg>
      );
    case 'l_sofa':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 4.5C3 3.67 3.67 3 4.5 3H23.5C24.33 3 25 3.67 25 4.5V8H8V20.5C8 21.33 7.33 22 6.5 22H4.5C3.67 22 3 21.33 3 20.5V4.5Z"
            stroke="currentColor"
            strokeWidth="1.7"
            fill="currentColor"
            fillOpacity="0.24"
          />
          <rect x="10.5" y="10.5" width="13.5" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.1" />
        </svg>
      );
    case 'u_booth':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 4.5C3 3.67 3.67 3 4.5 3H23.5C24.33 3 25 3.67 25 4.5V19.5C25 20.33 24.33 21 23.5 21H21C20.17 21 19.5 20.33 19.5 19.5V8H8.5V19.5C8.5 20.33 7.83 21 7 21H4.5C3.67 21 3 20.33 3 19.5V4.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            fill="currentColor"
            fillOpacity="0.24"
          />
          <rect x="10.5" y="10" width="7" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.1" />
        </svg>
      );
    case 'bar':
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <rect x="1.5" y="7" width="25" height="7" rx="2" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
          <circle cx="6.5" cy="18" r="1.8" fill="currentColor" />
          <circle cx="14" cy="18" r="1.8" fill="currentColor" />
          <circle cx="21.5" cy="18" r="1.8" fill="currentColor" />
        </svg>
      );
    case 'rectangle':
    default:
      return (
        <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
          <rect x="2.5" y="5.5" width="23" height="13" rx="3" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.14" />
        </svg>
      );
  }
};

interface TableShapePickerProps {
  value?: string | null;
  onChange: (shape: TableShape) => void;
  compact?: boolean;
}

const TableShapePicker: React.FC<TableShapePickerProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const { t } = useTranslation();
  const active = normalizeTableShape(value);

  return (
    <div className={compact ? 'grid grid-cols-4 gap-1' : 'grid grid-cols-4 gap-1.5'}>
      {TABLE_SHAPES.map((def) => {
        const isSelected = active === def.value;
        const label = t(def.labelKey, def.label);
        return (
          <button
            key={def.value}
            type="button"
            onClick={() => onChange(def.value)}
            title={label}
            className={`flex flex-col items-center justify-center rounded-lg border transition-all ${
              compact ? 'py-1.5 px-1 gap-0.5 text-[9.5px]' : 'py-2 px-1 gap-1 text-[10.5px]'
            } font-medium ${
              isSelected
                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300 ring-1 ring-blue-400'
                : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700/60 hover:border-gray-300'
            }`}
          >
            <TableShapeIcon shape={def.value} className={compact ? 'w-5 h-4' : 'w-6 h-5'} />
            <span className="truncate max-w-full">{label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default TableShapePicker;
