// Data store to hold all loaded JSON data
const dataStore = {
    specialcoordinatesdefs: null,
    pickpocketdefs: null,
    worldentitylootdefs: null,
    spelldefs: null,
    questdefs: null,
    npcentitydefs: null,
    npcloot: null,
    shopdefs: null,
    currentSource: null,
    currentData: null,
    currentView: 'table',
    selectedItem: null
};

// AI Assistant
const aiAssistant = {
    conversationHistory: [],
    isProcessing: false,
    
    async processQuery(query) {
        this.isProcessing = true;
        
        const newMessage = {
            role: "user",
            content: query
        };
        
        this.conversationHistory.push(newMessage);
        this.conversationHistory = this.conversationHistory.slice(-10);
        
        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `You are an AI assistant specializing in game data analysis. Help users understand and strategize based on the game data.
                        The following JSON data structures are available:
                        - specialcoordinatesdefs: Special locations in the game world
                        - pickpocketdefs: Items that can be pickpocketed
                        - worldentitylootdefs: Loot from world entities
                        - spelldefs: Information about spells and their effects
                        - questdefs: Quest information
                        - npcentitydefs: NPC information
                        - npcloot: Loot tables for NPCs
                        - shopdefs: Items available in shops
                        
                        When asked a question, use your knowledge of RPG games to provide insights, suggest strategies, or analyze relationships between game elements.
                        If asked to perform analysis on specific data, explain how you would approach it.
                        Always provide specific, actionable advice when possible.`
                    },
                    ...this.conversationHistory
                ]
            });
            
            this.conversationHistory.push(completion);
            this.isProcessing = false;
            return completion.content;
        } catch (error) {
            console.error("Error processing query:", error);
            this.isProcessing = false;
            return "Sorry, I encountered an error processing your request. Please try again.";
        }
    },
    
    async analyzeData(dataSource, filter = null) {
        try {
            let dataToAnalyze = dataStore[dataSource];
            if (!dataToAnalyze) {
                return "No data available for analysis.";
            }
            
            if (filter) {
                // Apply filter if provided
                dataToAnalyze = this.filterData(dataToAnalyze, filter);
            }
            
            // Create a stringified version of the data with size limits
            const dataSample = JSON.stringify(
                Array.isArray(dataToAnalyze) 
                    ? dataToAnalyze.slice(0, 10) 
                    : dataToAnalyze
            ).substring(0, 4000) + "...";
            
            const prompt = `Analyze this ${dataSource} data and provide insights: ${dataSample}`;
            
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `You are a data analysis assistant. Examine the provided game data sample and identify patterns, strategies, or interesting insights. Focus on what would be most valuable to a player.`
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ]
            });
            
            return completion.content;
        } catch (error) {
            console.error("Error analyzing data:", error);
            return "Sorry, I encountered an error analyzing this data. Please try with a smaller dataset or a different query.";
        }
    },
    
    async suggestStrategies(dataSource, item) {
        try {
            const prompt = `Suggest strategies for a player related to this ${dataSource} item: ${JSON.stringify(item)}`;
            
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `You are a game strategy advisor. Provide specific, actionable advice for players based on the given game item data. Consider optimal usage, combinations with other game elements, and potential pitfalls.`
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ]
            });
            
            return completion.content;
        } catch (error) {
            console.error("Error suggesting strategies:", error);
            return "Sorry, I couldn't generate strategies for this item. Please try with a different item.";
        }
    },
    
    // Added missing filterData function
    filterData(data, filter) {
        if (!Array.isArray(data)) return data;
        
        return data.filter(item => {
            for (const key in filter) {
                if (item[key] !== filter[key]) {
                    return false;
                }
            }
            return true;
        });
    }
};

