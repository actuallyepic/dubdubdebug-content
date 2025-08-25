import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-12">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            Aftershow
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Your AI-powered entertainment tracker
          </p>
        </header>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Link
            href="/chat"
            className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow"
          >
            <h2 className="text-xl font-semibold mb-2">Smart Capture</h2>
            <p className="text-gray-600 dark:text-gray-400">
              Tell me what you watched in natural language
            </p>
          </Link>
          
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm opacity-50">
            <h2 className="text-xl font-semibold mb-2">Your Library</h2>
            <p className="text-gray-600 dark:text-gray-400">
              Browse your watch history (coming soon)
            </p>
          </div>
          
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm opacity-50">
            <h2 className="text-xl font-semibold mb-2">Discover</h2>
            <p className="text-gray-600 dark:text-gray-400">
              Get personalized recommendations (coming soon)
            </p>
          </div>
        </div>
        
        <div className="mt-12 text-center text-sm text-gray-500">
          Press <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-700 rounded">⌘K</kbd> anywhere to open command palette
        </div>
      </div>
    </div>
  );
}
