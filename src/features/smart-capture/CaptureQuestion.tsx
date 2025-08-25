'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

interface CaptureQuestionProps {
  question: string;
  controlType: 'text' | 'select' | 'multiselect' | 'chips' | 'date' | 'slider' | 'stars' | 'stepper';
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  onAnswer: (value: unknown) => void;
  onSkip?: () => void;
}

export function CaptureQuestion({ 
  question, 
  controlType, 
  options = [], 
  min = 0, 
  max = 10,
  step = 1,
  onAnswer,
  onSkip 
}: CaptureQuestionProps) {
  const [value, setValue] = useState<unknown>('');
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  
  const handleSubmit = () => {
    if (controlType === 'chips' || controlType === 'multiselect') {
      onAnswer(selectedChips);
    } else {
      onAnswer(value);
    }
  };
  
  const renderControl = () => {
    switch (controlType) {
      case 'text':
        return (
          <textarea
            value={value as string}
            onChange={(e) => setValue(e.target.value)}
            className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
            rows={3}
            placeholder="Your answer..."
          />
        );
        
      case 'select':
        return (
          <select
            value={value as string}
            onChange={(e) => setValue(e.target.value)}
            className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
          >
            <option value="">Select an option...</option>
            {options.map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        );
        
      case 'chips':
      case 'multiselect':
        return (
          <div className="flex flex-wrap gap-2">
            {options.map(opt => (
              <button
                key={opt}
                onClick={() => {
                  setSelectedChips(prev => 
                    prev.includes(opt) 
                      ? prev.filter(c => c !== opt)
                      : [...prev, opt]
                  );
                }}
                className={cn(
                  "px-4 py-2 rounded-full border transition-colors",
                  selectedChips.includes(opt)
                    ? "bg-blue-500 text-white border-blue-500"
                    : "bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                )}
              >
                {opt}
              </button>
            ))}
          </div>
        );
        
      case 'slider':
        return (
          <div className="space-y-2">
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={value as number || min}
              onChange={(e) => setValue(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-sm text-gray-600">
              <span>{min}</span>
              <span className="font-medium">{String(value || min)}</span>
              <span>{max}</span>
            </div>
          </div>
        );
        
      case 'stars':
        return (
          <div className="flex gap-2">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((rating) => (
              <button
                key={rating}
                onClick={() => setValue(rating)}
                className={cn(
                  "text-2xl transition-colors",
                  rating <= (value as number || 0) ? "text-yellow-500" : "text-gray-300"
                )}
              >
                ★
              </button>
            ))}
          </div>
        );
        
      case 'date':
        return (
          <input
            type="date"
            value={value as string}
            onChange={(e) => setValue(e.target.value)}
            className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
          />
        );
        
      default:
        return null;
    }
  };
  
  return (
    <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm">
      <h3 className="text-lg font-medium mb-4">{question}</h3>
      
      <div className="mb-6">
        {renderControl() as React.ReactNode}
      </div>
      
      <div className="flex gap-3">
        <button
          onClick={handleSubmit}
          className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          Submit
        </button>
        {onSkip && (
          <button
            onClick={onSkip}
            className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
          >
            Skip / Not Sure
          </button>
        )}
      </div>
    </div>
  );
}