// Initialize the application
async function initApp() {
    setupEventListeners();
    try {
        await loadAllData();
        updateDataSourcesList();
        
        // Initialize with a placeholder
        document.getElementById('resultsContainer').innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-database-gear"></i>
                <h3>Select a data source or ask a question</h3>
                <p>Use the sidebar to browse data sources or type a query to search across all data.</p>
            </div>
        `;
    } catch (error) {
        console.error("Failed to initialize app:", error);
        showNotification("Failed to load application data. Please refresh the page.", "error");
    }
}

// Set up event listeners
function setupEventListeners() {
    // Sidebar toggle
    document.getElementById('toggleSidebar').addEventListener('click', () => {
        document.querySelector('.sidebar').classList.toggle('collapsed');
    });
    
    // Data source selection
    document.getElementById('dataSources').addEventListener('click', (e) => {
        if (e.target.tagName === 'LI') {
            const source = e.target.getAttribute('data-source');
            selectDataSource(source);
            
            // Update active class
            document.querySelectorAll('#dataSources li').forEach(li => {
                li.classList.remove('active');
            });
            e.target.classList.add('active');
        }
    });
    
    // View toggles
    document.getElementById('tableView').addEventListener('click', () => setView('table'));
    document.getElementById('cardView').addEventListener('click', () => setView('card'));
    document.getElementById('chartView').addEventListener('click', () => setView('chart'));
    document.getElementById('mapView').addEventListener('click', () => setView('map')); // Add map view toggle
    
    // AI Assistant toggle
    document.getElementById('toggleAIAssistant').addEventListener('click', toggleAIAssistant);
    document.getElementById('closeAssistant').addEventListener('click', toggleAIAssistant);
    
    // Search functionality
    document.getElementById('searchButton').addEventListener('click', performSearch);
    document.getElementById('searchInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });
    
    // AI chat
    document.getElementById('sendToAI').addEventListener('click', sendMessageToAI);
    document.getElementById('assistantInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessageToAI();
    });
    
    // Saved queries
    document.getElementById('saveCurrentQuery').addEventListener('click', saveCurrentQuery);
}

// Load all JSON data
async function loadAllData() {
    try {
        showLoading(true);
        
        const sources = [
            'specialcoordinatesdefs',
            'pickpocketdefs',
            'worldentitylootdefs',
            'spelldefs',
            'questdefs',
            'npcentitydefs',
            'npcloot',
            'shopdefs'
        ];
        
        const promises = sources.map(source => 
            fetch(`./${source}.json`) 
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP error! Status: ${response.status}`);
                    }
                    return response.json();
                })
                .then(data => {
                    dataStore[source] = data;
                    return { source, success: true };
                })
                .catch(error => {
                    console.error(`Error loading ${source}:`, error);
                    return { source, success: false };
                })
        );
        
        const results = await Promise.all(promises);
        
        const failedSources = results
            .filter(result => !result.success)
            .map(result => result.source);
        
        if (failedSources.length > 0) {
            showNotification(`Failed to load: ${failedSources.join(', ')}`, 'error');
        } else {
            showNotification('All data loaded successfully', 'success');
        }
    } catch (error) {
        console.error('Error loading data:', error);
        showNotification('Error loading data', 'error');
        throw error; 
    } finally {
        showLoading(false);
    }
}

// Update the data sources list with loading status
function updateDataSourcesList() {
    const dataSourcesList = document.getElementById('dataSources');
    const sources = dataSourcesList.querySelectorAll('li');
    
    sources.forEach(source => {
        const sourceId = source.getAttribute('data-source');
        if (dataStore[sourceId]) {
            source.classList.add('loaded');
            
            // Add count of items if it's an array
            if (Array.isArray(dataStore[sourceId])) {
                const count = dataStore[sourceId].length;
                source.innerHTML = `${source.textContent.split(' ')[0]} <span class="count">(${count})</span>`;
            }
        } else {
            source.classList.add('error');
        }
    });
}

// Select and display a data source
function selectDataSource(source) {
    if (!dataStore[source]) {
        showNotification(`Data source ${source} is not loaded`, 'error');
        return;
    }
    
    dataStore.currentSource = source;
    dataStore.currentData = dataStore[source];
    
    // Show mapView button only for specialcoordinatesdefs
    if (source === 'specialcoordinatesdefs') {
        document.getElementById('mapView').style.display = 'inline-block';
        // Auto-switch to map view for coordinates
        setView('map');
    } else {
        document.getElementById('mapView').style.display = 'none';
        // Switch to table view for other data types
        if (dataStore.currentView === 'map') {
            setView('table');
        } else {
            renderData();
        }
    }
    
    // Automatically get AI insights for the selected data
    if (document.querySelector('.ai-assistant').classList.contains('open')) {
        getDataInsights(source);
    }
}

