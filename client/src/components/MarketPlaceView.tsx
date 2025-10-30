import { useMarketPlace } from '@/contexts/MarketPlaceContext';
import { AppLibrary } from './AppLibrary';
import { NewApps } from './NewApps';

export function MarketPlaceView() {
  // Get the data from our "brain"
  const { isLoading } = useMarketPlace();

  // Show a loading message
  if (isLoading) {
    return <div>Loading MarketPlace...</div>;
  }

  // Render the two sections required by the blueprint
  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-2xl font-semibold mb-4">App Library</h2>
        <AppLibrary />
      </section>
      <section>
        <h2 className="text-2xl font-semibold mb-4">New Apps</h2>
        <NewApps />
      </section>
    </div>
  );
}