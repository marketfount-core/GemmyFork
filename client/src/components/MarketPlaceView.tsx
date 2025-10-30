import { useMarketPlace } from "@/contexts/MarketPlaceContext";

export function MarketPlaceView() {
  // 1. Get the data from our "brain"
  const { installedApps, availableApps, isLoading } = useMarketPlace();

  // 2. Show a loading message
  if (isLoading) {
    return <div>Loading MarketPlace...</div>;
  }

  // 3. Render the two sections required by the blueprint
  return (
    <div className="space-y-8">
      {/* This is the "App Library" section.
        We will build the <AppLibrary /> component next.
      */}
      <section>
        <h2 className="text-2xl font-semibold mb-4">App Library</h2>
        {/* Placeholder for AppLibrary component */}
        <p>{installedApps.length} app(s) installed.</p>
        {/* We will replace this placeholder in a later step */}
      </section>

      {/* This is the "New Apps" section.
        We will build the <NewApps /> component next.
      */}
      <section>
        <h2 className="text-2xl font-semibold mb-4">New Apps</h2>
        {/* Placeholder for NewApps component */}
        <p>{availableApps.length} app(s) available for download.</p>
        {/* We will replace this placeholder in a later step */}
      </section>
    </div>
  );
}