// Render data based on the current view
function renderData() {
    const resultsContainer = document.getElementById('resultsContainer');
    resultsContainer.innerHTML = '';
    
    if (!dataStore.currentData) {
        resultsContainer.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-database-x"></i>
                <h3>No data selected</h3>
                <p>Please select a data source from the sidebar.</p>
            </div>
        `;
        return;
    }
    
    const data = dataStore.currentData;
    
    switch (dataStore.currentView) {
        case 'table':
            renderTableView(data, resultsContainer);
            break;
        case 'card':
            renderCardView(data, resultsContainer);
            break;
        case 'chart':
            renderChartView(data, resultsContainer);
            break;
        case 'map':
            renderMapView(data, resultsContainer);
            break;
    }
}

// Render the treasure map coordinates on a canvas
function renderMapView(data, container) {
    if (!data || !data.treasureMapCoordinates) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>Map data not available</h3>
                <p>This data source does not contain mappable coordinates.</p>
            </div>
        `;
        return;
    }
    
    // Create map interface
    const mapInterface = document.createElement('div');
    mapInterface.className = 'map-interface';
    
    // Create map controls
    const mapControls = document.createElement('div');
    mapControls.className = 'map-controls';
    mapControls.innerHTML = `
        <div class="map-selector">
            <label for="mapSelect">Select Treasure Map:</label>
            <select id="mapSelect" class="form-control">
                <option value="treasureMap1">Treasure Map 1</option>
                <option value="treasureMap2">Treasure Map 2</option>
                <option value="treasureMap3">Treasure Map 3</option>
            </select>
        </div>
        <div class="zoom-controls">
            <button id="zoomIn" class="btn btn-sm btn-outline-primary"><i class="bi bi-zoom-in"></i></button>
            <button id="zoomOut" class="btn btn-sm btn-outline-primary"><i class="bi bi-zoom-out"></i></button>
            <button id="resetView" class="btn btn-sm btn-outline-secondary"><i class="bi bi-arrow-counterclockwise"></i></button>
        </div>
        <div class="legend">
            <div class="legend-item">
                <div class="legend-marker level-0"></div>
                <span>Level 0</span>
            </div>
            <div class="legend-item">
                <div class="legend-marker level-1"></div>
                <span>Level 1</span>
            </div>
        </div>
    `;
    
    // Create map container
    const mapContainer = document.createElement('div');
    mapContainer.className = 'map-container';
    mapContainer.innerHTML = `<canvas id="mapCanvas"></canvas>`;
    
    // Create info panel
    const infoPanel = document.createElement('div');
    infoPanel.className = 'map-info-panel';
    infoPanel.innerHTML = `
        <h4>Coordinates Info</h4>
        <div id="coordInfo">Select a point on the map to see details</div>
    `;
    
    // Add elements to interface
    mapInterface.appendChild(mapControls);
    mapInterface.appendChild(mapContainer);
    mapInterface.appendChild(infoPanel);
    container.appendChild(mapInterface);
    
    // Render initial map
    const initialMap = 'treasureMap1';
    renderCoordinatesOnMap(data.treasureMapCoordinates[initialMap], initialMap);
    
    // Set up event listeners for map controls
    document.getElementById('mapSelect').addEventListener('change', (e) => {
        const selectedMap = e.target.value;
        renderCoordinatesOnMap(data.treasureMapCoordinates[selectedMap], selectedMap);
    });
    
    document.getElementById('zoomIn').addEventListener('click', () => {
        const canvas = document.getElementById('mapCanvas');
        const mapData = canvas.mapData;
        mapData.scale *= 1.2;
        renderCoordinatesOnMap(data.treasureMapCoordinates[mapData.currentMap], mapData.currentMap, mapData);
    });
    
    document.getElementById('zoomOut').addEventListener('click', () => {
        const canvas = document.getElementById('mapCanvas');
        const mapData = canvas.mapData;
        mapData.scale /= 1.2;
        renderCoordinatesOnMap(data.treasureMapCoordinates[mapData.currentMap], mapData.currentMap, mapData);
    });
    
    document.getElementById('resetView').addEventListener('click', () => {
        const selectedMap = document.getElementById('mapSelect').value;
        renderCoordinatesOnMap(data.treasureMapCoordinates[selectedMap], selectedMap);
    });
}

