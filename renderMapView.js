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
    if (!iframe || !iframe.contentWindow || !iframe.contentWindow.document) {
        console.warn('Map not fully loaded yet');
        return false;
    }
    
    try {
        // We need to wait for the Leaflet map to be available in the iframe
        const checkMapReady = setInterval(() => {
            if (iframe.contentWindow.map) {
                clearInterval(checkMapReady);
                
                const leafletMap = iframe.contentWindow.map;
                
                // Store markers to keep track of them
                if (!iframe.contentWindow.treasureMarkers) {
                    iframe.contentWindow.treasureMarkers = [];
                }
                
                // Clear existing markers
                iframe.contentWindow.treasureMarkers.forEach(marker => {
                    if (marker && typeof marker.remove === 'function') {
                        marker.remove();
                    }
                });
                iframe.contentWindow.treasureMarkers = [];
                
                coordinates.forEach(coord => {
                    // Scale coordinates to match the Leaflet map's coordinate system
                    const lat = coord.y * -0.1;  // Negative because y-axis is inverted
                    const lng = coord.x * 0.1;
                    
                    // Create a marker with custom icon
                    const marker = L.marker([lat, lng], {
                        icon: L.divIcon({
                            className: `treasure-marker treasure-level-${coord.level} map-${mapType.replace('treasureMap', '')}`,
                            iconSize: [16, 16],
                            iconAnchor: [8, 8],
                            html: `<img src="treasure_marker.png" width="16" height="16" style="filter: ${coord.level === 0 ? 'hue-rotate(90deg)' : 'hue-rotate(30deg)'}">`
                        })
                    }).addTo(leafletMap);
                    
                    // Add tooltip
                    marker.bindTooltip(`Treasure Map Level ${mapType.replace('treasureMap', '')}: X: ${coord.x}, Y: ${coord.y}, Level: ${coord.level}`);
                    
                    // Add to tracking array
                    iframe.contentWindow.treasureMarkers.push(marker);
                });
                
                return true;
            }
        }, 200);
        
        // Set a timeout to avoid infinite checking
        setTimeout(() => clearInterval(checkMapReady), 10000);
        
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