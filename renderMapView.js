// Add this new file to help with map rendering
/**
 * Helper module for rendering map views and adding treasure markers
 */

/**
 * Add treasure markers to the map
 * @param {HTMLIFrameElement} iframe - The map iframe
 * @param {Array} coordinates - Array of coordinate objects
 * @param {string} mapType - Type of map the coordinates belong to
 */
export function addTreasureMarkers(iframe, coordinates, mapType) {
    if (!iframe.contentWindow || !iframe.contentWindow.map) {
        console.warn('Map not fully loaded yet');
        return false;
    }
    
    const leafletMap = iframe.contentWindow.map;
    const mapContainer = iframe.contentDocument.getElementById('map');
    
    if (!mapContainer) {
        console.warn('Map container not found');
        return false;
    }
    
    coordinates.forEach(coord => {
        // Create Leaflet marker
        const marker = document.createElement('div');
        marker.className = `treasure-marker treasure-level-${coord.level} map-${mapType.replace('treasureMap', '')}`;
        
        // Convert game coordinates to Leaflet lat/lng
        // The coordinate system needs to be transformed to match the leaflet map
        // Using latLngToLayerPoint for proper positioning
        const latLng = L.latLng(coord.y / -10, coord.x / 10); // Adjust scaling to match map
        const point = leafletMap.latLngToLayerPoint(latLng);
        
        // Style the marker
        marker.style.position = 'absolute';
        marker.style.left = `${point.x}px`;
        marker.style.top = `${point.y}px`;
        marker.style.width = '12px';
        marker.style.height = '12px';
        marker.style.borderRadius = '50%';
        marker.style.backgroundColor = getMarkerColorByLevel(coord.level);
        marker.style.border = '2px solid black';
        marker.style.zIndex = '1000';
        marker.style.pointerEvents = 'auto';
        marker.style.cursor = 'pointer';
        
        // Add tooltip
        marker.title = `Treasure at ${coord.x}, ${coord.y} (Level ${coord.level})`;
        
        // Add marker to map
        mapContainer.appendChild(marker);
    });
    
    return true;
}

/**
 * Get marker color based on treasure level
 * @param {number} level - Treasure level
 * @returns {string} - CSS color value
 */
function getMarkerColorByLevel(level) {
    switch (level) {
        case 0: return '#4CAF50'; // Green
        case 1: return '#FFC107'; // Yellow
        case 2: return '#FF5722'; // Orange
        case 3: return '#F44336'; // Red
        default: return '#2196F3'; // Blue
    }
}

/**
 * Update map markers when the map moves or zooms
 * @param {HTMLIFrameElement} iframe - The map iframe
 */
export function setupMapMarkerUpdates(iframe) {
    if (!iframe.contentWindow || !iframe.contentWindow.map) return;
    
    const leafletMap = iframe.contentWindow.map;
    
    // Listen for map move events
    leafletMap.on('move zoom', () => {
        updateMarkerPositions(iframe);
    });
}

/**
 * Update marker positions after map moves
 * @param {HTMLIFrameElement} iframe - The map iframe
 */
function updateMarkerPositions(iframe) {
    const markers = iframe.contentDocument.querySelectorAll('.treasure-marker');
    if (!markers.length) return;
    
    const leafletMap = iframe.contentWindow.map;
    
    markers.forEach(marker => {
        // Get original coordinates from marker data
        const coords = marker._treasureCoords;
        if (!coords) return;
        
        // Recalculate position
        const latLng = L.latLng(coords.y / -10, coords.x / 10);
        const point = leafletMap.latLngToLayerPoint(latLng);
        
        // Update marker position
        marker.style.left = `${point.x}px`;
        marker.style.top = `${point.y}px`;
    });
}
``` 
``` ```