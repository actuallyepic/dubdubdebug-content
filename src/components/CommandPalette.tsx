'use client';

import { useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import type { Action } from '@/types/entities';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  actions?: Action[];
  onActionSelect?: (action: Action) => void;
}

export function CommandPalette({ isOpen, onClose, actions = [], onActionSelect }: CommandPaletteProps) {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  const filteredActions = actions.filter(action => 
    action.name.toLowerCase().includes(search.toLowerCase()) ||
    action.description.toLowerCase().includes(search.toLowerCase())
  );
  
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isOpen) return;
    
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(i => (i + 1) % filteredActions.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(i => (i - 1 + filteredActions.length) % filteredActions.length);
        break;
      case 'Enter':
        e.preventDefault();
        if (filteredActions[selectedIndex]) {
          onActionSelect?.(filteredActions[selectedIndex]);
          onClose();
        }
        break;
      case 'Escape':
        e.preventDefault();
        onClose();
        break;
    }
  }, [isOpen, filteredActions, selectedIndex, onActionSelect, onClose]);
  
  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
  
  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20">
      <div 
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      
      <div className="relative w-full max-w-2xl bg-white dark:bg-gray-800 rounded-lg shadow-xl">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type a command or search..."
            className="w-full px-4 py-3 bg-transparent outline-none"
            autoFocus
          />
        </div>
        
        <div className="max-h-80 overflow-y-auto">
          {filteredActions.length === 0 ? (
            <div className="px-4 py-8 text-center text-gray-500">
              No actions found
            </div>
          ) : (
            <div className="py-2">
              {filteredActions.map((action, index) => (
                <button
                  key={action.id}
                  className={cn(
                    "w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center justify-between",
                    selectedIndex === index && "bg-gray-100 dark:bg-gray-700"
                  )}
                  onClick={() => {
                    onActionSelect?.(action);
                    onClose();
                  }}
                >
                  <div>
                    <div className="font-medium">{action.name}</div>
                    <div className="text-sm text-gray-500">{action.description}</div>
                  </div>
                  <span className="text-xs bg-gray-200 dark:bg-gray-600 px-2 py-1 rounded">
                    {action.category}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}