// Render coordinates on the map canvas
function renderCoordinatesOnMap(coordinates, mapName, existingMapData = null) {
    const canvas = document.getElementById('mapCanvas');
    const ctx = canvas.getContext('2d');
    
    // Clear any existing map data
    let mapData = existingMapData || {
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        isDragging: false,
        lastX: 0,
        lastY: 0,
        currentMap: mapName,
        selectedPoint: null
    };
    
    // Set canvas size
    const canvasContainer = canvas.parentElement;
    canvas.width = canvasContainer.clientWidth;
    canvas.height = 600; // Fixed height for the map
    
    // Store map data for interactions
    canvas.mapData = mapData;
    
    // Find min/max coordinates to calculate the bounds
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    
    coordinates.forEach(coord => {
        minX = Math.min(minX, coord.x);
        maxX = Math.max(maxX, coord.x);
        minY = Math.min(minY, coord.y);
        maxY = Math.max(maxY, coord.y);
    });
    
    // Add padding
    const padding = 50;
    minX -= padding;
    maxX += padding;
    minY -= padding;
    maxY += padding;
    
    // Calculate scale to fit all points
    const dataWidth = maxX - minX;
    const dataHeight = maxY - minY;
    const scaleX = canvas.width / dataWidth;
    const scaleY = canvas.height / dataHeight;
    
    // Use the smaller scale to ensure all points fit
    const baseScale = Math.min(scaleX, scaleY);
    
    // Apply user scaling
    const scale = baseScale * mapData.scale;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw background grid
    drawGrid(ctx, canvas.width, canvas.height, scale, minX, minY, mapData.offsetX, mapData.offsetY);
    
    // Draw the title
    ctx.fillStyle = '#e0e0e0';
    ctx.font = '20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`Treasure Map: ${mapName.replace('treasureMap', '')}`, canvas.width / 2, 30);
    
    // Load treasure map icon
    const mapIcon = new Image();
    mapIcon.src = 'treasure_map_icon.png';
    const chestIcon = new Image();
    chestIcon.src = 'treasure_chest.png';
    
    // Wait for images to load
    Promise.all([
        new Promise(resolve => { mapIcon.onload = resolve; }),
        new Promise(resolve => { chestIcon.onload = resolve; })
    ]).then(() => {
        // Draw map points
        coordinates.forEach((coord, index) => {
            // Calculate screen coordinates
            const screenX = (coord.x - minX) * scale + mapData.offsetX;
            const screenY = (coord.y - minY) * scale + mapData.offsetY;
            
            // Select icon based on level
            const icon = coord.level === 0 ? chestIcon : mapIcon;
            const iconSize = 24;
            
            // Draw the icon
            ctx.drawImage(
                icon, 
                screenX - iconSize/2, 
                screenY - iconSize/2,
                iconSize,
                iconSize
            );
            
            // If this point is selected, highlight it
            if (mapData.selectedPoint === index) {
                ctx.strokeStyle = '#ffcc00';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(screenX, screenY, iconSize/2 + 5, 0, Math.PI * 2);
                ctx.stroke();
            }
            
            // Store screen coordinates for interaction
            coord.screenX = screenX;
            coord.screenY = screenY;
        });
    });
    
    // Set up map interaction events if not already set
    if (!canvas.hasInteractionEvents) {
        // Mouse down for dragging
        canvas.addEventListener('mousedown', (e) => {
            const mapData = canvas.mapData;
            mapData.isDragging = true;
            mapData.lastX = e.offsetX;
            mapData.lastY = e.offsetY;
        });
        
        // Mouse move for dragging and hovering
        canvas.addEventListener('mousemove', (e) => {
            const mapData = canvas.mapData;
            const coords = dataStore.currentData.treasureMapCoordinates[mapData.currentMap];
            
            if (mapData.isDragging) {
                // Calculate drag distance
                const deltaX = e.offsetX - mapData.lastX;
                const deltaY = e.offsetY - mapData.lastY;
                
                // Update offset
                mapData.offsetX += deltaX;
                mapData.offsetY += deltaY;
                
                // Update last position
                mapData.lastX = e.offsetX;
                mapData.lastY = e.offsetY;
                
                // Redraw the map
                renderCoordinatesOnMap(coords, mapData.currentMap, mapData);
            } else {
                // Check if hovering over a point
                canvas.style.cursor = 'default';
                for (let i = 0; i < coords.length; i++) {
                    const coord = coords[i];
                    const distance = Math.sqrt(
                        Math.pow(e.offsetX - coord.screenX, 2) + 
                        Math.pow(e.offsetY - coord.screenY, 2)
                    );
                    
                    if (distance < 12) {
                        canvas.style.cursor = 'pointer';
                        break;
                    }
                }
            }
        });
        
        // Mouse up to stop dragging
        canvas.addEventListener('mouseup', () => {
            canvas.mapData.isDragging = false;
        });
        
        // Mouse leave to stop dragging
        canvas.addEventListener('mouseleave', () => {
            canvas.mapData.isDragging = false;
        });
        
        // Click to select a point
        canvas.addEventListener('click', (e) => {
            const mapData = canvas.mapData;
            if (mapData.isDragging) return; // Don't select when dragging
            
            const coords = dataStore.currentData.treasureMapCoordinates[mapData.currentMap];
            let selectedIndex = null;
            
            // Find the clicked point
            for (let i = 0; i < coords.length; i++) {
                const coord = coords[i];
                const distance = Math.sqrt(
                    Math.pow(e.offsetX - coord.screenX, 2) + 
                    Math.pow(e.offsetY - coord.screenY, 2)
                );
                
                if (distance < 12) {
                    selectedIndex = i;
                    break;
                }
            }
            
            // Update selected point
            mapData.selectedPoint = selectedIndex;
            
            // Update info panel
            updateCoordinateInfo(coords, selectedIndex);
            
            // Redraw the map
            renderCoordinatesOnMap(coords, mapData.currentMap, mapData);
        });
        
        // Mouse wheel for zooming
        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const mapData = canvas.mapData;
            const coords = dataStore.currentData.treasureMapCoordinates[mapData.currentMap];
            
            // Zoom in/out based on wheel direction
            if (e.deltaY < 0) {
                mapData.scale *= 1.1;
            } else {
                mapData.scale /= 1.1;
            }
            
            // Redraw the map
            renderCoordinatesOnMap(coords, mapData.currentMap, mapData);
        });
        
        canvas.hasInteractionEvents = true;
    }
}

