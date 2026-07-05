import React, { useState, useEffect, useRef, useCallback } from 'react';
import { APIProvider, Map, AdvancedMarker, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Button } from "@/components/ui/button";
import { X, MapPin, Search } from "lucide-react";

interface LocationPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onLocationSelect: (location: string, coordinates?: { lat: number; lng: number }) => void;
  initialLocation?: string;
}

interface PlaceAutocompleteProps {
  onPlaceSelect: (place: google.maps.places.PlaceResult | null) => void;
}

const PlaceAutocomplete = ({ onPlaceSelect }: PlaceAutocompleteProps) => {
  const [placeAutocomplete, setPlaceAutocomplete] = useState<google.maps.places.Autocomplete | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const places = useMapsLibrary('places');

  useEffect(() => {
    if (!places || !inputRef.current) return;

    const options = {
      fields: ['geometry', 'name', 'formatted_address', 'place_id'],
      types: ['establishment', 'geocode']
    };

    const autocomplete = new places.Autocomplete(inputRef.current, options);
    setPlaceAutocomplete(autocomplete);

    return () => {
      // Cleanup
      google.maps.event.clearInstanceListeners(autocomplete);
    };
  }, [places]);

  useEffect(() => {
    if (!placeAutocomplete) return;

    const listener = placeAutocomplete.addListener('place_changed', () => {
      const place = placeAutocomplete.getPlace();
      onPlaceSelect(place);
    });

    return () => {
      google.maps.event.removeListener(listener);
    };
  }, [onPlaceSelect, placeAutocomplete]);

  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 z-10 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        placeholder="Search address, landmark, or place..."
        className="w-full h-10 pl-10 pr-4 rounded-md border border-gray-200 bg-white text-gray-900 text-sm placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      />
    </div>
  );
};

const MapHandler = ({
  place,
  onLocationUpdate
}: {
  place: google.maps.places.PlaceResult | null;
  onLocationUpdate: (location: string, coordinates: { lat: number; lng: number }) => void;
}) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !place || !place.geometry?.location) return;

    const location = place.geometry.location;
    const coordinates = {
      lat: location.lat(),
      lng: location.lng()
    };

    map.panTo(coordinates);
    map.setZoom(15);

    const fullLocation = place.name && place.formatted_address && !place.formatted_address.startsWith(place.name)
      ? `${place.name} | ${place.formatted_address}`
      : place.formatted_address || place.name || '';

    onLocationUpdate(
      fullLocation,
      coordinates
    );
  }, [map, place, onLocationUpdate]);

  return null;
};

const LocationPickerContent = ({ onLocationSelect, onClose, initialLocation }: Omit<LocationPickerProps, 'isOpen'>) => {
  const [selectedPlace, setSelectedPlace] = useState<google.maps.places.PlaceResult | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string>(initialLocation || '');
  const [selectedCoordinates, setSelectedCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [markerPosition, setMarkerPosition] = useState<{ lat: number; lng: number } | null>(null);

  const handleLocationUpdate = useCallback((location: string, coordinates: { lat: number; lng: number }) => {
    setSelectedLocation(location);
    setSelectedCoordinates(coordinates);
    setMarkerPosition(coordinates);
  }, []);

  const handleMapClick = useCallback((event: any) => {
    // Access the detail property which contains the latLng
    const latLng = event.detail?.latLng;
    if (!latLng) return;

    const coordinates = {
      lat: latLng.lat,
      lng: latLng.lng
    };

    setMarkerPosition(coordinates);
    setSelectedCoordinates(coordinates);

    // Reverse geocoding to get address
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ location: coordinates }, (results, status) => {
      if (status === 'OK' && results?.[0]) {
        setSelectedLocation(results[0].formatted_address);
      }
    });
  }, []);

  const handleConfirm = () => {
    if (selectedLocation) {
      onLocationSelect(selectedLocation, selectedCoordinates || undefined);
      onClose();
    }
  };

  // Split selected location for display
  const displayParts = selectedLocation.split(' | ');
  const displayTitle = displayParts.length > 1 ? displayParts[0] : 'Selected Location:';
  const displayAddress = displayParts.length > 1 ? displayParts[1] : selectedLocation;

  return (
    <div className="flex flex-col h-full">
      {/* Search Header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Select Location</h3>
          <button
            onClick={onClose}
            className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <PlaceAutocomplete onPlaceSelect={setSelectedPlace} />
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        <Map
          mapId="nexus-location-picker"
          defaultZoom={10}
          defaultCenter={{ lat: 19.0760, lng: 72.8777 }} // Mumbai default
          onClick={handleMapClick}
          className="w-full h-full"
        >
          {markerPosition && (
            <AdvancedMarker position={markerPosition}>
              <div className="w-6 h-6 bg-blue-500 rounded-full border-2 border-white shadow-lg flex items-center justify-center">
                <MapPin className="w-3 h-3 text-white" />
              </div>
            </AdvancedMarker>
          )}
        </Map>
        <MapHandler place={selectedPlace} onLocationUpdate={handleLocationUpdate} />
      </div>

      {/* Selected Location Display */}
      {selectedLocation && (
        <div className="p-4 bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{displayTitle}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{displayAddress}</p>
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <div className="flex gap-3">
          <Button
            onClick={onClose}
            variant="outline"
            className="flex-1 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-gray-400 dark:hover:border-gray-500 hover:text-gray-900 dark:hover:text-gray-100"
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!selectedLocation}
            className="flex-1 bg-blue-500 hover:bg-blue-600 text-white"
          >
            Confirm Location
          </Button>
        </div>
      </div>
    </div>
  );
};

const LocationPicker: React.FC<LocationPickerProps> = ({ isOpen, onClose, onLocationSelect, initialLocation }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl h-[600px] shadow-xl overflow-hidden">
        <APIProvider apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''}>
          <LocationPickerContent
            onLocationSelect={onLocationSelect}
            onClose={onClose}
            initialLocation={initialLocation}
          />
        </APIProvider>
      </div>
    </div>
  );
};

export default LocationPicker;