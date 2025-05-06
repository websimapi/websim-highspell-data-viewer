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
    // Create a function that uses different CORS proxies with fallbacks
    const tryAccessWithProxies = async () => {
        // List of potential CORS proxies to try
        const corsProxies = [
            { name: 'direct', handler: () => directMapAccess() },
            { name: 'postMessage', handler: () => postMessageAccess() },
            { name: 'localStorage', handler: () => localStorageAccess() }
        ];
        
        // Try each proxy method until one works
        for (const proxy of corsProxies) {
            try {
                console.log(`Attempting to add markers using ${proxy.name} method...`);
                const result = await proxy.handler();
                if (result) {
                    console.log(`Successfully added markers using ${proxy.name} method`);
                    return true;
                }
            } catch (error) {
                console.warn(`${proxy.name} access method failed:`, error);
            }
        }
        
        // If all methods fail, show a helpful message
        console.error('All marker placement methods failed. Using fallback display method.');
        showFallbackMarkerInfo(coordinates, mapType);
        return false;
    };
    
    // Direct access method - try to access the map directly
    const directMapAccess = () => {
        return new Promise((resolve) => {
            if (!iframe || !iframe.contentWindow) {
                resolve(false);
                return;
            }
            
            // Check if map is accessible
            const checkMapReady = setInterval(() => {
                try {
                    if (iframe.contentWindow.map) {
                        clearInterval(checkMapReady);
                        
                        const leafletMap = iframe.contentWindow.map;
                        
                        // Store markers to keep track of them
                        if (!window.treasureMarkers) {
                            window.treasureMarkers = [];
                        }
                        
                        // Clear existing markers
                        window.treasureMarkers.forEach(marker => {
                            if (marker && typeof marker.remove === 'function') {
                                marker.remove();
                            }
                        });
                        window.treasureMarkers = [];
                        
                        coordinates.forEach(coord => {
                            // Scale coordinates to match the Leaflet map's coordinate system
                            const lat = coord.y * -0.1;  // Negative because y-axis is inverted
                            const lng = coord.x * 0.1;
                            
                            // Create a marker with custom icon
                            try {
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
                                window.treasureMarkers.push(marker);
                            } catch (e) {
                                console.warn('Error adding individual marker:', e);
                            }
                        });
                        
                        resolve(true);
                    }
                } catch (e) {
                    clearInterval(checkMapReady);
                    resolve(false);
                }
            }, 200);
            
            // Set a timeout to avoid infinite checking
            setTimeout(() => {
                clearInterval(checkMapReady);
                resolve(false);
            }, 5000);
        });
    };
    
    // PostMessage method - use postMessage to communicate with the iframe
    const postMessageAccess = () => {
        return new Promise((resolve) => {
            if (!iframe || !iframe.contentWindow) {
                resolve(false);
                return;
            }
            
            // Create a unique message ID
            const messageId = `treasure_markers_${Date.now()}`;
            
            // Setup a one-time event listener for the response
            const messageHandler = (event) => {
                if (event.data && event.data.type === 'treasure_markers_result' && event.data.messageId === messageId) {
                    window.removeEventListener('message', messageHandler);
                    resolve(event.data.success);
                }
            };
            
            window.addEventListener('message', messageHandler);
            
            // Send the request to the iframe
            iframe.contentWindow.postMessage({
                type: 'add_treasure_markers',
                messageId: messageId,
                coordinates: coordinates,
                mapType: mapType
            }, '*');
            
            // Timeout in case we never get a response
            setTimeout(() => {
                window.removeEventListener('message', messageHandler);
                resolve(false);
            }, 5000);
        });
    };
    
    // LocalStorage method - use localStorage as a communication channel
    const localStorageAccess = () => {
        return new Promise((resolve) => {
            try {
                // Store the marker data in localStorage
                const markerData = {
                    coordinates: coordinates,
                    mapType: mapType,
                    timestamp: Date.now()
                };
                
                localStorage.setItem('treasure_marker_data', JSON.stringify(markerData));
                
                // Trigger a storage event by updating a timestamp
                localStorage.setItem('treasure_marker_update', Date.now().toString());
                
                // Set a flag to indicate success after a short delay
                // (The iframe should pick this up in our ideal scenario)
                setTimeout(() => {
                    if (localStorage.getItem('treasure_marker_success')) {
                        localStorage.removeItem('treasure_marker_success');
                        resolve(true);
                    } else {
                        resolve(false);
                    }
                }, 1000);
            } catch (e) {
                resolve(false);
            }
        });
    };
    
    // Fallback display method when all else fails
    const showFallbackMarkerInfo = (coordinates, mapType) => {
        // Create a floating panel to show treasure information
        const mapInterface = document.querySelector('.map-interface');
        if (!mapInterface) return;
        
        // Remove any existing fallback panel
        const existingPanel = document.getElementById('treasure-fallback-panel');
        if (existingPanel) existingPanel.remove();
        
        // Create new panel
        const fallbackPanel = document.createElement('div');
        fallbackPanel.id = 'treasure-fallback-panel';
        fallbackPanel.className = 'treasure-fallback-panel';
        fallbackPanel.style.cssText = `
            position: absolute;
            top: 70px;
            right: 10px;
            background-color: var(--medium-bg);
            border: 1px solid var(--border-color);
            border-radius: 8px;
            padding: 15px;
            max-width: 300px;
            max-height: 400px;
            overflow-y: auto;
            z-index: 1000;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
        `;
        
        fallbackPanel.innerHTML = `
            <h4 style="margin-top: 0; border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
                <i class="bi bi-map-fill"></i> Treasure Map ${mapType.replace('treasureMap', '')} Locations
            </h4>
            <p style="font-size: 0.9rem; color: var(--muted-text);">
                Map integration unavailable. Showing coordinates list instead:
            </p>
            <div class="treasure-coordinates-list">
                ${coordinates.map(coord => `
                    <div class="treasure-coord-item" style="
                        padding: 8px;
                        margin-bottom: 8px;
                        background-color: var(--dark-bg);
                        border-radius: 4px;
                        border-left: 3px solid ${coord.level === 0 ? '#4CAF50' : '#FFC107'};
                    ">
                        <div><strong>X:</strong> ${coord.x}, <strong>Y:</strong> ${coord.y}</div>
                        <div><strong>Level:</strong> ${coord.level}</div>
                    </div>
                `).join('')}
            </div>
        `;
        
        mapInterface.appendChild(fallbackPanel);
    };
    
    // Start the process
    tryAccessWithProxies();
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