// Draw background grid
function drawGrid(ctx, width, height, scale, minX, minY, offsetX, offsetY) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    
    // Calculate grid size based on scale
    const gridSize = 50 * scale;
    
    // Calculate start positions accounting for offset and min coords
    const startX = (offsetX % gridSize) - gridSize;
    const startY = (offsetY % gridSize) - gridSize;
    
    // Draw vertical lines
    for (let x = startX; x < width + gridSize; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    
    // Draw horizontal lines
    for (let y = startY; y < height + gridSize; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }
    
    // Draw axes
    const originX = (0 - minX) * scale + offsetX;
    const originY = (0 - minY) * scale + offsetY;
    
    if (originX >= 0 && originX <= width) {
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.5)';
        ctx.beginPath();
        ctx.moveTo(originX, 0);
        ctx.lineTo(originX, height);
        ctx.stroke();
    }
    
    if (originY >= 0 && originY <= height) {
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.moveTo(0, originY);
        ctx.lineTo(width, originY);
        ctx.stroke();
    }
}

// Update coordinate info in the info panel
function updateCoordinateInfo(coordinates, index) {
    const infoPanel = document.getElementById('coordInfo');
    
    if (index === null) {
        infoPanel.innerHTML = `Select a point on the map to see details`;
        return;
    }
    
    const coord = coordinates[index];
    infoPanel.innerHTML = `
        <div class="coord-detail">
            <strong>Index:</strong> ${index}
        </div>
        <div class="coord-detail">
            <strong>X:</strong> ${coord.x}
        </div>
        <div class="coord-detail">
            <strong>Y:</strong> ${coord.y}
        </div>
        <div class="coord-detail">
            <strong>Level:</strong> ${coord.level}
        </div>
        <div class="coord-info">
            <strong>Location Type:</strong> ${coord.level === 0 ? 'Underground/Cave' : 'Surface'}
        </div>
        <button id="centerOnPoint" class="btn btn-sm btn-primary mt-2">
            <i class="bi bi-bullseye"></i> Center on Point
        </button>
    `;
    
    // Add center on point functionality
    document.getElementById('centerOnPoint').addEventListener('click', () => {
        const canvas = document.getElementById('mapCanvas');
        const mapData = canvas.mapData;
        
        // Center the map on the selected point
        mapData.offsetX = canvas.width / 2 - coord.screenX;
        mapData.offsetY = canvas.height / 2 - coord.screenY;
        
        // Redraw the map
        renderCoordinatesOnMap(coordinates, mapData.currentMap, mapData);
    });
}

