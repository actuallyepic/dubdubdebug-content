'use client';

import { cn } from '@/lib/utils';
import type { Content, WatchRecord } from '@/types/entities';

interface ContentCardProps {
  content: Content;
  watchRecord?: WatchRecord;
  onClick?: () => void;
  className?: string;
}

export function ContentCard({ content, watchRecord, onClick, className }: ContentCardProps) {
  return (
    <div 
      className={cn(
        "bg-white dark:bg-gray-800 rounded-lg shadow-sm hover:shadow-md transition-shadow cursor-pointer p-4",
        className
      )}
      onClick={onClick}
    >
      {content.canonicalImage && (
        <img 
          src={content.canonicalImage} 
          alt={content.title}
          className="w-full h-48 object-cover rounded-md mb-3"
        />
      )}
      
      <h3 className="font-semibold text-lg mb-1">{content.title}</h3>
      
      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-2">
        <span className="capitalize">{content.type}</span>
        <span>•</span>
        <span>{content.releaseYear}</span>
      </div>
      
      {content.genres && content.genres.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {content.genres.slice(0, 3).map((genre) => (
            <span 
              key={genre}
              className="text-xs bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded"
            >
              {genre}
            </span>
          ))}
        </div>
      )}
      
      {watchRecord && (
        <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
          {watchRecord.rating && (
            <div className="flex items-center gap-1 mb-1">
              <span className="text-yellow-500">★</span>
              <span className="text-sm font-medium">{watchRecord.rating}/10</span>
            </div>
          )}
          
          {watchRecord.finishedAt && (
            <p className="text-xs text-gray-500">
              Watched {new Date(watchRecord.finishedAt).toLocaleDateString()}
            </p>
          )}
          
          {watchRecord.rewatch && (
            <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-1 rounded mt-1 inline-block">
              Rewatch
            </span>
          )}
        </div>
      )}
    </div>
  );
}