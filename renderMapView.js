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
    // Wait for the iframe to fully load
    if (!iframe || !iframe.contentWindow || !iframe.contentWindow.map) {
        console.warn('Map not fully loaded yet');
        return false;
    }
    
    try {
        const leafletMap = iframe.contentWindow.map;
        
        coordinates.forEach(coord => {
            // Scale coordinates to match the Leaflet map's coordinate system
            // For this specific map, we need to adjust the coordinates
            const lat = coord.y * -0.1;  // Negative because y-axis is inverted
            const lng = coord.x * 0.1;
            
            // Create a Leaflet marker
            const marker = L.marker([lat, lng], {
                icon: L.divIcon({
                    className: `treasure-marker treasure-level-${coord.level} map-${mapType.replace('treasureMap', '')}`,
                    iconSize: [12, 12],
                    iconAnchor: [6, 6]
                })
            }).addTo(leafletMap);
            
            // Add tooltip
            marker.bindTooltip(`Treasure at ${coord.x}, ${coord.y} (Level ${coord.level})`);
            
            // Add click event
            marker.on('click', () => {
                alert(`Treasure location: X: ${coord.x}, Y: ${coord.y}, Level: ${coord.level}`);
            });
        });
        
        return true;
    } catch (error) {
        console.error('Error adding markers:', error);
        return false;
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