// Render data as a table
function renderTableView(data, container) {
    if (!Array.isArray(data) && typeof data === 'object') {
        // Convert object to array of key-value pairs
        data = Object.entries(data).map(([key, value]) => ({
            key,
            value: typeof value === 'object' ? JSON.stringify(value) : value
        }));
    }
    
    if (!Array.isArray(data) || data.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>No data available</h3>
                <p>The selected source contains no data or is not in the expected format.</p>
            </div>
        `;
        return;
    }
    
    // Get columns from the first item
    const firstItem = data[0];
    const columns = Object.keys(firstItem);
    
    const table = document.createElement('table');
    table.className = 'data-table';
    
    // Create header
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    columns.forEach(column => {
        const th = document.createElement('th');
        th.textContent = column.charAt(0).toUpperCase() + column.slice(1);
        headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // Create body
    const tbody = document.createElement('tbody');
    data.forEach((item, index) => {
        const row = document.createElement('tr');
        row.setAttribute('data-index', index);
        
        columns.forEach(column => {
            const td = document.createElement('td');
            let value = item[column];
            
            // Format the cell content based on data type
            if (value === null || value === undefined) {
                td.textContent = '-';
            } else if (typeof value === 'object') {
                td.textContent = Array.isArray(value) ? `[Array: ${value.length}]` : '{Object}';
                td.classList.add('expandable');
            } else if (typeof value === 'boolean') {
                td.textContent = value ? '✓' : '✗';
                td.classList.add(value ? 'true' : 'false');
            } else {
                td.textContent = String(value);
            }
            
            row.appendChild(td);
        });
        
        row.addEventListener('click', () => showItemDetails(item));
        tbody.appendChild(row);
    });
    
    table.appendChild(tbody);
    container.appendChild(table);
}

// Render data as cards
function renderCardView(data, container) {
    if (!Array.isArray(data) && typeof data === 'object') {
        // Convert object to array
        data = Object.entries(data).map(([key, value]) => ({
            key,
            value
        }));
    }
    
    if (!Array.isArray(data) || data.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>No data available</h3>
                <p>The selected source contains no data or is not in the expected format.</p>
            </div>
        `;
        return;
    }
    
    const cardView = document.createElement('div');
    cardView.className = 'card-view';
    
    data.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'data-card';
        card.setAttribute('data-index', index);
        
        // Get the title property (usually id, name, or the first property)
        let titleProp = 'name';
        if (!item.name) {
            titleProp = item.id ? 'id' : Object.keys(item)[0];
        }
        
        card.innerHTML = `
            <h4>${item[titleProp]}</h4>
            <div class="card-content">
                ${Object.entries(item)
                    .slice(0, 5) // Limit to first 5 properties
                    .map(([key, value]) => `
                        <div class="data-property">
                            <div class="property-name">${key}:</div>
                            <div class="property-value">${formatPropertyValue(value)}</div>
                        </div>
                    `).join('')}
                ${Object.keys(item).length > 5 ? `<div class="more-properties">+${Object.keys(item).length - 5} more properties</div>` : ''}
            </div>
        `;
        
        card.addEventListener('click', () => showItemDetails(item));
        cardView.appendChild(card);
    });
    
    container.appendChild(cardView);
}

// Render data as a chart
function renderChartView(data, container) {
    if (!Array.isArray(data)) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>Cannot visualize this data</h3>
                <p>Chart view works best with array data. Try selecting a different data source or view type.</p>
            </div>
        `;
        return;
    }
    
    // Create chart options section
    const chartOptions = document.createElement('div');
    chartOptions.className = 'chart-options';
    chartOptions.innerHTML = `
        <h3>Chart Visualization</h3>
        <div class="options-form">
            <div class="form-group">
                <label for="chartType">Chart Type:</label>
                <select id="chartType" class="form-control">
                    <option value="bar">Bar Chart</option>
                    <option value="pie">Pie Chart</option>
                    <option value="line">Line Chart</option>
                    <option value="scatter">Scatter Plot</option>
                </select>
            </div>
            <div class="form-group">
                <label for="dataProperty">Data Property:</label>
                <select id="dataProperty" class="form-control">
                    ${Object.keys(data[0] || {}).map(key => `<option value="${key}">${key}</option>`).join('')}
                </select>
            </div>
            <button id="generateChart" class="btn btn-primary">Generate Chart</button>
        </div>
    `;
    
    container.appendChild(chartOptions);
    
    // Create chart container
    const chartContainer = document.createElement('div');
    chartContainer.className = 'chart-container';
    chartContainer.innerHTML = `<canvas id="dataChart"></canvas>`;
    container.appendChild(chartContainer);
    
    // Set up chart generation event
    document.getElementById('generateChart').addEventListener('click', () => {
        const chartType = document.getElementById('chartType').value;
        const property = document.getElementById('dataProperty').value;
        
        generateChart(data, chartType, property);
    });
    
    // Generate default chart
    setTimeout(() => {
        if (data.length > 0 && Object.keys(data[0]).length > 0) {
            const defaultProperty = Object.keys(data[0])[0];
            generateChart(data, 'bar', defaultProperty);
        }
    }, 100);
}

// Generate a chart using Chart.js
function generateChart(data, type, property) {
    const canvas = document.getElementById('dataChart');
    
    // Destroy previous chart if it exists
    if (window.currentChart) {
        window.currentChart.destroy();
    }
    
    // Aggregate data based on property
    const aggregatedData = {};
    
    data.forEach(item => {
        if (item[property] !== undefined) {
            const value = item[property];
            const key = typeof value === 'object' ? JSON.stringify(value) : String(value);
            
            if (!aggregatedData[key]) {
                aggregatedData[key] = 0;
            }
            aggregatedData[key]++;
        }
    });
    
    // Prepare chart data
    const labels = Object.keys(aggregatedData);
    const values = Object.values(aggregatedData);
    
    // Generate random colors
    const colors = labels.map(() => {
        const r = Math.floor(Math.random() * 200) + 55;
        const g = Math.floor(Math.random() * 200) + 55;
        const b = Math.floor(Math.random() * 200) + 55;
        return `rgba(${r}, ${g}, ${b}, 0.7)`;
    });
    
    // Create the chart
    window.currentChart = new Chart(canvas, {
        type: type,
        data: {
            labels: labels,
            datasets: [{
                label: `Distribution of ${property}`,
                data: values,
                backgroundColor: colors,
                borderColor: colors.map(color => color.replace('0.7', '1')),
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: type === 'pie',
                    position: 'right',
                    labels: {
                        color: '#e0e0e0'
                    }
                },
                tooltip: {
                    enabled: true
                }
            },
            scales: type !== 'pie' ? {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#e0e0e0'
                    }
                },
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#e0e0e0',
                        maxRotation: 45,
                        minRotation: 45
                    }
                }
            } : {}
        }
    });
}

// Set the current view type
function setView(viewType) {
    // Update active class on buttons
    document.querySelectorAll('.view-controls button').forEach(button => {
        button.classList.remove('active');
    });
    document.getElementById(`${viewType}View`).classList.add('active');
    
    // Set current view and re-render
    dataStore.currentView = viewType;
    renderData();
}

// Show loading indicator
function showLoading(isLoading) {
    const resultsContainer = document.getElementById('resultsContainer');
    
    if (isLoading) {
        resultsContainer.innerHTML = `
            <div class="loading">
                <div class="loading-spinner"></div>
            </div>
        `;
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);